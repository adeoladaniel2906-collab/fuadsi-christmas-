"use client";

import Link from "next/link";
import { GoogleSignInButton } from "@/app/components/google-sign-in-button";
import { useState, type FormEvent } from "react";

export function SignInForm() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");

    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    const password = String(data.get("password") ?? "");

    try {
      const response = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, rememberMe: true }),
        cache: "no-store",
      });

      if (!response.ok) {
        setError(response.status === 429
          ? "Too many attempts. Wait a little before trying again."
          : "We couldn't sign you in. Check your email and password.");
        return;
      }
      window.location.replace("/account");
    } catch {
      setError("Sign-in is temporarily unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label className="auth-field">
        <span>Email address</span>
        <input className="auth-input" type="email" name="email" autoComplete="email" required maxLength={254} />
      </label>
      <div className="auth-password-row">
        <label className="auth-field">
          <span>Password</span>
          <input className="auth-input" type="password" name="password" autoComplete="current-password" required minLength={8} maxLength={128} />
        </label>
        {process.env.NEXT_PUBLIC_PASSWORD_RESET_ENABLED === "true" ? <Link href="/forgot-password">Forgot password?</Link> : null}
      </div>
      {error ? <p className="auth-error" role="alert">{error}</p> : null}
      <button className="auth-button" type="submit" disabled={loading}>
        {loading ? "Signing in…" : "Sign in"}
      </button>
      {process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED === "true" ? (
        <>
          <div className="auth-divider"><span>or</span></div>
          <GoogleSignInButton />
        </>
      ) : null}
    </form>
  );
}
