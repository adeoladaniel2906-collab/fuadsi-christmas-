import Link from "next/link";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  const enabled = process.env.NEXT_PUBLIC_PASSWORD_RESET_ENABLED === "true";
  return (
    <main className="auth-page">
      <div className="auth-brand"><Link className="wordmark" href="/">novara<span>.</span></Link></div>
      <section className="auth-card" aria-labelledby="reset-title">
        <p className="auth-eyebrow">ACCOUNT RECOVERY</p>
        <h1 id="reset-title">Choose a new password</h1>
        {enabled ? (
          <>
            <p className="auth-description">Choose a strong password you have not used elsewhere.</p>
            <ResetPasswordForm />
          </>
        ) : (
          <p className="auth-description">Password recovery is not enabled yet.</p>
        )}
        <p className="auth-switch"><Link href="/sign-in">Back to sign in</Link></p>
      </section>
    </main>
  );
}
