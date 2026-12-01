/** Extracts the content arrays from reference/unwritten-prototype.html for parity tests. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

export function loadPrototype() {
  const html = fs.readFileSync(path.join(process.cwd(), "reference/unwritten-prototype.html"), "utf8");
  const lines = html.split("\n");
  const start = lines.findIndex((l) => l.startsWith("var LEVELS"));
  const end = lines.findIndex((l) => l.startsWith("var FLOW"));
  const ctx: Record<string, any> = {};
  vm.runInNewContext(
    lines.slice(start, end).join("\n") + "\n;this.out={PEOPLE,PROJECTS,DEADLINES,NEWDEADLINES,BASELINE,TEMPLATES};",
    ctx,
  );
  return ctx.out as { PEOPLE: any; PROJECTS: any; DEADLINES: string[]; NEWDEADLINES: string[]; BASELINE: any; TEMPLATES: any[] };
}
