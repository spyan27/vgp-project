import { ContentError, getContent } from "./lib/content/load";

try {
  const c = getContent();
  console.log(`[content] v${c.version}: ${c.templates.length} templates, ${c.baseline.length} baseline, ${c.assessment.length} assessment`);
} catch (e) {
  if (e instanceof ContentError) {
    console.error(e.message);
    process.exit(1);
  }
  throw e;
}
