import { revalidatePath, revalidateTag } from "next/cache";
import { handleRevalidate } from "@/lib/revalidate-handler";
import { PRICING_CACHE_TAG } from "@/lib/pricing-store";

/**
 * On-demand revalidation for the published pricing. See
 * src/lib/revalidate-handler.ts for the contract and the checks.
 *
 * `{ expire: 0 }` is Next 16's form for an external webhook that needs the data
 * gone NOW (the one-argument revalidateTag is deprecated, and "max" would serve
 * the old prices once more before refetching).
 */
export async function POST(request: Request) {
  return handleRevalidate(request, {
    secret: process.env.REVALIDATION_SECRET,
    expirePricing: () => revalidateTag(PRICING_CACHE_TAG, { expire: 0 }),
    revalidatePath: (path) => revalidatePath(path),
  });
}
