import Link from "next/link";
import { redirect } from "next/navigation";
import { setupEnabled } from "@/lib/setup-flag";
import { RateForm } from "@/components/forms/RateForm";
import { SetupProgress } from "@/components/ui";
import { SKILL_NAMES, SKILLS, type Skill } from "@/lib/content/schema";
import { requireStage } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function RateYourself() {
  if (!setupEnabled()) redirect("/");
  const u = await requireStage("rate");
  const skills = SKILLS.filter((s) => u.skills.some((x) => x.skill === s)).map((s: Skill) => ({ id: s, name: SKILL_NAMES[s] }));
  return (
    <main className="pb-4">
      <SetupProgress step={3} />
      <Link href="/setup/skills" className="text-sm font-bold text-secondary">← Change skills</Link>
      <h1 className="mt-3 text-3xl font-extrabold">How confident are you?</h1>
      <p className="mt-2 mb-6 text-muted">Be honest. We compare this with your quick test to see where your instincts are already good.</p>
      <RateForm skills={skills} />
    </main>
  );
}
