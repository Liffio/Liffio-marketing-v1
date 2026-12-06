import "server-only";

/**
 * The site's pricing, loaded on the server. Every page and server component
 * that renders a price gets it from loadPricingData() and passes it to the
 * pure getters in src/lib/pricing-data.ts.
 *
 * Production: liffio_marketing.pricing { _id: "current" } in MongoDB Atlas,
 * upserted by reactova-api's publisher on every package save. Local dev (no
 * MONGODB_MARKETING_URI): src/data/pricing.json.
 *
 * Caching, so a visitor never waits on Atlas:
 *   - Next's data cache (unstable_cache), tag "marketing-pricing", 300s. The
 *     backend calls /api/revalidate after each publish, which expires the tag
 *     at once; the 300s window is the safety net when that call is lost.
 *     Reading through it also lowers a static page's ISR interval to 300s.
 *   - React cache() on top, so one render reads the data cache once.
 *   - If Atlas is down when an entry goes stale, the read throws inside the
 *     cache and Next keeps serving the stale entry (pricing-store.ts).
 *
 * 🚩 This module imports the MongoDB driver. "server-only" makes a client
 * import of it a build error, so the URI can never reach a browser bundle.
 */
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { MongoClient } from "mongodb";
import type { PricingSchema } from "@/types/pricing-schema";
import {
  PRICING_CACHE_TAG,
  PRICING_COLLECTION,
  PRICING_DB,
  PRICING_REVALIDATE_SECONDS,
  readPricing,
  readPricingOrNull,
  type PricingCollectionLike,
} from "@/lib/pricing-store";

type ClientEntry = { uri: string; connecting: Promise<MongoClient> };

/**
 * One client per server instance. Kept on globalThis so dev-mode module
 * reloads do not open a new pool on every edit. A failed connect is dropped so
 * the next read dials again.
 */
const globalForMongo = globalThis as typeof globalThis & { __liffioPricingMongo?: ClientEntry };

async function pricingCollection(uri: string): Promise<PricingCollectionLike> {
  let entry = globalForMongo.__liffioPricingMongo;
  if (!entry || entry.uri !== uri) {
    const client = new MongoClient(uri, {
      appName: "liffio-marketing-site",
      // A page render must not hang on Atlas: fail fast, and the cache serves stale.
      serverSelectionTimeoutMS: 5_000,
      connectTimeoutMS: 5_000,
      // Reads are rare (the data cache absorbs traffic); keep serverless pools small on M0.
      maxPoolSize: 5,
    });
    const created: ClientEntry = { uri, connecting: client.connect() };
    created.connecting.catch(() => {
      if (globalForMongo.__liffioPricingMongo === created) globalForMongo.__liffioPricingMongo = undefined;
    });
    globalForMongo.__liffioPricingMongo = created;
    entry = created;
  }
  const client = await entry.connecting;
  return client.db(PRICING_DB).collection<{ _id: string }>(PRICING_COLLECTION) as unknown as PricingCollectionLike;
}

let warnedSeedInProduction = false;

/** The local-dev seed. A dynamic import: production never loads it while the URI is set. */
async function readSeed(): Promise<unknown> {
  if (process.env.NODE_ENV === "production" && !warnedSeedInProduction) {
    warnedSeedInProduction = true;
    console.warn(
      "[pricing-data] MONGODB_MARKETING_URI is not set: serving src/data/pricing.json, which is NOT the live catalogue",
    );
  }
  const seed = await import("@/data/pricing.json", { with: { type: "json" } });
  return seed.default;
}

const readLive = () =>
  readPricing({ uri: process.env.MONGODB_MARKETING_URI || undefined, collection: pricingCollection, readSeed });

/**
 * One uncached read: Atlas (or the seed in dev), validated, `_id` and
 * `contentHash` stripped. null on any failure, never throws.
 */
export async function fetchPricingFromMongo(): Promise<PricingSchema | null> {
  return readPricingOrNull(readLive);
}

const cachedRead = unstable_cache(readLive, ["marketing-pricing", "v1"], {
  tags: [PRICING_CACHE_TAG],
  revalidate: PRICING_REVALIDATE_SECONDS,
});

/**
 * The pricing every page renders: cached, revalidated on publish, null when
 * there is none (pages then show "pricing is being updated"). Never throws.
 */
export const loadPricingData = cache(
  async (): Promise<PricingSchema | null> => readPricingOrNull(cachedRead),
);
