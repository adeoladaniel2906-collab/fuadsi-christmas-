import { betterAuth } from "better-auth@1.7.32";
import { bearer, jwt } from "better-auth/plugins@1.7.32";
import { getMigrations } from "better-auth/db/migration@1.7.32";
import { Pool } from "pg@8.16.3";

const appOrigin = "https://fuadsi-winter-2tpoa1.v2.appdeploy.ai";
const baseURL = Bun.env.BETTER_AUTH_URL!;
const pool = new Pool({
  connectionString: Bun.env.DATABASE_URL,
  max: 5,
  connectionTimeoutMillis: 8000,
  ssl: { rejectUnauthorized: false },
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
  appName: "FUADSI Winter",
  baseURL,
  secret: Bun.env.BETTER_AUTH_SECRET,
  database: pool,
  trustedOrigins: [appOrigin],
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },
  socialProviders,
  advanced: {
    defaultCookieAttributes: {
      sameSite: "none",
      secure: true,
      httpOnly: true,
    },
  },
  plugins: [
    bearer(),
    jwt({
      jwks: { keyPairConfig: { alg: "RS256", modulusLength: 3072 } },
      jwt: {
        issuer: baseURL,
        audience: "https://api-v2.appdeploy.ai/app/fuadsi-winter-2tpoa1",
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
  const migration = await getMigrations(auth.options);
  await migration.runMigrations();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS winter_oauth_handoffs (
      code text PRIMARY KEY,
      session_token text NOT NULL,
      access_token text NOT NULL,
      expires_at timestamptz NOT NULL
    )
  `);
  console.log("FUADSI Winter auth database is ready");
})();

ready.catch(error => console.error("FUADSI Winter auth database initialization failed", error));

const allowedHeaders = "Content-Type, Authorization, X-Requested-With";
const allowedMethods = "GET, POST, PUT, PATCH, DELETE, OPTIONS";

function corsHeaders(origin: string | null) {
  const headers = new Headers();
  if (origin === appOrigin) {
    headers.set("Access-Control-Allow-Origin", appOrigin);
    headers.set("Access-Control-Allow-Credentials", "true");
    headers.set("Access-Control-Allow-Headers", allowedHeaders);
    headers.set("Access-Control-Allow-Methods", allowedMethods);
    headers.set("Access-Control-Expose-Headers", "set-auth-token");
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
      return Response.json({ status: "ok", service: "winter-auth" }, { headers });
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
        const tokenResponse = await fetch(baseURL + "/api/auth/token", {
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
      console.error("Auth request failed", error);
      return Response.json({ error: "Authentication service unavailable" }, { status: 503, headers });
    }
  },
});

console.log('FUADSI Winter auth listening on port', server.port, 'configured PORT', Bun.env.PORT || 'unset');
