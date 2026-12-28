import { NextRequest, NextResponse } from "next/server";
import { getAuthServiceBaseUrl } from "@/lib/auth/service-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SESSION_COOKIE = "__Secure-better-auth.session_token";
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export async function POST(request: NextRequest) {
  const authServiceUrl = getAuthServiceBaseUrl();
  const appOrigin = process.env.APP_ORIGIN;

  if (!authServiceUrl || !appOrigin) {
    return NextResponse.json({ error: "Authentication is not configured." }, { status: 503 });
  }

  const requestOrigin = request.headers.get("origin");
  if (requestOrigin && requestOrigin !== appOrigin) {
    return NextResponse.json({ error: "Origin not allowed." }, { status: 403 });
  }

  let code: unknown;
  try {
    const body = await request.json();
    code = body?.code;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (typeof code !== "string" || !/^[a-f0-9]{32}$/.test(code)) {
    return NextResponse.json({ error: "Invalid or expired sign-in code." }, { status: 400 });
  }

  try {
    const upstream = await fetch(new URL("/oauth/exchange", authServiceUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: appOrigin,
      },
      body: JSON.stringify({ code }),
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(8_000),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Sign-in code expired or already used. Please sign in again." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    const result = await upstream.json() as { sessionToken?: unknown };
    if (typeof result.sessionToken !== "string" || result.sessionToken.length < 20) {
      return NextResponse.json({ error: "Authentication response was invalid." }, { status: 502 });
    }

    // Keep the opaque Better Auth session token HttpOnly. The JWT is fetched and
    // verified server-side against JWKS; it is never returned to browser JavaScript.
    const response = NextResponse.json({ ok: true }, {
      headers: { "Cache-Control": "no-store" },
    });
    response.cookies.set(SESSION_COOKIE, result.sessionToken, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "Authentication service is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
