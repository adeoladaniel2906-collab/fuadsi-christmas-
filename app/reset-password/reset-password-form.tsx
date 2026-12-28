"use client";

import { useEffect, useState, type FormEvent } from "react";

export function ResetPasswordForm() {
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const url = new URL(window.location.href);
    const resetToken = url.searchParams.get("token") ?? "";
    url.searchParams.delete("token");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    queueMicrotask(() => {
      if (resetToken) setToken(resetToken);
      else setError("This reset link is invalid or has expired.");
    });
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || !token) return;
    setLoading(true);
    setError("");

    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") ?? "");
    const confirmPassword = String(data.get("confirmPassword") ?? "");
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
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: password, token }),
        cache: "no-store",
      });
      if (!response.ok) {
        setError("This reset link is invalid or expired. Request a new one.");
        return;
      }
      setSuccess(true);
    } catch {
      setError("Password reset is temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return <p className="auth-success" role="status">Your password has been updated. You can now sign in.</p>;
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label className="auth-field">
        <span>New password</span>
        <input className="auth-input" type="password" name="password" autoComplete="new-password" required minLength={8} maxLength={128} />
      </label>
      <label className="auth-field">
        <span>Confirm new password</span>
        <input className="auth-input" type="password" name="confirmPassword" autoComplete="new-password" required minLength={8} maxLength={128} />
      </label>
      {error ? <p className="auth-error" role="alert">{error}</p> : null}
      <button className="auth-button" type="submit" disabled={loading || !token}>
        {loading ? "Updating…" : "Update password"}
      </button>
    </form>
  );
}
