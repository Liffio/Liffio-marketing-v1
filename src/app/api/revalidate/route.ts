import { revalidatePath, revalidateTag } from "next/cache";
import { handleRevalidate } from "@/lib/revalidate-handler";
import { HELP_CACHE_TAG } from "@/lib/help-articles";
import { PRICING_CACHE_TAG } from "@/lib/pricing-store";

/**
 * On-demand revalidation for the published pricing, help articles, templates and profiles. See
 * src/lib/revalidate-handler.ts for the contract and the checks.
 *
 * `{ expire: 0 }` is Next 16's form for an external webhook that needs the data
 * gone NOW (the one-argument revalidateTag is deprecated, and "max" would serve
 * the old prices once more before refetching).
 */
export async function POST(request: Request) {
  return handleRevalidate(request, {
    secret: process.env.REVALIDATION_SECRET,
    // Pricing and help articles share this call. Re-reading the one that did not change costs nothing.
    expirePricing: () => {
      revalidateTag(PRICING_CACHE_TAG, { expire: 0 });
      revalidateTag(HELP_CACHE_TAG, { expire: 0 });
    },
    revalidatePath: (path) => revalidatePath(path),
    // Templates and profiles: `templates`, `template:{id}` and `profile:{name}` (src/lib/templates-store.ts).
    expireTag: (tag) => revalidateTag(tag, { expire: 0 }),
  });
}
