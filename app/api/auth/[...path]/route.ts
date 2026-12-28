import { NextRequest, NextResponse } from "next/server";
import { getAuthServiceBaseUrl } from "@/lib/auth/service-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SENSITIVE_AUTH_HEADERS = new Set(["set-auth-token", "set-auth-jwt"]);
const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "content-length",
  "content-encoding",
  "host",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

async function proxyAuthRequest(request: NextRequest) {
  const authServiceUrl = getAuthServiceBaseUrl();
  const appOrigin = process.env.APP_ORIGIN;
  if (!authServiceUrl || !appOrigin) {
    return NextResponse.json({ error: "Authentication is not configured." }, { status: 503 });
  }

  // JWT issuance is server-to-server only. The browser must never receive the
  // session JWT or opaque bearer token through this proxy.
  let normalizedPath: string;
  try {
    normalizedPath = decodeURIComponent(request.nextUrl.pathname).split("/").filter(Boolean).join("/").toLowerCase();
  } catch {
    return NextResponse.json({ error: "Invalid path." }, { status: 400 });
  }
  if (normalizedPath === "api/auth/token") {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const requestOrigin = request.headers.get("origin");
  if (requestOrigin && requestOrigin !== appOrigin) {
    return NextResponse.json({ error: "Origin not allowed." }, { status: 403 });
  }

  const upstreamUrl = new URL(request.nextUrl.pathname + request.nextUrl.search, authServiceUrl);
  const headers = new Headers(request.headers);
  for (const name of HOP_BY_HOP_HEADERS) headers.delete(name);

  const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer();

  try {
    const upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });

    const responseHeaders = new Headers();
    upstream.headers.forEach((value, name) => {
      if (
        !HOP_BY_HOP_HEADERS.has(name.toLowerCase()) &&
        !SENSITIVE_AUTH_HEADERS.has(name.toLowerCase()) &&
        name.toLowerCase() !== "set-cookie"
      ) {
        responseHeaders.set(name, value);
      }
    });

    // Preserve individual Set-Cookie headers. Combining them breaks cookie parsing.
    for (const cookie of upstream.headers.getSetCookie()) {
      responseHeaders.append("Set-Cookie", cookie);
    }
    responseHeaders.set("Cache-Control", "no-store");

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      { error: "Authentication service is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export const GET = proxyAuthRequest;
export const POST = proxyAuthRequest;
export const PUT = proxyAuthRequest;
export const PATCH = proxyAuthRequest;
export const DELETE = proxyAuthRequest;
export const OPTIONS = proxyAuthRequest;
