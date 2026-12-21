# src/data/pricing.json

**Local development fallback. Not what production serves.**

Every price, plan card, limit, comparison-matrix row, perk and price-bearing FAQ
answer the marketing site shows comes from one pricing document. In production
that document lives in **MongoDB Atlas**; this file is the same document shape,
used only when `MONGODB_MARKETING_URI` is not set (local development).

## Where pricing comes from

The backend (reactova-api, `MarketingPricingPublisherService`) builds the document
from the `packages` / `package_limits` tables whenever an admin saves a package
change, and:

1. upserts it into Atlas: database `liffio_marketing`, collection `pricing`,
   document `{ _id: "current" }` (plus a `contentHash` the site ignores);
2. calls `POST https://liffio.com/api/revalidate?secret=...`, which expires the
   site's pricing data-cache tag (`marketing-pricing`) so every page that shows a
   price re-reads it within seconds. No commit, no redeploy.

The site reads it in `src/lib/pricing-data.server.ts`, through Next's data cache
with a **300 second** revalidation window. That window is the safety net: if the
revalidation call is lost, pages pick the change up within 5 minutes anyway. If
Atlas is down when the cache goes stale, the last good pricing keeps being served.

Every business rule is applied by the publisher **before** the document is
written: authored annual totals (never `monthly * 0.8`), per-month figures rounded
up, "Most Popular" on Growth only, the India Starter intro price, unsupported
claims stripped, unreleased feature flags gated, provisional tiers with a disabled
CTA, CTA links limited to liffio.com / app.liffio.com. This repo renders the
document as-is and does no pricing logic of its own.

The shape is `src/types/pricing-schema.ts`. The backend keeps a copy of the same
types; change both together and bump `schemaVersion` on a breaking change. The
site validates every document (`findPricingProblems` in `src/lib/pricing-data.ts`)
before rendering it.

## Prices by country

The document may carry a `countries` block: countries with a price of their own, India
aside (`regions.india`). `getPricingPlans(data, region, countryCode)` puts those prices
on the global cards, so always pass the whole pricing context, never the region alone. A
document without the block shows everybody the global price, as before. This file has
none, so local development shows the global prices.

The visitor's country is only a hint. What is paid follows the country picked at signup.
`/pricing?country=CA` looks at another country's prices and stores nothing.

## If pricing is wrong

- **A price or bullet is wrong:** fix the package in the admin panel (Packages).
  Saving re-publishes. Never edit the Atlas document by hand; the next publish
  overwrites it.
- **A publish failed:** the admin Packages page shows the publish status with a
  Retry button, which rewrites the document from the current database and calls
  the revalidation route again.
- **No usable pricing** (no document yet, an invalid one, or Atlas unreachable
  with nothing cached): pricing sections hide themselves and /pricing says
  "Pricing information is being updated". There is no hardcoded fallback in
  production, on purpose: a second copy of the prices is what drifted before.

## This file

- Read only when `MONGODB_MARKETING_URI` is unset, through a dynamic import in
  `src/lib/pricing-data.server.ts`. A production server that falls back to it
  logs a warning once.
- Still the fixture for `npm test` (`test/pricing.test.ts` asserts its content
  rules) and `npm run check:pricing-json` (offline schema check, also in CI).
- `npm run check:prices` compares it with the live billing catalogue
  (`/api/v1/billing/packages`), so a stale seed is caught.

## Regenerating it

Copy the live document out of Atlas (`liffio_marketing.pricing`, `_id: "current"`)
and drop the `_id` and `contentHash` fields, or run the backend publisher in
preview mode (`GET /api/v1/admin/marketing-publish/preview`, admin auth; the
`pricing` field of the response) or its CLI (`npm run marketing-pricing --
generate --out <file>` in the backend), and save the result over this file. Do
not commit a hand-made file.
