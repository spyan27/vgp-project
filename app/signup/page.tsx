import Link from "next/link";
import { redirect } from "next/navigation";
import { setupEnabled } from "@/lib/setup-flag";
import { SignUpForm } from "@/components/forms/SignUpForm";
import { SetupProgress } from "@/components/ui";

export default function SignUpPage() {
  if (!setupEnabled()) redirect("/");
  return (
    <main className="pb-10">
      <SetupProgress step={1} />
      <h1 className="mt-4 text-3xl font-extrabold">Create your account</h1>
      <p className="mt-2 mb-6 text-muted">A few details so practice fits your role.</p>
      <SignUpForm />
      <p className="mt-6 text-center text-sm">
        Already signed up? <Link className="font-bold text-secondary underline" href="/signin">Sign in</Link>
      </p>
    </main>
  );
}
