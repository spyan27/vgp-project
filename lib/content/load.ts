/**
 * Content loader (CLAUDE.md §7). Reads /content, validates everything, and
 * caches the result. Any problem throws ContentError, which stops the app
 * from starting (see instrumentation.ts and scripts/validate-content.ts).
 */
import fs from "node:fs";
import path from "node:path";
import {
  answerKeyProblems,
  channelProblems,
  slotsFile,
  standardItemProblems,
  standardSet,
  template,
  tileReasonsFile,
  type TileReasons,
  unknownSlots,
  type Level,
  type Skill,
  type Slots,
  type StandardItem,
  type Template,
} from "./schema";

export class ContentError extends Error {
  constructor(public problems: string[]) {
    super(`Content is invalid (${problems.length} problem${problems.length === 1 ? "" : "s"}):\n- ${problems.join("\n- ")}`);
    this.name = "ContentError";
  }
}

export interface Content {
  version: string;
  templates: Template[];
  baseline: StandardItem[];
  assessment: StandardItem[];
  slots: Slots;
  /** Per-tile reasons for order templates (feedback sheet). */
  tileReasons: TileReasons;
}

function readJson(file: string, problems: string[]): unknown {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    problems.push(`${path.basename(file)}: ${(e as Error).message}`);
    return undefined;
  }
}

function zodProblems(label: string, err: import("zod").ZodError): string[] {
  return err.issues.map((i) => `${label}: ${i.path.join(".") || "(root)"}: ${i.message}`);
}

/** Load and validate a content directory. Throws ContentError on any problem. */
export function loadContentFrom(dir: string): Content {
  const problems: string[] = [];

  const versionFile = path.join(dir, "VERSION");
  const version = fs.existsSync(versionFile) ? fs.readFileSync(versionFile, "utf8").trim() : "";
  if (!version) problems.push("VERSION: missing or empty");

  // slots.json
  let slots: Slots | undefined;
  const rawSlots = readJson(path.join(dir, "slots.json"), problems);
  if (rawSlots !== undefined) {
    const r = slotsFile.safeParse(rawSlots);
    if (r.success) slots = r.data;
    else problems.push(...zodProblems("slots.json", r.error));
  }

  // templates/*.json
  const templates: Template[] = [];
  const tdir = path.join(dir, "templates");
  const files = fs.existsSync(tdir) ? fs.readdirSync(tdir).filter((f) => f.endsWith(".json")).sort() : [];
  if (!files.length) problems.push("templates/: no template files");
  for (const f of files) {
    const raw = readJson(path.join(tdir, f), problems);
    if (raw === undefined) continue;
    const r = template.safeParse(raw);
    if (!r.success) {
      problems.push(...zodProblems(`templates/${f}`, r.error));
      continue;
    }
    const t = r.data;
    if (`${t.id}.json` !== f) problems.push(`templates/${f}: id "${t.id}" does not match the file name`);
    problems.push(...answerKeyProblems(t));
    if (slots) {
      const unknown = unknownSlots(t, slots);
      if (unknown.length) problems.push(`${t.id}: unknown slot(s) {${unknown.join("}, {")}}`);
      problems.push(...channelProblems(t, slots));
    }
    templates.push(t);
  }
  const ids = templates.map((t) => t.id);
  ids.filter((id, i) => ids.indexOf(id) !== i).forEach((id) => problems.push(`templates: duplicate id ${id}`));

  // baseline.json and assessment.json (R-BASE-01, R-ASMT-01)
  const loadSet = (kind: "baseline" | "assessment"): StandardItem[] => {
    const raw = readJson(path.join(dir, `${kind}.json`), problems);
    if (raw === undefined) return [];
    const r = standardSet(kind).safeParse(raw);
    if (!r.success) {
      problems.push(...zodProblems(`${kind}.json`, r.error));
      return [];
    }
    r.data.items.forEach((it) => problems.push(...standardItemProblems(it)));
    const skills = r.data.items.map((it) => it.skill);
    skills
      .filter((s, i) => skills.indexOf(s) !== i)
      .forEach((s) => problems.push(`${kind}.json: more than one item for skill ${s}`));
    return r.data.items;
  };
  const baseline = loadSet("baseline");
  const assessment = loadSet("assessment");

  // R-ASMT-01: the assessment never reuses a baseline item.
  const baseIds = new Set(baseline.map((b) => b.id));
  const baseBodies = new Set(baseline.map((b) => b.body.trim().toLowerCase()));
  for (const a of assessment) {
    if (baseIds.has(a.id)) problems.push(`assessment.json: ${a.id} reuses a baseline id (R-ASMT-01)`);
    if (baseBodies.has(a.body.trim().toLowerCase()))
      problems.push(`assessment.json: ${a.id} reuses a baseline scenario (R-ASMT-01)`);
  }
  const allIds = [...ids, ...baseline.map((b) => b.id), ...assessment.map((a) => a.id)];
  allIds
    .filter((id, i) => allIds.indexOf(id) !== i)
    .forEach((id) => problems.push(`content: id ${id} is used more than once across files`));

  // tile-reasons.json (optional file): every entry must match an order template's items exactly.
  let tileReasons: TileReasons = {};
  const trFile = path.join(dir, "tile-reasons.json");
  if (fs.existsSync(trFile)) {
    const raw = readJson(trFile, problems);
    if (raw !== undefined) {
      const r = tileReasonsFile.safeParse(raw);
      if (!r.success) problems.push(...zodProblems("tile-reasons.json", r.error));
      else tileReasons = r.data.templates;
    }
  }
  for (const [id, entry] of Object.entries(tileReasons)) {
    const t = templates.find((x) => x.id === id);
    if (!t) problems.push(`tile-reasons.json: ${id} is not a template`);
    else if (t.format !== "order") problems.push(`tile-reasons.json: ${id} is not a "Put in order" template`);
    else {
      const want = t.items.map((i) => i.id).sort().join(",");
      const got = Object.keys(entry.items).sort().join(",");
      if (want !== got) problems.push(`tile-reasons.json: ${id} needs a reason for exactly items ${want}, got ${got}`);
    }
    if (slots) {
      const unknown = unknownSlots(entry.items, slots);
      if (unknown.length) problems.push(`tile-reasons.json: ${id}: unknown slot(s) {${unknown.join("}, {")}}`);
    }
  }

  if (problems.length || !slots) throw new ContentError(problems);
  return { version, templates, baseline, assessment, slots, tileReasons };
}

export const CONTENT_DIR = path.join(process.cwd(), "content");

let cache: Content | null = null;

/** Validated content for the running app (cached). */
export function getContent(): Content {
  if (!cache) cache = loadContentFrom(CONTENT_DIR);
  return cache;
}

/**
 * Whether "draft" items may be served. Only approved items are served to
 * learners (CLAUDE.md §7). The team-approved exception: in development only,
 * SERVE_DRAFT_CONTENT=true also serves drafts so every unit can be demoed.
 */
export function draftsAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV !== "production" && env.SERVE_DRAFT_CONTENT === "true";
}

const servable = <T extends { status: "approved" | "draft" }>(items: T[], env?: NodeJS.ProcessEnv) =>
  items.filter((i) => i.status === "approved" || draftsAllowed(env));

/** Templates that may be served for a unit. */
export function servedTemplates(content: Content, skill: Skill, level: Level, env?: NodeJS.ProcessEnv): Template[] {
  return servable(content.templates, env).filter((t) => t.skill === skill && t.level === level);
}

export function servedBaseline(content: Content, skills: Skill[], env?: NodeJS.ProcessEnv): StandardItem[] {
  return servable(content.baseline, env).filter((b) => skills.includes(b.skill));
}

export function servedAssessment(content: Content, skills: Skill[], env?: NodeJS.ProcessEnv): StandardItem[] {
  return servable(content.assessment, env).filter((a) => skills.includes(a.skill));
}

/** Per-tile reasons for an order template, if any may be served (approved, or drafts in development). */
export function servedTileReasons(content: Content, templateId: string, env?: NodeJS.ProcessEnv): Record<string, string> | null {
  const entry = content.tileReasons[templateId];
  return entry && (entry.status === "approved" || draftsAllowed(env)) ? entry.items : null;
}
