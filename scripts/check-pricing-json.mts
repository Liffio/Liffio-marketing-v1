/**
 * Offline schema check for src/data/pricing.json.
 *
 * Runs the same structural checks the site's reader runs at build time
 * (src/lib/pricing-data.ts) and prints every problem, so a bad publish is
 * readable in CI rather than showing up as an empty pricing page. No network.
 *
 * Run: npm run check:pricing-json
 */
import { readFileSync } from "node:fs";
import { findPricingProblems } from "@/lib/pricing-data";

const raw: unknown = JSON.parse(readFileSync("src/data/pricing.json", "utf8"));
const problems = findPricingProblems(raw);

if (problems.length > 0) {
  console.error(`src/data/pricing.json: ${problems.length} problem${problems.length === 1 ? "" : "s"}`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exitCode = 1;
} else {
  const data = raw as { generatedAt: string; generatedBy: string; regions: Record<string, { plans: unknown[] }> };
  console.log(
    `src/data/pricing.json OK · ${data.regions.global.plans.length} global / ${data.regions.india.plans.length} india plans · ` +
      `generated ${data.generatedAt} by ${data.generatedBy}`,
  );
}
