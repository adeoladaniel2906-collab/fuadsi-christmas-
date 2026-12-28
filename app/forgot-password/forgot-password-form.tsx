"use client";

import { useState, type FormEvent } from "react";

export function ForgotPasswordForm() {
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");

    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim().toLowerCase();

    try {
      const response = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          redirectTo: `${window.location.origin}/reset-password`,
        }),
        cache: "no-store",
      });
      if (!response.ok) {
        setError(response.status === 429
          ? "Too many requests. Wait a little and try again."
          : "Password recovery is temporarily unavailable.");
        return;
      }
      setSent(true);
    } catch {
      setError("Password recovery is temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return <p className="auth-success" role="status">If an account exists for that address, a reset link will be sent.</p>;
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label className="auth-field">
        <span>Email address</span>
        <input className="auth-input" type="email" name="email" autoComplete="email" required maxLength={254} />
      </label>
      {error ? <p className="auth-error" role="alert">{error}</p> : null}
      <button className="auth-button" type="submit" disabled={loading}>
        {loading ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}
