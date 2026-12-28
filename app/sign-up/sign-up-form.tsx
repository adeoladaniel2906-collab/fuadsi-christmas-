"use client";

import { useState, type FormEvent } from "react";

export function SignUpForm() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");

    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    const password = String(data.get("password") ?? "");
    const confirmPassword = String(data.get("confirmPassword") ?? "");

    if (!name || name.length > 80) {
      setError("Enter a name between 1 and 80 characters.");
      setLoading(false);
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError("Your password must be between 8 and 128 characters.");
      setLoading(false);
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch("/api/auth/sign-up/email", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
        cache: "no-store",
      });

      if (!response.ok) {
        setError(response.status === 429
          ? "Too many attempts. Wait a little before trying again."
          : "We couldn't create that account. Check your details and try again.");
        return;
      }
      window.location.replace("/account");
    } catch {
      setError("Account creation is temporarily unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label className="auth-field">
        <span>Full name</span>
        <input className="auth-input" type="text" name="name" autoComplete="name" required minLength={1} maxLength={80} />
      </label>
      <label className="auth-field">
        <span>Email address</span>
        <input className="auth-input" type="email" name="email" autoComplete="email" required maxLength={254} />
      </label>
      <label className="auth-field">
        <span>Password</span>
        <input className="auth-input" type="password" name="password" autoComplete="new-password" required minLength={8} maxLength={128} />
      </label>
      <label className="auth-field">
        <span>Confirm password</span>
        <input className="auth-input" type="password" name="confirmPassword" autoComplete="new-password" required minLength={8} maxLength={128} />
      </label>
      {error ? <p className="auth-error" role="alert">{error}</p> : null}
      <button className="auth-button" type="submit" disabled={loading}>
        {loading ? "Creating account…" : "Create account"}
      </button>
      <p className="auth-legal">By creating an account, you agree to use Novara responsibly.</p>
    </form>
  );
}
