import { db, error, type RouterMiddleware } from '@appdeploy/sdk';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const RAILWAY_AUTH_URL = 'https://winter-auth-production.up.railway.app';
const APP_API_AUDIENCE = 'https://api-v2.appdeploy.ai/app/fuadsi-winter-2tpoa1';
const railwayJwks = createRemoteJWKSet(
  new URL(RAILWAY_AUTH_URL + '/api/auth/jwks')
);

export type RailwayIdentity = {
  railwayUserId: string;
  userId: string;
  email?: string;
  name?: string;
  emailVerified: boolean;
  legacyLinked: boolean;
};

type AuthEvent = {
  headers?: Record<string, string | undefined>;
};

function authorizationHeader(event: AuthEvent): string | undefined {
  const entry = Object.entries(event.headers || {}).find(
    ([key]) => key.toLowerCase() === 'authorization'
  );
  return entry?.[1];
}

export async function getRailwayIdentity(
  event: AuthEvent
): Promise<RailwayIdentity | null> {
  const authorization = authorizationHeader(event);
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) return null;

  try {
    const { payload } = await jwtVerify(match[1], railwayJwks, {
      issuer: RAILWAY_AUTH_URL,
      audience: APP_API_AUDIENCE,
    });

    const railwayUserId =
      typeof payload.id === 'string'
        ? payload.id
        : typeof payload.sub === 'string'
          ? payload.sub
          : '';
    if (!railwayUserId) return null;

    let legacyUserId: string | undefined;
    try {
      const links = await db.list<any>('identity_links', {
        filter: { railwayUserId },
        limit: 1,
      });
      legacyUserId = links.items[0]?.legacyUserId;
    } catch {
      // A first-time student has no legacy link yet.
    }

    return {
      railwayUserId,
      userId: legacyUserId || railwayUserId,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      name: typeof payload.name === 'string' ? payload.name : undefined,
      emailVerified: payload.emailVerified === true,
      legacyLinked: Boolean(legacyUserId),
    };
  } catch {
    return null;
  }
}

export function requireRailwayAuth(): RouterMiddleware {
  return async ctx => {
    const identity = await getRailwayIdentity(ctx.event);
    if (!identity) return error('Please sign in to continue.', 401);

    ctx.user = {
      userId: identity.userId,
      email: identity.email,
      name: identity.name,
      scope: 'openid email profile',
    };
  };
}
