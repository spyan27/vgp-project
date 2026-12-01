import { resetDemoAction, signOutAction } from "@/app/actions/auth";
import { jumpToWeekFourAction } from "@/app/actions/profile";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/ui";
import { PreferencesForm } from "@/components/forms/PreferencesForm";
import { requireStage } from "@/lib/session";
import { assessmentStatus, topBar } from "@/lib/services/home";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const u = await requireStage("done");
  const [bar, asmt] = await Promise.all([topBar(u.id), assessmentStatus(u.id)]);
  const showDemoTools = u.isDemo || process.env.NODE_ENV !== "production";
  return (
    <AppShell active="/profile" bar={bar}>
      <main className="grid gap-6 pt-6">
        <div className="flex items-center gap-4">
          <Avatar name={u.firstName} size={64} />
          <div>
            <h1 className="text-2xl font-extrabold">{u.firstName}</h1>
            <p className="text-muted">{u.role} · {u.teamType}</p>
          </div>
        </div>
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
          <h2 className="font-extrabold">Week-four check-in</h2>
          <p className="mt-1 text-sm text-muted">
            {asmt.taken ? "Done. See how it compares on your results page." : asmt.open ? "It’s ready on your path." : `Opens on pilot day ${asmt.opensOnDay}. Today is day ${asmt.day}.`}
          </p>
          {asmt.taken && <a className="mt-2 inline-block font-bold text-secondary underline" href="/assessment/results">See check-in results</a>}
        </section>
        {showDemoTools && (
          <section className="card border-mastery">
            <h2 className="font-extrabold">Demo tools</h2>
            <p className="mt-1 text-sm text-muted">For the live demo. They only change this learner.</p>
            <div className="mt-3 grid gap-3">
              {!asmt.taken && (
                <form action={jumpToWeekFourAction}>
                  <button className="btn btn-secondary">Jump to week four</button>
                </form>
              )}
              {u.isDemo && (
                <form action={resetDemoAction}>
                  <button className="btn btn-secondary">Reset the demo learner</button>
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
