import { redirect } from "next/navigation";
import { StandardRunner } from "@/components/play/StandardRunner";
import { logEvent } from "@/lib/events";
import { requireStage } from "@/lib/session";
import { assessmentStatus } from "@/lib/services/home";
import { itemsFor, toStandardView } from "@/lib/services/standard";

export const dynamic = "force-dynamic";

/** Week-four assessment (R-ASMT-01): parallel standard items, from pilot day 22, scored like the baseline. */
export default async function AssessmentPage() {
  const u = await requireStage("done");
  const s = await assessmentStatus(u.id);
  if (s.taken) redirect("/assessment/results");
  if (!s.open) redirect("/learn");
  const items = itemsFor("assessment", u.skills.map((x) => x.skill)).map(toStandardView);
  if (!items.length) redirect("/learn?notice=no-content");
  await logEvent({ userId: u.id, step: "asmt", tag: "OUTPUT", ruleId: "R-ASMT-01", payload: { started: true, pilotDay: s.day, items: items.map((i) => i.id) } });
  return <StandardRunner kind="assessment" items={items} />;
}
