import { redirect } from "next/navigation";
import { setupEnabled } from "@/lib/setup-flag";
import { SkillsForm } from "@/components/forms/SkillsForm";
import { SetupProgress } from "@/components/ui";
import { requireStage } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ChooseSkills() {
  if (!setupEnabled()) redirect("/");
  const u = await requireStage("skills", "rate");
  return (
    <main>
      <SetupProgress step={2} />
      <h1 className="mt-4 text-3xl font-extrabold">What do you want to practice?</h1>
      <p className="mt-2 mb-6 text-muted">Pick one or more. You can practice all four.</p>
      <SkillsForm initial={u.skills.map((s) => s.skill)} />
    </main>
  );
}
