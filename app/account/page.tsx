import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthProviderUnavailableError, getAuthIdentity } from "@/lib/auth/identity";
import { SignOutButton } from "./sign-out-button";

export const metadata = { title: "Your account" };
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AccountPage() {
  let user = null;
  let authUnavailable = false;

  try {
    user = await getAuthIdentity();
  } catch (error) {
    if (error instanceof AuthProviderUnavailableError) {
      authUnavailable = true;
    } else {
      throw error;
    }
  }

  if (authUnavailable) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <h1>Account service unavailable</h1>
          <p className="auth-description">Novara sign-in is not connected yet. Please try again later.</p>
        </section>
      </main>
    );
  }

  if (!user) redirect("/sign-in");

  return (
    <main className="auth-page">
      <div className="auth-brand"><Link className="wordmark" href="/">novara<span>.</span></Link></div>
      <section className="auth-card" aria-labelledby="account-title">
        <p className="auth-eyebrow">YOUR ACCOUNT</p>
        <h1 id="account-title">Welcome, {user.name || "there"}.</h1>
        <p className="auth-description">You are signed in to Novara.</p>
        <dl className="account-details">
          <div><dt>Email</dt><dd>{user.email}</dd></div>
          <div><dt>Email status</dt><dd>{user.emailVerified ? "Verified" : "Not verified"}</dd></div>
        </dl>
        <SignOutButton />
      </section>
    </main>
  );
}
