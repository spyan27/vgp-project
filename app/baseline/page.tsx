import { StandardRunner } from "@/components/play/StandardRunner";
import { requireStage } from "@/lib/session";
import { itemsFor, toStandardView } from "@/lib/services/standard";

export const dynamic = "force-dynamic";

export default async function BaselinePage() {
  const u = await requireStage("baseline");
  const items = itemsFor("baseline", u.skills.map((s) => s.skill)).map(toStandardView);
  return <StandardRunner kind="baseline" items={items} />;
}
