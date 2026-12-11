import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site.config";
import { buildSitemap } from "@/config/sitemap.config";
import { loadHelpArticles } from "@/lib/help-data.server";

/** Help articles carry their own publish dates, so they are added here rather than by hand. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const articles = await loadHelpArticles();
  return [
    ...buildSitemap(),
    ...articles.map((a) => ({
      url: `${SITE_URL}/help/${a.slug}`,
      lastModified: a.updatedAt.slice(0, 10),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];
}
