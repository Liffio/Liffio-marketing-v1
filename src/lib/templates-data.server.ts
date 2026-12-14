import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { marketingDb } from "@/lib/marketing-mongo.server";
import { redactUri } from "@/lib/pricing-store";
import {
  profileTag,
  readGallery,
  readProfile,
  readProfileRedirect,
  readTemplate,
  readTemplatesByIds,
  redirectFromDocument,
  templateTag,
  TEMPLATES_CACHE_TAG,
  TEMPLATES_REVALIDATE_SECONDS,
  type PublicProfile,
  type PublicTemplate,
  type TemplatesDb,
} from "@/lib/templates-store";

/**
 * Atlas reads for /templates, /t/{id} and /@{username}, through Next's data cache with tags the
 * revalidate route expires (src/lib/templates-store.ts `templateRevalidation`). The pages never call
 * the backend to render.
 *
 * Never throws: no `MONGODB_MARKETING_URI` (localhost) or an Atlas error gives an empty gallery and
 * a not-found page, never a crash. A throw inside a cached read is not stored, so the last good
 * answer keeps serving until Atlas answers again.
 */

const REVALIDATE = TEMPLATES_REVALIDATE_SECONDS;

async function db(): Promise<TemplatesDb | null> {
  const uri = process.env.MONGODB_MARKETING_URI;
  if (!uri) return null;
  return (await marketingDb(uri)) as unknown as TemplatesDb;
}

async function safely<T>(what: string, fallback: T, read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    const message = redactUri((error as Error).message, process.env.MONGODB_MARKETING_URI);
    console.error(`[templates] ${what} failed: ${message}`);
    return fallback;
  }
}

const cachedGallery = unstable_cache(
  async (): Promise<PublicTemplate[]> => {
    const d = await db();
    return d ? readGallery(d) : [];
  },
  ["marketing-templates-gallery", "v1"],
  { tags: [TEMPLATES_CACHE_TAG], revalidate: REVALIDATE },
);

export const loadGalleryTemplates = cache(() => safely("gallery", [] as PublicTemplate[], cachedGallery));

export const loadTemplate = cache((publicId: string) =>
  safely("template", null as PublicTemplate | null, () =>
    unstable_cache(
      async () => {
        const d = await db();
        return d ? readTemplate(d, publicId) : null;
      },
      ["marketing-template", "v1", publicId],
      { tags: [TEMPLATES_CACHE_TAG, templateTag(publicId)], revalidate: REVALIDATE },
    )(),
  ),
);

/** For a profile page: its own templates and the ones it hearted, in one read. */
export const loadTemplatesByIds = cache((key: string) => {
  const wanted = key ? key.split(",") : [];
  return safely("profile templates", [] as PublicTemplate[], () =>
    unstable_cache(
      async () => {
        const d = await db();
        return d ? readTemplatesByIds(d, wanted) : [];
      },
      ["marketing-templates-by-ids", "v1", key],
      { tags: [TEMPLATES_CACHE_TAG], revalidate: REVALIDATE },
    )(),
  );
});

export const loadProfile = cache((username: string) =>
  safely("profile", null as PublicProfile | null, () =>
    unstable_cache(
      async () => {
        const d = await db();
        return d ? readProfile(d, username) : null;
      },
      ["marketing-profile", "v1", username],
      { tags: [profileTag(username)], revalidate: REVALIDATE },
    )(),
  ),
);

/** Where an old username points, or null; the expiry is checked against now, outside the cache. */
export const loadProfileRedirect = cache(async (username: string): Promise<string | null> => {
  const doc = await safely("profile redirect", null as unknown, () =>
    unstable_cache(
      async () => {
        const d = await db();
        return d ? readProfileRedirect(d, username) : null;
      },
      ["marketing-profile-redirect", "v1", username],
      { tags: [profileTag(username)], revalidate: REVALIDATE },
    )(),
  );
  return redirectFromDocument(doc, new Date());
});
