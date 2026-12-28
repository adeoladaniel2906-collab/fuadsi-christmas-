import "server-only";

import { headers } from "next/headers";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { getAuthServiceBaseUrl } from "@/lib/auth/service-url";

export type AuthIdentity = {
  id: string;
  email: string;
  name: string | null;
  emailVerified: boolean;
};

export class AuthProviderUnavailableError extends Error {
  constructor() {
    super("Authentication provider is unavailable.");
    this.name = "AuthProviderUnavailableError";
  }
}

let remoteJwks: ReturnType<typeof createRemoteJWKSet> | undefined;

function getJwks() {
  if (remoteJwks) return remoteJwks;

  const jwksUrl = process.env.AUTH_JWKS_URL;
  if (!jwksUrl) throw new AuthProviderUnavailableError();

  const parsed = new URL(jwksUrl);
  const isPrivateRailwayHttp = parsed.protocol === "http:" && parsed.hostname.endsWith(".railway.internal");
  if (parsed.protocol !== "https:" && !isPrivateRailwayHttp) throw new AuthProviderUnavailableError();

  remoteJwks = createRemoteJWKSet(parsed, {
    timeoutDuration: 5_000,
    cooldownDuration: 30_000,
    cacheMaxAge: 10 * 60_000,
  });
  return remoteJwks;
}

function getBetterAuthCookie(cookieHeader: string | null) {
  if (!cookieHeader) return null;
  const pair = cookieHeader.split(";").map((part) => part.trim()).find((part) => {
    const name = part.slice(0, part.indexOf("="));
    return name === "__Secure-better-auth.session_token" || name === "better-auth.session_token";
  });
  return pair ?? null;
}

export async function getAuthIdentity(): Promise<AuthIdentity | null> {
  const cookie = getBetterAuthCookie((await headers()).get("cookie"));
  if (!cookie) return null;

  const authServiceUrl = getAuthServiceBaseUrl();
  const issuer = process.env.AUTH_JWT_ISSUER;
  const audience = process.env.AUTH_JWT_AUDIENCE;
  if (!authServiceUrl || !issuer || !audience || !process.env.BETTER_AUTH_URL || issuer !== process.env.BETTER_AUTH_URL) {
    throw new AuthProviderUnavailableError();
  }

  const tokenHeaders = new Headers({ Cookie: cookie });
  const clientIp = (await headers()).get("x-real-ip");
  if (clientIp) tokenHeaders.set("x-real-ip", clientIp);

  let tokenResponse: Response;
  try {
    tokenResponse = await fetch(new URL("/api/auth/token", authServiceUrl), {
      headers: tokenHeaders,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    throw new AuthProviderUnavailableError();
  }

  if (tokenResponse.status === 401 || tokenResponse.status === 403) return null;
  if (!tokenResponse.ok) throw new AuthProviderUnavailableError();

  let token: unknown;
  try {
    const body = await tokenResponse.json() as { token?: unknown };
    token = body.token;
  } catch {
    throw new AuthProviderUnavailableError();
  }
  if (typeof token !== "string") throw new AuthProviderUnavailableError();

  try {
    const { payload } = await jwtVerify(token, getJwks(), {
      issuer,
      audience,
      algorithms: ["RS256"],
    });

    if (typeof payload.sub !== "string" || typeof payload.email !== "string") return null;
    return {
      id: payload.sub,
      email: payload.email,
      name: typeof payload.name === "string" ? payload.name : null,
      emailVerified: payload.emailVerified === true,
    };
  } catch (error) {
    if (
      error instanceof AuthProviderUnavailableError ||
      error instanceof TypeError ||
      (error instanceof Error && error.name === "JWKSTimeout")
    ) {
      throw new AuthProviderUnavailableError();
    }
    // Invalid, expired, wrong-issuer, wrong-audience, or unknown-key JWTs fail closed.
    return null;
  }
}
