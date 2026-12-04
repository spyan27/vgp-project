import { redirect } from "next/navigation";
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
        <div className="flex items-center gap-2 text-xl font-extrabold text-primary">
          <span aria-hidden="true" className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-on-color">U</span>
          Unwritten
        </div>
        <h1 className="mt-12 text-4xl leading-tight font-extrabold">Learn the rules nobody writes down.</h1>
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
