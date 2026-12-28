"use client";

import { useEffect, useState } from "react";

export function OAuthReturnHandler() {
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const url = new URL(window.location.href);
    const code = url.searchParams.get("auth_code");
    const authError = url.searchParams.get("auth_error");

    if (authError) {
      url.searchParams.delete("auth_error");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      queueMicrotask(() => {
        if (!cancelled) setError("Sign-in could not be completed. Please try again.");
      });
      return () => {
        cancelled = true;
      };
    }

    if (!code) return;

    // Remove the short-lived one-time code from browser history before exchanging it.
    url.searchParams.delete("auth_code");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);

    void fetch("/api/oauth/exchange", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
      cache: "no-store",
    }).then((response) => {
      if (!response.ok) throw new Error("OAuth exchange failed");
      if (!cancelled) window.location.replace("/");
    }).catch(() => {
      if (!cancelled) setError("Sign-in could not be completed. Please sign in again.");
    });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!error) return null;
  return <p className="auth-return-error" role="alert">{error}</p>;
}
