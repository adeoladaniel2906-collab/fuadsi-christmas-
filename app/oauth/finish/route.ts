import { NextRequest, NextResponse } from "next/server";
import { getAuthServiceBaseUrl } from "@/lib/auth/service-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authServiceUrl = getAuthServiceBaseUrl();
  const appOrigin = process.env.APP_ORIGIN;
  if (!authServiceUrl || !appOrigin) {
    return NextResponse.json({ error: "Authentication is not configured." }, { status: 503 });
  }

  const requestOrigin = request.headers.get("origin");
  if (requestOrigin && requestOrigin !== appOrigin) {
    return NextResponse.json({ error: "Origin not allowed." }, { status: 403 });
  }

  const headers = new Headers();
  const cookie = request.headers.get("cookie");
  if (cookie) headers.set("Cookie", cookie);
  if (requestOrigin) headers.set("Origin", requestOrigin);

  try {
    const upstream = await fetch(new URL("/oauth/finish", authServiceUrl), {
      method: "GET",
      headers,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(8_000),
    });

    const responseHeaders = new Headers({ "Cache-Control": "no-store" });
    const location = upstream.headers.get("location");
    if (location) responseHeaders.set("Location", location);
    for (const value of upstream.headers.getSetCookie()) {
      responseHeaders.append("Set-Cookie", value);
    }

    return new NextResponse(null, {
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
