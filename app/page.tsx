import { redirect } from "next/navigation";
import { Capy, Logo } from "@/components/brand/Capy";
import { DemoPicker } from "@/components/DemoPicker";
import { LinkButton } from "@/components/ui";
import { currentUser, STAGE_PATH } from "@/lib/session";
import { setupEnabled } from "@/lib/setup-flag";
import type { SetupStage } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Welcome() {
  const u = await currentUser();
  const setup = setupEnabled();
  // With setup retired, anyone not finished stays here and picks a demo learner.
  if (u && (setup || u.setupStage === "done")) redirect(STAGE_PATH[u.setupStage as SetupStage] ?? "/learn");
  return (
    <main className="flex min-h-dvh flex-col justify-between py-10">
      <div>
        <Logo size={40} nameClass="text-xl" />
        <div className="mt-10 flex items-end gap-4">
          <h1 className="grow text-4xl leading-tight font-extrabold">Learn the rules nobody writes down.</h1>
          <Capy mood="happy" size={132} className="capy-bob shrink-0" />
        </div>
        <p className="mt-4 text-lg text-muted">
          Two-minute challenges built on real workplace moments: picking the right channel, juggling deadlines, speaking up in meetings, and owning mistakes.
        </p>
      </div>
      <div className="mt-10 grid gap-3">
        <p className="text-center text-sm font-bold text-muted">Choose a learner to practice as</p>
        <DemoPicker />
        {setup && (
          <>
            <LinkButton href="/signup">Get started</LinkButton>
            <LinkButton href="/signin" variant="secondary">I already have an account</LinkButton>
          </>
        )}
      </div>
    </main>
  );
}
