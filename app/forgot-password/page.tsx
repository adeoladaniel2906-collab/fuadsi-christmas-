import Link from "next/link";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  const enabled = process.env.NEXT_PUBLIC_PASSWORD_RESET_ENABLED === "true";
  return (
    <main className="auth-page">
      <div className="auth-brand"><Link className="wordmark" href="/">novara<span>.</span></Link></div>
      <section className="auth-card" aria-labelledby="forgot-title">
        <p className="auth-eyebrow">ACCOUNT RECOVERY</p>
        <h1 id="forgot-title">Reset your password</h1>
        {enabled ? (
          <>
            <p className="auth-description">Enter your account email. If it is registered, we will send a secure reset link.</p>
            <ForgotPasswordForm />
          </>
        ) : (
          <p className="auth-description">Password recovery is being prepared and is not enabled yet.</p>
        )}
        <p className="auth-switch"><Link href="/sign-in">Back to sign in</Link></p>
      </section>
    </main>
  );
}
