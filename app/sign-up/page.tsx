import Link from "next/link";
import { SignUpForm } from "./sign-up-form";

export const metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <main className="auth-page">
      <div className="auth-brand"><Link className="wordmark" href="/">novara<span>.</span></Link></div>
      <section className="auth-card" aria-labelledby="sign-up-title">
        <p className="auth-eyebrow">YOUR NEXT CHAPTER</p>
        <h1 id="sign-up-title">Create your account</h1>
        <p className="auth-description">A little space for the moments that matter.</p>
        <SignUpForm />
        <p className="auth-switch">Already have an account? <Link href="/sign-in">Sign in</Link></p>
      </section>
    </main>
  );
}
