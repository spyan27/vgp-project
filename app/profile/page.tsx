import { resetDemoAction, signOutAction } from "@/app/actions/auth";
import { jumpToWeekFourAction } from "@/app/actions/profile";
import { AppShell } from "@/components/AppShell";
import { cutscenesAction, demoStoreXpAction } from "@/app/actions/store";
import { Stage } from "@/components/sprites/Sprite";
import { PreferencesForm } from "@/components/forms/PreferencesForm";
import { requireStage } from "@/lib/session";
import { assessmentStatus, topBar } from "@/lib/services/home";
import { learnerLook } from "@/lib/services/store";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const u = await requireStage("done");
  const [bar, asmt, me] = await Promise.all([topBar(u.id), assessmentStatus(u.id), learnerLook(u.id)]);
  const showDemoTools = u.isDemo || process.env.NODE_ENV !== "production";
  return (
    <AppShell active="/profile" bar={bar}>
      <main className="grid gap-6 pt-6">
        <section className="overflow-hidden rounded-[20px] border-2 border-b-4 border-line bg-card">
          <Stage look={me.look} scene={me.backdrop} label={`${u.firstName}’s avatar`} />
          <div className="flex items-center justify-between gap-3 p-4">
            <div>
              <h1 className="text-2xl font-extrabold">{u.firstName}</h1>
              <p className="text-muted">{u.role} · {u.teamType}</p>
            </div>
            <a href="/store" className="btn btn-secondary w-auto shrink-0 px-4">Change look</a>
          </div>
        </section>
        {u.writingGoals && (
          <section className="card">
            <h2 className="font-extrabold">What you want to get better at</h2>
            <p className="mt-1 text-muted">{u.writingGoals}</p>
            <p className="mt-2 text-xs text-muted">Only you see this. It’s never sent to the AI.</p>
          </section>
        )}
        <section className="card">
          <h2 className="mb-3 font-extrabold">Practice preferences</h2>
          <PreferencesForm dailyTime={u.dailyTime} preferredFormat={u.preferredFormat} />
        </section>
        <section className="card">
          <h2 className="font-extrabold">Cutscenes</h2>
          <p className="mt-1 text-sm text-muted">A short scene before high-stakes, branching and meeting challenges. Your timer starts after it, and you can always skip.</p>
          <form action={cutscenesAction} className="mt-3">
            <input type="hidden" name="on" value={me.cutscenes ? "false" : "true"} />
            <button className="btn btn-secondary" aria-pressed={me.cutscenes}>{me.cutscenes ? "On · turn off" : "Off · turn on"}</button>
          </form>
        </section>
        <section className="card">
          <h2 className="font-extrabold">Week-four check-in</h2>
          <p className="mt-1 text-sm text-muted">
            {asmt.taken ? "Done. See how it compares on your results page." : asmt.open ? "It’s ready on your path." : `Opens on pilot day ${asmt.opensOnDay}. Today is day ${asmt.day}.`}
          </p>
          {asmt.taken && <a className="mt-2 inline-block font-bold text-primary underline" href="/assessment/results">See check-in results</a>}
        </section>
        {showDemoTools && (
          <section className="card border-dashed border-steel">
            <h2 className="font-extrabold">Demo tools</h2>
            <p className="mt-1 text-sm text-muted">For the live demo. They only change this learner.</p>
            <div className="mt-3 grid gap-3">
              {!asmt.taken && (
                <form action={jumpToWeekFourAction}>
                  <button className="btn btn-secondary">Jump to week four</button>
                </form>
              )}
              <form action={demoStoreXpAction}>
                <button className="btn btn-secondary">Add 1,500 store XP</button>
              </form>
              {u.isDemo && (
                <form action={resetDemoAction}>
                  <button className="btn btn-secondary">Reset this demo learner</button>
                </form>
              )}
            </div>
          </section>
        )}
        <form action={signOutAction}>
          <button className="btn btn-secondary">Sign out</button>
        </form>
      </main>
    </AppShell>
  );
}
