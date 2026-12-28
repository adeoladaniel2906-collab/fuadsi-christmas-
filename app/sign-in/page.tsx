import Link from "next/link";
import { SignInForm } from "./sign-in-form";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main className="auth-page">
      <div className="auth-brand"><Link className="wordmark" href="/">novara<span>.</span></Link></div>
      <section className="auth-card" aria-labelledby="sign-in-title">
        <p className="auth-eyebrow">WELCOME BACK</p>
        <h1 id="sign-in-title">Sign in to Novara</h1>
        <p className="auth-description">Continue where your moments left off.</p>
        <SignInForm />
        <p className="auth-switch">New to Novara? <Link href="/sign-up">Create an account</Link></p>
      </section>
    </main>
  );
}
