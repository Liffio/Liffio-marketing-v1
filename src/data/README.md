# src/data/pricing.json

**Generated file. Do not edit it by hand.**

`pricing.json` is every price, plan card, limit, comparison-matrix row, perk and
price-bearing FAQ answer the marketing site shows. The site imports it at build
time (`src/lib/pricing-data.ts`), so pricing pages make no API call and have no
runtime dependency on the backend.

## Where it comes from

The backend (reactova-api, `MarketingPricingPublisherService`) builds it from the
`packages` / `package_limits` tables and commits it here through the GitHub
Contents API whenever an admin saves a package change. That commit triggers the
Vercel deploy. Commit message: `chore(pricing): auto-publish pricing data`.

Every business rule is applied by the publisher **before** the file is written:
authored annual totals (never `monthly * 0.8`), per-month figures rounded up,
"Most Popular" on Growth only, the India Starter intro price, unsupported claims
stripped, unreleased feature flags gated, provisional tiers with a disabled CTA,
CTA links limited to liffio.com / app.liffio.com. This repo renders the file
as-is and does no pricing logic of its own.

The shape is `src/types/pricing-schema.ts`. The backend keeps a copy of the same
types; change both together and bump `schemaVersion` on a breaking change.

## If it is wrong

- **A price or bullet is wrong:** fix the package in the admin panel (Packages).
  Saving re-publishes. A hand edit here is overwritten by the next publish and
  fails `npm run check:prices` in the meantime.
- **A publish failed:** the admin Packages page shows the publish status with a
  Retry button, which regenerates the file from the current database.
- **The file is missing or invalid:** pricing sections hide themselves and
  /pricing says "Pricing information is being updated". There is no hardcoded
  fallback, on purpose: a second copy of the prices is what drifted before.

## Checks

- `npm run check:pricing-json`: offline schema check (also runs in CI).
- `npm test`: `test/pricing.test.ts` asserts the file's content rules (Growth
  emphasis, authored annuals, intro offer shape, matrix completeness, no
  unsupported claims).
- `npm run check:prices`: compares the file with the live billing catalogue
  (`/api/v1/billing/packages`). Runs on PRs and daily in `price-drift.yml`.

## Regenerating seed data for local development

The first version of this file was seeded from the site's old static sheets
(`generatedBy: "seed"`); that one-off script was removed with the sheets. To get
data that reflects your local database, run the backend publisher in preview
mode (`GET /api/v1/admin/marketing-publish/preview`, admin auth) or its CLI
script, and save the output over this file. Do not commit a hand-made file.
