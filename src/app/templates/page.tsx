import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { buildPageMetadata } from "@/config/seo.config";
import { SITE_URL } from "@/config/site.config";
import { TemplatesGallery } from "@/components/templates/TemplatesGallery";
import { ViewerProvider } from "@/components/templates/TemplatesViewer";
import { loadGalleryTemplates } from "@/lib/templates-data.server";
import { serializeForScript } from "@/lib/safe-json";
import "@/components/templates/templates.css";

export const metadata = buildPageMetadata({
  title: "Instagram DM Templates: Free Chatbots and Auto DMs | Liffio",
  description:
    "Ready-made Instagram chatbots and Auto DMs, made by Liffio and by creators. Pick one, copy it into your account in one tap, make it yours.",
  pathname: "/templates",
});

/** Built on the first visit, refreshed by the publisher's revalidate call; 300s is the safety net. */
export const revalidate = 300;

export default async function TemplatesPage() {
  const templates = await loadGalleryTemplates();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Instagram DM templates",
    url: `${SITE_URL}/templates`,
    hasPart: templates.slice(0, 50).map((t) => ({ "@type": "CreativeWork", name: t.name, url: `${SITE_URL}/t/${t.id}` })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeForScript(jsonLd) }} />
      <Navbar />
      <main id="main-content" className="lt lg flex-1">
        <ViewerProvider ids={templates.slice(0, 60).map((t) => t.id)}>
          <TemplatesGallery templates={templates} />
        </ViewerProvider>
      </main>
      <Footer />
    </>
  );
}
