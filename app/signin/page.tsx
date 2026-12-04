import Link from "next/link";
import { redirect } from "next/navigation";
import { DemoPicker } from "@/components/DemoPicker";
import { SignInForm } from "@/components/forms/SignInForm";
import { setupEnabled } from "@/lib/setup-flag";

export default function SignInPage() {
  if (!setupEnabled()) redirect("/");
  return (
    <main className="py-10">
      <Link href="/" className="text-sm font-bold text-secondary">← Back</Link>
      <h1 className="mt-6 text-3xl font-extrabold">Welcome back</h1>
      <p className="mt-2 mb-6 text-muted">Sign in with your email and the pilot access code.</p>
      <SignInForm />
      <div className="mt-4"><DemoPicker /></div>
    </main>
  );
}
