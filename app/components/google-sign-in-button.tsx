"use client";

import { useState } from "react";

export function GoogleSignInButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function startGoogleSignIn() {
    if (loading) return;
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/sign-in/social", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "google",
          callbackURL: `${window.location.origin}/oauth/finish`,
        }),
        cache: "no-store",
      });
      const result = await response.json() as { url?: unknown };
      if (!response.ok || typeof result.url !== "string") {
        setError("Google sign-in is temporarily unavailable.");
        return;
      }
      window.location.assign(result.url);
    } catch {
      setError("Google sign-in is temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="google-auth">
      <button className="auth-button auth-button-secondary" type="button" onClick={startGoogleSignIn} disabled={loading}>
        {loading ? "Connecting…" : "Continue with Google"}
      </button>
      {error ? <p className="auth-error" role="alert">{error}</p> : null}
    </div>
  );
}
