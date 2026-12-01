/** `npm run validate:content` — runs before `dev` and `build`. Exits 1 if content is invalid. */
import { ContentError, CONTENT_DIR, loadContentFrom } from "../lib/content/load";
import { LEVEL_NAMES, SKILLS } from "../lib/content/schema";

try {
  const c = loadContentFrom(CONTENT_DIR);
  const count = (s: string) => c.templates.filter((t) => t.status === s).length;
  console.log(
    `Content v${c.version} OK: ${c.templates.length} templates (${count("approved")} approved, ${count("draft")} draft), ` +
      `${c.baseline.length} baseline, ${c.assessment.length} assessment items.`,
  );
  const thin: string[] = [];
  for (const s of SKILLS)
    for (const lv of [0, 1, 2] as const) {
      const n = c.templates.filter((t) => t.skill === s && t.level === lv).length;
      if (n < 2) thin.push(`${s} ${LEVEL_NAMES[lv]} (${n})`);
    }
  if (thin.length) console.warn(`Warning: units with fewer than 2 templates: ${thin.join(", ")}`);
} catch (e) {
  if (e instanceof ContentError) {
    console.error(e.message);
    process.exit(1);
  }
  throw e;
}
