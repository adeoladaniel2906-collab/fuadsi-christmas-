import "server-only";

export function getAuthServiceBaseUrl(): URL | null {
  const raw = process.env.AUTH_SERVICE_URL;
  if (!raw) return null;

  try {
    const url = new URL(raw);
    if (url.pathname !== "/" || url.search || url.hash || url.username || url.password) return null;

    const privateRailway =
      url.protocol === "http:" && url.hostname.endsWith(".railway.internal");
    const localDevelopment =
      process.env.NODE_ENV !== "production" &&
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(url.hostname);
    const secureDevelopment =
      process.env.NODE_ENV !== "production" && url.protocol === "https:";

    if (process.env.NODE_ENV === "production" && !privateRailway) return null;
    if (!privateRailway && !localDevelopment && !secureDevelopment) return null;

    return url;
  } catch {
    return null;
  }
}
