import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import seed from "@/data/help.json" with { type: "json" };
import {
  articlesFromDocument,
  HELP_CACHE_TAG,
  HELP_COLLECTION,
  HELP_DOC_ID,
  HELP_REVALIDATE_SECONDS,
  type HelpArticle,
} from "@/lib/help-articles";
import { marketingDb } from "@/lib/marketing-mongo.server";
import { redactUri } from "@/lib/pricing-store";

/** The articles the site ships with: for localhost, and until the first publish reaches Atlas. */
const shipped = (): HelpArticle[] => articlesFromDocument(seed);

const cachedRead = unstable_cache(
  async (): Promise<HelpArticle[]> => {
    const uri = process.env.MONGODB_MARKETING_URI;
    if (!uri) return shipped();
    const db = await marketingDb(uri);
    // A throw in here keeps the last good articles in the cache.
    return articlesFromDocument(await db.collection<{ _id: string }>(HELP_COLLECTION).findOne({ _id: HELP_DOC_ID }));
  },
  ["marketing-help", "v1"],
  { tags: [HELP_CACHE_TAG], revalidate: HELP_REVALIDATE_SECONDS },
);

/** Every help article. Never throws: an old article is better than no help. */
export const loadHelpArticles = cache(async (): Promise<HelpArticle[]> => {
  try {
    return await cachedRead();
  } catch (error) {
    const message = redactUri((error as Error).message, process.env.MONGODB_MARKETING_URI);
    console.error(`[help] showing the shipped articles: ${message}`);
    return shipped();
  }
});
