import { notFound } from "next/navigation";
import { ChallengePlayer } from "@/components/play/ChallengePlayer";
import { requireStage } from "@/lib/session";
import { getScenarioView } from "@/lib/services/game";

export const dynamic = "force-dynamic";

export default async function PlayPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireStage("done");
  const { id } = await params;
  const view = await getScenarioView(u.id, id);
  if (!view) notFound();
  return <ChallengePlayer view={view} />;
}
