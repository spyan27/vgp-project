import { demoLearnerAction } from "@/app/actions/auth";
import { DEMO_KEYS, DEMO_PROFILES } from "@/lib/demo";

/** The two demo learners (CLAUDE.md §14). Each button signs in as that learner. */
export function DemoPicker() {
  return (
    <div className="grid gap-3">
      {DEMO_KEYS.map((k) => {
        const p = DEMO_PROFILES[k];
        return (
          <form key={k} action={demoLearnerAction} className="card text-left">
            <input type="hidden" name="profile" value={k} />
            <p className="text-lg font-extrabold">{p.firstName}</p>
            <p className="mt-1 mb-3 text-sm text-muted">{p.blurb}</p>
            <button className="btn btn-primary" type="submit">Sign in as {p.firstName}</button>
          </form>
        );
      })}
    </div>
  );
}
