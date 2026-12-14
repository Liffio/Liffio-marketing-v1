import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site.config";
import { buildSitemap } from "@/config/sitemap.config";
import { loadHelpArticles } from "@/lib/help-data.server";
import { loadGalleryTemplates } from "@/lib/templates-data.server";

/**
 * Help articles carry their own publish dates, so they are added here rather than by hand. So do
 * public templates (one-go build 12.9); profiles have no list document to read, so they are found
 * through the template pages' credit links.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, templates] = await Promise.all([loadHelpArticles(), loadGalleryTemplates()]);
  const creators = [...new Set(templates.flatMap((t) => (t.credit.type === "creator" ? [t.credit.username] : [])))];
  return [
    ...buildSitemap(),
    ...articles.map((a) => ({
      url: `${SITE_URL}/help/${a.slug}`,
      lastModified: a.updatedAt.slice(0, 10),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    { url: `${SITE_URL}/templates`, changeFrequency: "daily" as const, priority: 0.7 },
    ...templates.map((t) => ({
      url: `${SITE_URL}/t/${t.id}`,
      ...(t.updatedAt ? { lastModified: t.updatedAt.slice(0, 10) } : {}),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...creators.map((u) => ({ url: `${SITE_URL}/@${u}`, changeFrequency: "weekly" as const, priority: 0.5 })),
  ];
}
