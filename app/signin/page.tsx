import Link from "next/link";
import { demoLearnerAction } from "@/app/actions/auth";
import { SignInForm } from "@/components/forms/SignInForm";

export default function SignInPage() {
  return (
    <main className="py-10">
      <Link href="/" className="text-sm font-bold text-secondary">← Back</Link>
      <h1 className="mt-6 text-3xl font-extrabold">Welcome back</h1>
      <p className="mt-2 mb-6 text-muted">Sign in with your email and the pilot access code.</p>
      <SignInForm />
      <form action={demoLearnerAction} className="mt-4">
        <button className="btn btn-secondary" type="submit">Skip setup: use the demo learner</button>
      </form>
    </main>
  );
}
