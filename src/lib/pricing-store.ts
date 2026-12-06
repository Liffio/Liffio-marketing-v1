/**
 * Where the site's pricing comes from, with every dependency injected so the
 * logic runs under `node --test` without Next.js, a database or module mocks.
 * src/lib/pricing-data.server.ts wires the real MongoDB driver, the seed file
 * and Next's cache around it.
 *
 *   MONGODB_MARKETING_URI set    ->  liffio_marketing.pricing { _id: "current" }
 *                                    (upserted by reactova-api's publisher)
 *   MONGODB_MARKETING_URI unset  ->  src/data/pricing.json (local development)
 *
 * 🚩 readPricing() THROWS when it cannot produce valid pricing. That is
 * deliberate: inside Next's data cache a throw keeps the last good entry, so an
 * Atlas outage serves the stale page. Returning null there would CACHE the null
 * and blank the pricing for a whole revalidation window. Only
 * readPricingOrNull(), outside the cache, turns a failure into null.
 */
import { findPricingProblems } from "@/lib/pricing-data";
import type { PricingSchema } from "@/types/pricing-schema";

export const PRICING_DB = "liffio_marketing";
export const PRICING_COLLECTION = "pricing";
export const PRICING_DOC_ID = "current";

/** The data-cache tag every pricing read carries; /api/revalidate expires it. */
export const PRICING_CACHE_TAG = "marketing-pricing";

/** The safety net: a missed revalidation call is picked up within 5 minutes. */
export const PRICING_REVALIDATE_SECONDS = 300;

/** The one driver call this module makes, so tests can stand in for the driver. */
export type PricingCollectionLike = {
  findOne(filter: { _id: string }): Promise<Record<string, unknown> | null>;
};

export type PricingSourceDeps = {
  /** MONGODB_MARKETING_URI, read at call time. */
  uri: string | undefined;
  /** The connected pricing collection for this URI. */
  collection: (uri: string) => Promise<PricingCollectionLike>;
  /** The parsed contents of src/data/pricing.json. */
  readSeed: () => Promise<unknown>;
};

export class PricingUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PricingUnavailableError";
  }
}

/** Strip a connection string, and any `user:password@` in one, out of a message. */
export function redactUri(message: string, uri: string | undefined): string {
  let out = message;
  if (uri) out = out.split(uri).join("<MONGODB_MARKETING_URI>");
  return out.replace(/(mongodb(?:\+srv)?:\/\/)[^@\s/]+@/gi, "$1<credentials>@");
}

function assertValid(raw: unknown, source: string): PricingSchema {
  const problems = findPricingProblems(raw);
  if (problems.length > 0) {
    throw new PricingUnavailableError(`${source} is invalid: ${problems.slice(0, 10).join("; ")}`);
  }
  return raw as PricingSchema;
}

/**
 * The Atlas document as the site's schema: `_id` and `contentHash` (publisher
 * bookkeeping) removed, then the same schema checks the seed file gets.
 */
export function pricingFromDocument(doc: Record<string, unknown> | null): PricingSchema {
  if (!doc) {
    throw new PricingUnavailableError(
      `no pricing document {_id: "${PRICING_DOC_ID}"} in ${PRICING_DB}.${PRICING_COLLECTION}; publish from the admin console`,
    );
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { _id, contentHash, ...schema } = doc;
  return assertValid(schema, "the Atlas pricing document");
}

/** Valid pricing from Atlas, or from the seed file when no URI is set. Throws otherwise. */
export async function readPricing(deps: PricingSourceDeps): Promise<PricingSchema> {
  if (!deps.uri) return assertValid(await deps.readSeed(), "src/data/pricing.json");
  try {
    const collection = await deps.collection(deps.uri);
    return pricingFromDocument(await collection.findOne({ _id: PRICING_DOC_ID }));
  } catch (error) {
    if (error instanceof PricingUnavailableError) throw error;
    throw new PricingUnavailableError(`MongoDB read failed: ${redactUri((error as Error).message, deps.uri)}`);
  }
}

/** Never throws: null (the "pricing is being updated" state) plus one log line. */
export async function readPricingOrNull(
  read: () => Promise<PricingSchema>,
  log: (message: string) => void = (message) => console.error(message),
): Promise<PricingSchema | null> {
  try {
    return await read();
  } catch (error) {
    log(`[pricing-data] pricing unavailable, pricing hidden: ${(error as Error).message}`);
    return null;
  }
}
