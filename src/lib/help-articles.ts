/**
 * Help articles: the app's own guides, published by the API to liffio_marketing.help in Atlas.
 * Pure functions only, so tests and client components can use them. Loading is in
 * help-data.server.ts.
 */

export const HELP_COLLECTION = "help";
export const HELP_DOC_ID = "current";
/** The data-cache tag every help read carries. /api/revalidate expires it. */
export const HELP_CACHE_TAG = "marketing-help";
export const HELP_REVALIDATE_SECONDS = 300;

export type HelpStep = { title: string; text: string; anchor: string | null };

export type HelpArticle = {
  slug: string;
  guideKey: string;
  topic: string;
  title: string;
  updatedAt: string;
  videoUrl: string | null;
  steps: HelpStep[];
};

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

function isArticle(v: unknown): v is HelpArticle {
  const a = v as HelpArticle | null;
  return (
    typeof a === "object" &&
    a !== null &&
    [a.slug, a.guideKey, a.topic, a.title, a.updatedAt].every(isText) &&
    /^[a-z0-9-]+$/.test(a.slug) &&
    (a.videoUrl === null || /^https:\/\//.test(a.videoUrl)) &&
    Array.isArray(a.steps) &&
    a.steps.length > 0 &&
    a.steps.every((s) => isText(s?.title) && isText(s?.text))
  );
}

/** The published articles. Throws when the document is missing or malformed, so a cache keeps the last good copy. */
export function articlesFromDocument(doc: unknown): HelpArticle[] {
  const articles = (doc as { articles?: unknown } | null)?.articles;
  if (!Array.isArray(articles) || articles.length === 0 || !articles.every(isArticle)) {
    throw new Error("the help document is missing or malformed");
  }
  return articles;
}

export type Topic = { name: string; articles: HelpArticle[] };

/** Articles under their module, in the order they were published in. */
export function byTopic(articles: readonly HelpArticle[]): Topic[] {
  const topics = new Map<string, HelpArticle[]>();
  for (const a of articles) topics.set(a.topic, [...(topics.get(a.topic) ?? []), a]);
  return [...topics].map(([name, list]) => ({ name, articles: list }));
}

/** Articles that have every word somewhere, with title matches first. */
export function searchArticles(articles: readonly HelpArticle[], query: string): HelpArticle[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...articles];
  const inTitle = (a: HelpArticle) => words.every((w) => a.title.toLowerCase().includes(w));
  return articles
    .filter((a) => {
      const text = [a.title, a.topic, ...a.steps.flatMap((s) => [s.title, s.text])].join(" ").toLowerCase();
      return words.every((w) => text.includes(w));
    })
    .sort((a, b) => Number(inTitle(b)) - Number(inTitle(a)));
}

const WORDS_A_MINUTE = 200;

export const readMinutes = (a: HelpArticle): number =>
  Math.max(1, Math.round(a.steps.map((s) => `${s.title} ${s.text}`).join(" ").split(/\s+/).length / WORDS_A_MINUTE));

/** Opens the app on this guide, at this step (counted from 1). */
export const showInAppUrl = (appOrigin: string, guideKey: string, step = 1): string =>
  `${appOrigin}/guides?show=${encodeURIComponent(guideKey)}&step=${step}`;
