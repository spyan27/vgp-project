import { notFound } from "next/navigation";
import { CutsceneGate } from "@/components/play/CutsceneGate";
import { requireStage } from "@/lib/session";
import { getScenarioView } from "@/lib/services/game";
import { planCutscene } from "@/lib/services/scenes";
import { learnerLook } from "@/lib/services/store";

export const dynamic = "force-dynamic";

export default async function PlayPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireStage("done");
  const { id } = await params;
  const view = await getScenarioView(u.id, id);
  if (!view) notFound();
  const [plan, me] = await Promise.all([planCutscene(u.id, id, view), learnerLook(u.id)]);
  return <CutsceneGate view={view} plan={plan} me={{ look: me.look, backdrop: me.backdrop }} firstName={me.firstName} />;
}
