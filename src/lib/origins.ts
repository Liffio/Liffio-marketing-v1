/**
 * The API and the app this site talks to.
 *
 * `next dev` never leaves this machine: a live address in an env file, or no env at all, used to
 * send local signups and sign-ins to the real API. Anything that isn't local is ignored there.
 * Both variables are read by their full name so Next can inline them in the browser bundle.
 */

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\]|[a-z0-9-]+\.localhost)$/;

export function isLocalUrl(url: string): boolean {
  try {
    return LOCAL_HOST.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

export function pickOrigin(
  configured: string | undefined,
  live: string,
  local: string,
  isLocal: boolean,
): string {
  const value = configured?.trim();
  const origin = isLocal ? (value && isLocalUrl(value) ? value : local) : value || live;
  return origin.replace(/\/+$/, "");
}

const IS_DEV = process.env.NODE_ENV === "development";

export const API_ORIGIN = pickOrigin(
  process.env.NEXT_PUBLIC_API_URL,
  "https://api.liffio.com",
  "http://localhost:3001",
  IS_DEV,
);

export const APP_ORIGIN = pickOrigin(
  process.env.NEXT_PUBLIC_APP_URL,
  "https://app.liffio.com",
  "http://localhost:8080",
  IS_DEV,
);
