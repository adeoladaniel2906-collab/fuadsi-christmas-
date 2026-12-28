"use client";

import { useState } from "react";

export function SignOutButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        cache: "no-store",
      });
      if (!response.ok) {
        setError("We could not sign you out. Please try again.");
        return;
      }
      window.location.replace("/");
    } catch {
      setError("Sign-out is temporarily unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-form">
      <button className="auth-button auth-button-secondary" type="button" onClick={signOut} disabled={loading}>
        {loading ? "Signing out…" : "Sign out"}
      </button>
      {error ? <p className="auth-error" role="alert">{error}</p> : null}
    </div>
  );
}
