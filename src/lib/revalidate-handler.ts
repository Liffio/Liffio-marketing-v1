/**
 * POST /api/revalidate?secret=...  { paths?: string[] }
 *
 * Called by reactova-api's pricing publisher right after it writes the new
 * pricing document to Atlas, so liffio.com shows the change within seconds
 * instead of at the end of the 300s window.
 *
 * Every valid call expires the pricing data tag, which refreshes EVERY page
 * that reads pricing (dynamic or static), then marks each listed path. The
 * list is a courtesy: the tag alone is enough.
 *
 * Template and profile pages (one-go build 12.9): `/templates`, `/t/{id}`, `/@{name}` and
 * `/u/{name}` also expire their data tags, and `/@name` marks `/u/name`, the route the rewrite
 * serves it from.
 *
 * The logic lives here with its Next.js functions injected, so `node --test`
 * can drive it; src/app/api/revalidate/route.ts is the thin wiring.
 */
import { timingSafeEqual } from "node:crypto";
import { templateRevalidation } from "@/lib/templates-store";

export const DEFAULT_REVALIDATE_PATHS = ["/pricing", "/"] as const;
const MAX_PATHS = 20;
const MAX_PATH_LENGTH = 1024;

export type RevalidateDeps = {
  /** process.env.REVALIDATION_SECRET. Unset means every call is refused. */
  secret: string | undefined;
  /** Expire the pricing data tag now. */
  expirePricing: () => void;
  revalidatePath: (path: string) => void;
  /** Expire one data tag now (templates and profiles). */
  expireTag?: (tag: string) => void;
  log?: (message: string) => void;
};

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Constant-time comparison, so response timing never leaks how much of a guess matched. */
export function secretMatches(given: string | null, expected: string | undefined): boolean {
  if (!expected || !given) return false;
  const a = Buffer.from(given, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

const isRoutePath = (value: unknown): value is string =>
  typeof value === "string" &&
  value.startsWith("/") &&
  !value.startsWith("//") &&
  value.length <= MAX_PATH_LENGTH &&
  !/\s/.test(value);

/** The paths to mark: the body's list when valid, the default when absent, null when malformed. */
function readPaths(body: unknown): string[] | null {
  if (body === undefined || body === null) return [...DEFAULT_REVALIDATE_PATHS];
  if (typeof body !== "object" || Array.isArray(body)) return null;
  const paths = (body as { paths?: unknown }).paths;
  if (paths === undefined) return [...DEFAULT_REVALIDATE_PATHS];
  if (!Array.isArray(paths) || paths.length > MAX_PATHS || !paths.every(isRoutePath)) return null;
  return [...new Set(paths)];
}

export async function handleRevalidate(request: Request, deps: RevalidateDeps): Promise<Response> {
  const log = deps.log ?? ((message: string) => console.error(message));
  const secret = new URL(request.url).searchParams.get("secret");
  if (!deps.secret) log("[revalidate] REVALIDATION_SECRET is not set: refusing every call");
  if (!secretMatches(secret, deps.secret)) {
    return json({ error: "Invalid secret" }, 401);
  }

  // An empty or non-JSON body means "use the defaults", not an error.
  const text = await request.text().catch(() => "");
  let body: unknown;
  if (text.trim() !== "") {
    try {
      body = JSON.parse(text);
    } catch {
      return json({ error: "Body must be JSON: { paths?: string[] }" }, 400);
    }
  }
  const paths = readPaths(body);
  if (!paths) {
    return json({ error: `paths must be an array of at most ${MAX_PATHS} route paths starting with "/"` }, 400);
  }

  try {
    deps.expirePricing();
    const targets = templateRevalidation(paths);
    for (const tag of targets.tags) deps.expireTag?.(tag);
    for (const path of targets.paths) deps.revalidatePath(path);
    return json({ revalidated: true, paths }, 200);
  } catch (error) {
    log(`[revalidate] failed: ${(error as Error).message}`);
    return json({ error: "Revalidation failed" }, 500);
  }
}
