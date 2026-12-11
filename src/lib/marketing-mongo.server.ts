import "server-only";

import { MongoClient, type Db } from "mongodb";
import { PRICING_DB } from "@/lib/pricing-store";

type ClientEntry = { uri: string; connecting: Promise<MongoClient> };

/**
 * One client per server instance. Kept on globalThis so dev-mode module
 * reloads do not open a new pool on every edit. A failed connect is dropped so
 * the next read dials again.
 */
const globalForMongo = globalThis as typeof globalThis & { __liffioMarketingMongo?: ClientEntry };

/** The site's one Atlas database, over a shared client. */
export async function marketingDb(uri: string): Promise<Db> {
  let entry = globalForMongo.__liffioMarketingMongo;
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
      if (globalForMongo.__liffioMarketingMongo === created) globalForMongo.__liffioMarketingMongo = undefined;
    });
    globalForMongo.__liffioMarketingMongo = created;
    entry = created;
  }
  const client = await entry.connecting;
  return client.db(PRICING_DB);
}
