import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import {
  PRICING_CACHE_TAG,
  PRICING_DOC_ID,
  PRICING_REVALIDATE_SECONDS,
  PricingUnavailableError,
  pricingFromDocument,
  readPricing,
  readPricingOrNull,
  redactUri,
  type PricingCollectionLike,
} from "@/lib/pricing-store";
import { getPricingPlans } from "@/lib/pricing-data";

/*
  Where the site's pricing comes from (v1.1): the Atlas document in production,
  src/data/pricing.json when MONGODB_MARKETING_URI is unset. The driver is a fake
  collection; the seed is the real committed file.
*/

const SEED = JSON.parse(readFileSync(new URL("../src/data/pricing.json", import.meta.url), "utf8"));
const URI = "mongodb+srv://site-reader:Pw_never_logged@cluster0.example.mongodb.net/";

/** What the backend's publisher writes: the schema plus `_id` and `contentHash`. */
const atlasDocument = (overrides: Record<string, unknown> = {}) => ({
  ...structuredClone(SEED),
  _id: PRICING_DOC_ID,
  contentHash: "f".repeat(64),
  ...overrides,
});

function fakeAtlas(doc: Record<string, unknown> | null | Error) {
  const calls = { uris: [] as string[], filters: [] as unknown[], seedReads: 0 };
  return {
    calls,
    deps: (uri: string | undefined) => ({
      uri,
      collection: async (u: string): Promise<PricingCollectionLike> => {
        calls.uris.push(u);
        return {
          findOne: async (filter) => {
            calls.filters.push(filter);
            if (doc instanceof Error) throw doc;
            return doc;
          },
        };
      },
      readSeed: async () => {
        calls.seedReads += 1;
        return structuredClone(SEED);
      },
    }),
  };
}

test("reads the one document {_id: 'current'} from Atlas, with _id and contentHash stripped", async () => {
  const atlas = fakeAtlas(atlasDocument());
  const pricing = await readPricing(atlas.deps(URI));
  assert.deepEqual(atlas.calls.uris, [URI]);
  assert.deepEqual(atlas.calls.filters, [{ _id: "current" }]);
  assert.equal(atlas.calls.seedReads, 0, "production must not read the seed");
  assert.equal("_id" in pricing, false);
  assert.equal("contentHash" in pricing, false);
  assert.deepEqual(pricing, SEED);
});

test("Atlas prices are what the getters render, per region", async () => {
  const doc = atlasDocument();
  (doc.regions as { global: { plans: Array<{ id: string; monthly: string }> } }).global.plans.find(
    (p) => p.id === "growth",
  )!.monthly = "$39";
  const pricing = await readPricing(fakeAtlas(doc).deps(URI));
  assert.equal(getPricingPlans(pricing, "global").find((p) => p.id === "growth")?.monthly, "$39");
  assert.equal(getPricingPlans(pricing, "india").find((p) => p.id === "growth")?.monthly, "₹1,499");
});

test("a disabled package (dropped from the document) disappears from the cards", async () => {
  const doc = atlasDocument();
  const regions = doc.regions as Record<string, { plans: Array<{ id: string }> }>;
  for (const key of ["global", "india"]) regions[key].plans = regions[key].plans.filter((p) => p.id !== "business");
  const pricing = await readPricing(fakeAtlas(doc).deps(URI));
  assert.deepEqual(
    getPricingPlans(pricing, "global").map((p) => p.id),
    ["free", "starter", "growth", "agency"],
  );
});

test("no document yet: throws (so a warm cache keeps its entry), and readPricingOrNull gives null", async () => {
  const atlas = fakeAtlas(null);
  await assert.rejects(readPricing(atlas.deps(URI)), PricingUnavailableError);
  const logged: string[] = [];
  assert.equal(await readPricingOrNull(() => readPricing(atlas.deps(URI)), (m) => logged.push(m)), null);
  assert.match(logged[0], /no pricing document/);
});

test("an invalid document is rejected by the same schema checks as the seed", async () => {
  await assert.rejects(readPricing(fakeAtlas(atlasDocument({ schemaVersion: 999 })).deps(URI)), /schemaVersion/);
  await assert.rejects(
    readPricing(fakeAtlas(atlasDocument({ regions: { global: { plans: [] }, india: SEED.regions.india } })).deps(URI)),
    /regions\.global\.plans/,
  );
  // A CTA off liffio.com is refused, whatever the publisher sent.
  const doc = atlasDocument();
  (doc.regions as { global: { plans: Array<{ cta: { url: string } }> } }).global.plans[1].cta.url = "https://evil.example/x";
  await assert.rejects(readPricing(fakeAtlas(doc).deps(URI)), /cta\.url/);
});

test("Atlas unreachable: throws a redacted error, never the URI or its password", async () => {
  const atlas = fakeAtlas(new Error(`Server selection timed out connecting to ${URI}`));
  const error = await readPricing(atlas.deps(URI)).catch((e: Error) => e);
  assert.ok(error instanceof PricingUnavailableError);
  assert.match(error.message, /MongoDB read failed: Server selection timed out/);
  assert.equal(error.message.includes("Pw_never_logged"), false);
  assert.equal(error.message.includes(URI), false);

  const logged: string[] = [];
  assert.equal(await readPricingOrNull(() => readPricing(atlas.deps(URI)), (m) => logged.push(m)), null);
  assert.equal(logged.join("\n").includes("Pw_never_logged"), false);
});

test("dev fallback: no MONGODB_MARKETING_URI reads src/data/pricing.json, never Atlas", async () => {
  for (const uri of [undefined, ""]) {
    const atlas = fakeAtlas(new Error("must not be called"));
    const pricing = await readPricing(atlas.deps(uri || undefined));
    assert.equal(atlas.calls.uris.length, 0);
    assert.equal(atlas.calls.seedReads, 1);
    assert.deepEqual(pricing, SEED);
    assert.equal(getPricingPlans(pricing, "global").length, 5);
  }
});

test("dev fallback still validates: an invalid seed is refused", async () => {
  await assert.rejects(
    readPricing({ uri: undefined, collection: async () => assert.fail("no Atlas"), readSeed: async () => ({ schemaVersion: 1 }) }),
    /src\/data\/pricing\.json is invalid/,
  );
});

test("pricingFromDocument keeps every schema field", () => {
  assert.deepEqual(Object.keys(pricingFromDocument(atlasDocument())).sort(), Object.keys(SEED).sort());
});

test("redactUri strips the URI and any user:password@", () => {
  assert.equal(redactUri(`a ${URI} b`, URI), "a <MONGODB_MARKETING_URI> b");
  assert.equal(redactUri("mongodb://u:p@h:27017 down", undefined), "mongodb://<credentials>@h:27017 down");
});

test("cache contract: 5-minute safety net, one shared tag", () => {
  assert.equal(PRICING_REVALIDATE_SECONDS, 300);
  assert.equal(PRICING_CACHE_TAG, "marketing-pricing");
  const route = readFileSync(new URL("../src/app/api/revalidate/route.ts", import.meta.url), "utf8");
  assert.match(route, /revalidateTag\(PRICING_CACHE_TAG, \{ expire: 0 \}\)/);
  const server = readFileSync(new URL("../src/lib/pricing-data.server.ts", import.meta.url), "utf8");
  assert.match(server, /tags: \[PRICING_CACHE_TAG\]/);
  assert.match(server, /revalidate: PRICING_REVALIDATE_SECONDS/);
});

// ── The connection string can never reach a browser bundle ──────────────────

const SRC = path.resolve(process.cwd(), "src");
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

test("the driver and the URI live only in server-only modules", () => {
  const readers = ["lib/pricing-data.server.ts", "lib/help-data.server.ts", "lib/templates-data.server.ts"];
  const driver = "lib/marketing-mongo.server.ts";
  for (const rel of [...readers, driver]) {
    const server = readFileSync(path.join(SRC, rel), "utf8");
    assert.match(server, /^import "server-only";/m, `${rel} must be server-only`);
  }

  for (const file of sourceFiles(SRC)) {
    const code = readFileSync(file, "utf8");
    const rel = path.relative(SRC, file).replace(/\\/g, "/");
    const isClient = /^\s*["']use client["']/.test(code);
    if (isClient) {
      assert.equal(/from ["']mongodb["']/.test(code), false, `${rel}: client component imports mongodb`);
      assert.equal(/(pricing-data|help-data|templates-data|marketing-mongo)\.server/.test(code), false, `${rel}: client component imports the server loader`);
    }
    if (/from ["']mongodb["']/.test(code)) {
      assert.equal(rel, driver, `${rel} imports mongodb; only ${driver} may`);
    }
    if (/MONGODB_MARKETING_URI/.test(code) && /process\.env/.test(code)) {
      assert.ok(readers.includes(rel), `${rel} reads the Atlas URI`);
    }
    assert.equal(/NEXT_PUBLIC_MONGODB/.test(code), false, `${rel}: a NEXT_PUBLIC_ Atlas variable would ship to browsers`);
  }
});

test("no production code path statically imports pricing.json", () => {
  for (const file of sourceFiles(SRC)) {
    const code = readFileSync(file, "utf8");
    assert.equal(
      /^\s*import\s+\w+\s+from\s+["']@\/data\/pricing\.json["']/m.test(code),
      false,
      `${path.relative(SRC, file)} statically imports pricing.json`,
    );
  }
});
