import { betterAuth } from "better-auth@1.7.32";
import { jwt } from "better-auth/plugins@1.7.32";
import { Pool } from "pg@8.16.3";

const appOrigin = Bun.env.APP_ORIGIN!;
const baseURL = Bun.env.BETTER_AUTH_URL!;
const authServiceUrl = Bun.env.AUTH_SERVICE_URL!;
const jwtIssuer = Bun.env.AUTH_JWT_ISSUER!;
const jwtAudience = Bun.env.AUTH_JWT_AUDIENCE!;
const databaseCaCert = Bun.env.DATABASE_CA_CERT?.replace(/\\n/g, "\n");

if (!appOrigin || !baseURL || !authServiceUrl || !jwtIssuer || !jwtAudience || !databaseCaCert ||
    !Bun.env.BETTER_AUTH_SECRET || !Bun.env.DATABASE_URL) {
  throw new Error("Novara auth is missing a required production environment variable.");
}
const parsedAppOrigin = new URL(appOrigin);
const parsedAuthServiceUrl = new URL(authServiceUrl);
if (Bun.env.NODE_ENV === "production" && (parsedAuthServiceUrl.protocol !== "http:" || !parsedAuthServiceUrl.hostname.endsWith(".railway.internal"))) {
  throw new Error("AUTH_SERVICE_URL must use the private Railway service domain in production.");
}
for (const value of [baseURL, jwtIssuer]) {
  const parsed = new URL(value);
  if (parsed.protocol !== "https:") throw new Error("Novara auth URLs must use HTTPS.");
}
if (parsedAppOrigin.protocol !== "https:" || parsedAppOrigin.origin !== appOrigin) {
  throw new Error("APP_ORIGIN must be an HTTPS origin without a path or trailing slash.");
}
if (baseURL !== appOrigin) {
  throw new Error("BETTER_AUTH_URL must exactly match APP_ORIGIN.");
}
if (jwtIssuer !== baseURL) {
  throw new Error("AUTH_JWT_ISSUER must exactly match BETTER_AUTH_URL.");
}
const databaseUrl = new URL(Bun.env.DATABASE_URL!);
// Supply the CA explicitly and verify both its chain and the database hostname.
// Remove libpq SSL options from the URL so they cannot override the verified TLS object.
for (const key of ["sslmode", "sslrootcert", "sslcert", "sslkey"]) {
  databaseUrl.searchParams.delete(key);
}
const pool = new Pool({
  connectionString: databaseUrl.toString(),
  max: 5,
  connectionTimeoutMillis: 8000,
  ssl: { ca: databaseCaCert, rejectUnauthorized: true },
});

const googleEnabled = Boolean(Bun.env.GOOGLE_CLIENT_ID && Bun.env.GOOGLE_CLIENT_SECRET);
const socialProviders = googleEnabled
  ? {
      google: {
        clientId: Bun.env.GOOGLE_CLIENT_ID!,
        clientSecret: Bun.env.GOOGLE_CLIENT_SECRET!,
        prompt: "select_account",
      },
    }
  : {};

const auth = betterAuth({
  appName: "Novara",
  baseURL,
  secret: Bun.env.BETTER_AUTH_SECRET,
  database: pool,
  trustedOrigins: [appOrigin],
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      const apiKey = Bun.env.RESEND_API_KEY;
      const from = Bun.env.RESEND_FROM_EMAIL;
      if (!apiKey || !from) {
        throw new Error("Novara password recovery email is not configured.");
      }

      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [user.email],
          subject: "Reset your Novara password",
          text: `Hello ${user.name || "there"},\n\nUse this secure link to reset your Novara password. It expires in one hour:\n\n${url}\n\nIf you did not request this, you can ignore this email.`,
        }),
      });

      if (!response.ok) {
        console.error("Novara password reset email delivery failed", response.status);
        throw new Error("Password reset email delivery failed.");
      }
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
      "/request-password-reset": { window: 60, max: 3 },
      "/reset-password": { window: 60, max: 5 },
      "/token": { window: 60, max: 300 },
    },
  },
  socialProviders,
  advanced: {
    useSecureCookies: true,
    ipAddress: { ipAddressHeaders: ["x-real-ip"] },
    defaultCookieAttributes: {
      sameSite: "lax",
      secure: true,
      httpOnly: true,
    },
  },
  plugins: [
    jwt({
      disableSettingJwtHeader: true,
      jwks: { keyPairConfig: { alg: "RS256", modulusLength: 3072 } },
      jwt: {
        issuer: jwtIssuer,
        audience: jwtAudience,
        expirationTime: "15m",
        definePayload: ({ user }) => ({
          id: user.id,
          email: user.email,
          emailVerified: user.emailVerified,
          name: user.name,
        }),
      },
    }),
  ],
});

const ready = (async () => {
  // Read-only schema gate: the live auth schema must already exist.
  // Do not run Better Auth migrations automatically during the cutover.
  const requiredTables = ["user", "session", "account", "verification", "jwks", "winter_oauth_handoffs"];
  const result = await pool.query(
    `SELECT table_name
       FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name = ANY($1::text[])`,
    [requiredTables],
  );
  const existingTables = new Set(result.rows.map((row: { table_name: string }) => row.table_name));
  const missingTables = requiredTables.filter((table) => !existingTables.has(table));
  if (missingTables.length) {
    throw new Error(`Required existing auth tables are missing: ${missingTables.join(", ")}`);
  }
  await pool.query("SELECT 1");
  console.log("Novara auth database schema verified (read-only)");
})();
ready.catch(error => console.error("Novara auth database initialization failed", error instanceof Error ? error.name : "UnknownError"));

const allowedHeaders = "Content-Type, Authorization, X-Requested-With";
const allowedMethods = "GET, POST, PUT, PATCH, DELETE, OPTIONS";

function corsHeaders(origin: string | null) {
  const headers = new Headers();
  if (origin === appOrigin) {
    headers.set("Access-Control-Allow-Origin", appOrigin);
    headers.set("Access-Control-Allow-Credentials", "true");
    headers.set("Access-Control-Allow-Headers", allowedHeaders);
    headers.set("Access-Control-Allow-Methods", allowedMethods);
    headers.set("Access-Control-Expose-Headers", "set-auth-token, set-auth-jwt");
    headers.set("Vary", "Origin");
  }
  return headers;
}

const port = Number(Bun.env.PORT || 3000);
const server = Bun.serve({
  port,
  async fetch(request) {
    const origin = request.headers.get("origin");
    const headers = corsHeaders(origin);
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }
    if (origin && origin !== appOrigin) {
      return Response.json({ error: "Origin not allowed" }, { status: 403 });
    }
    if (url.pathname === "/health") {
      try {
        await ready;
        await pool.query("SELECT 1");
        return Response.json({ status: "ok", service: "novara-auth" }, { headers });
      } catch {
        return Response.json({ status: "not_ready", service: "novara-auth" }, { status: 503, headers });
      }
    }
    if (url.pathname === "/providers") {
      return Response.json({ emailPassword: true, google: googleEnabled }, { headers });
    }

    try {
      await ready;
      if (url.pathname === "/oauth/finish" && request.method === "GET") {
        const current = await auth.api.getSession({ headers: request.headers });
        const sessionToken = current?.session?.token;
        if (!sessionToken) return Response.redirect(appOrigin + "/?auth_error=session", 303);
        const tokenResponse = await fetch(new URL("/api/auth/token", authServiceUrl), {
          headers: { cookie: request.headers.get("cookie") || "" },
        });
        if (!tokenResponse.ok) return Response.redirect(appOrigin + "/?auth_error=token", 303);
        const tokenBody = await tokenResponse.json() as { token?: string };
        if (!tokenBody.token) return Response.redirect(appOrigin + "/?auth_error=token", 303);
        const code = crypto.randomUUID().replaceAll("-", "");
        await pool.query(
          "INSERT INTO winter_oauth_handoffs (code, session_token, access_token, expires_at) VALUES ($1, $2, $3, NOW() + INTERVAL '2 minutes')",
          [code, sessionToken, tokenBody.token],
        );
        return Response.redirect(appOrigin + "/?auth_code=" + encodeURIComponent(code), 303);
      }
      if (url.pathname === "/oauth/exchange" && request.method === "POST") {
        const body = await request.json() as { code?: string };
        if (!body.code || !/^[a-f0-9]{32}$/.test(body.code)) {
          return Response.json({ error: "Invalid sign-in code" }, { status: 400, headers });
        }
        const result = await pool.query(
          "DELETE FROM winter_oauth_handoffs WHERE code = $1 AND expires_at > NOW() RETURNING session_token, access_token",
          [body.code],
        );
        const row = result.rows[0];
        if (!row) return Response.json({ error: "Sign-in code expired or already used" }, { status: 400, headers });
        return Response.json({ sessionToken: row.session_token, accessToken: row.access_token }, { headers });
      }
      const response = await auth.handler(request);
      const responseHeaders = new Headers(response.headers);
      for (const [key, value] of headers.entries()) responseHeaders.set(key, value);
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders,
      });
    } catch (error) {
      console.error("Auth request failed", error instanceof Error ? error.name : "UnknownError");
      return Response.json({ error: "Authentication service unavailable" }, { status: 503, headers });
    }
  },
});

console.log('Novara auth listening on port', server.port, 'configured PORT', Bun.env.PORT || 'unset');
