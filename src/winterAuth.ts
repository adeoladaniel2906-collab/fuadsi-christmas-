export const WINTER_API_BASE =
  'https://api-v2.appdeploy.ai/app/fuadsi-winter-2tpoa1';
const AUTH_ORIGIN = 'https://winter-auth-production.up.railway.app';
const AUTH_BASE = AUTH_ORIGIN + '/api/auth';

const SESSION_KEY = 'winter_auth_session';
const ACCESS_KEY = 'winter_auth_access';

export type WinterUser = {
  userId: string;
  email?: string;
  name?: string;
};

export type WinterCurrentUser = {
  user: WinterUser;
  legacyLinked: boolean;
};

function clearTokens() {
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(ACCESS_KEY);
}

function tokenExpiry(token: string): number {
  try {
    const segment = token.split('.')[1];
    if (!segment) return 0;
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const payload = JSON.parse(atob(padded));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : 0;
  } catch {
    return 0;
  }
}

async function readJson(response: Response): Promise<any> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

async function refreshAccessToken(sessionToken: string): Promise<string> {
  const response = await fetch(AUTH_BASE + '/token', {
    method: 'GET',
    headers: { Authorization: 'Bearer ' + sessionToken },
  });
  const body = await readJson(response);
  if (!response.ok || typeof body.token !== 'string') {
    throw new Error(body.message || body.error || 'Your session has expired. Please sign in again.');
  }
  sessionStorage.setItem(ACCESS_KEY, body.token);
  return body.token;
}

export async function getAccessToken(): Promise<string | null> {
  const sessionToken = sessionStorage.getItem(SESSION_KEY);
  if (!sessionToken) return null;

  const accessToken = sessionStorage.getItem(ACCESS_KEY);
  if (accessToken && tokenExpiry(accessToken) > Date.now() + 60_000) {
    return accessToken;
  }

  try {
    return await refreshAccessToken(sessionToken);
  } catch {
    clearTokens();
    return null;
  }
}

async function finishEmailAuthentication(response: Response): Promise<WinterCurrentUser> {
  const body = await readJson(response);
  if (!response.ok) {
    throw new Error(body.message || body.error || 'Authentication failed. Check your details and try again.');
  }

  const sessionToken = response.headers.get('set-auth-token');
  if (!sessionToken) {
    throw new Error('The authentication service did not return a session. Please try again.');
  }

  sessionStorage.setItem(SESSION_KEY, sessionToken);
  sessionStorage.removeItem(ACCESS_KEY);
  await refreshAccessToken(sessionToken);

  const current = await getCurrentUser();
  if (!current) throw new Error('Your account was created, but the app session could not be restored.');
  return current;
}

export async function signInEmail(email: string, password: string): Promise<WinterCurrentUser> {
  const response = await fetch(AUTH_BASE + '/sign-in/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  return finishEmailAuthentication(response);
}

export async function signUpEmail(
  name: string,
  email: string,
  password: string
): Promise<WinterCurrentUser> {
  const response = await fetch(AUTH_BASE + '/sign-up/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
  });
  return finishEmailAuthentication(response);
}

export async function signInGoogle(): Promise<void> {
  const response = await fetch(AUTH_BASE + '/sign-in/social', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: 'google',
      callbackURL: AUTH_ORIGIN + '/oauth/finish',
      errorCallbackURL: window.location.origin + '/?auth_error=google',
    }),
  });
  const body = await readJson(response);
  if (!response.ok || typeof body.url !== 'string') {
    throw new Error(body.message || body.error || 'Google sign-in is not configured yet.');
  }
  window.location.assign(body.url);
}

export async function getAuthProviders(): Promise<{ google: boolean }> {
  const response = await fetch(AUTH_ORIGIN + '/providers');
  const body = await readJson(response);
  if (!response.ok) throw new Error('Could not check sign-in providers.');
  return { google: body.google === true };
}

export async function completeGoogleSignIn(): Promise<void> {
  const url = new URL(window.location.href);
  const authError = url.searchParams.get('auth_error');
  if (authError) {
    url.searchParams.delete('auth_error');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    throw new Error('Google sign-in could not be completed. Please try again.');
  }

  const code = url.searchParams.get('auth_code');
  if (!code) return;

  const response = await fetch(AUTH_ORIGIN + '/oauth/exchange', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const body = await readJson(response);
  url.searchParams.delete('auth_code');
  window.history.replaceState({}, '', url.pathname + url.search + url.hash);

  if (!response.ok || typeof body.sessionToken !== 'string' || typeof body.accessToken !== 'string') {
    throw new Error(body.message || body.error || 'Google sign-in could not be completed. Please try again.');
  }

  sessionStorage.setItem(SESSION_KEY, body.sessionToken);
  sessionStorage.setItem(ACCESS_KEY, body.accessToken);
}

export async function getCurrentUser(): Promise<WinterCurrentUser | null> {
  const token = await getAccessToken();
  if (!token) return null;

  const response = await fetch(WINTER_API_BASE + '/api/me', {
    headers: { Authorization: 'Bearer ' + token },
  });
  const body = await readJson(response);
  if (response.status === 401) {
    clearTokens();
    return null;
  }
  if (!response.ok || !body.user?.userId) {
    throw new Error(body.message || body.error || 'Could not restore your account.');
  }
  return {
    user: body.user as WinterUser,
    legacyLinked: body.legacyLinked === true,
  };
}

export async function signOutWinter(): Promise<void> {
  const sessionToken = sessionStorage.getItem(SESSION_KEY);
  try {
    if (sessionToken) {
      await fetch(AUTH_BASE + '/sign-out', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + sessionToken },
      });
    }
  } finally {
    clearTokens();
  }
}
