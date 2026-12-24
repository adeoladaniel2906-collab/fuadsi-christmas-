import { getAccessToken, WINTER_API_BASE } from './winterAuth';

type ApiConfig = {
  params?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
};

async function request(
  method: string,
  path: string,
  data?: unknown,
  config?: ApiConfig
): Promise<{ data: any }> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(config?.params || {})) {
    if (value !== undefined) params.set(key, String(value));
  }
  const query = params.toString();
  const url = WINTER_API_BASE + path + (query ? '?' + query : '');
  const headers = new Headers(config?.headers || {});
  const token = await getAccessToken();
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (data !== undefined) headers.set('Content-Type', 'application/json');

  const response = await fetch(url, {
    method,
    headers,
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const text = await response.text();
  let body: any = {};
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = { message: text };
    }
  }
  if (!response.ok) {
    throw new Error(body.message || body.error || 'Request failed (' + response.status + ').');
  }
  return { data: body };
}

export const api = {
  get: (path: string, config?: ApiConfig) => request('GET', path, undefined, config),
  post: (path: string, data?: unknown, config?: ApiConfig) => request('POST', path, data, config),
  put: (path: string, data?: unknown, config?: ApiConfig) => request('PUT', path, data, config),
  delete: (path: string, config?: ApiConfig) => request('DELETE', path, undefined, config),
};
