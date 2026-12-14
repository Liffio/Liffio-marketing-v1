import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Navbar from "@/components/Navbar";
import { SITE_URL, siteConfig } from "@/config/site.config";
import { ProfileView } from "@/components/templates/ProfileView";
import { loadProfile, loadProfileRedirect, loadTemplatesByIds } from "@/lib/templates-data.server";
import { serializeForScript } from "@/lib/safe-json";
import { normaliseUsername, type PublicProfile } from "@/lib/templates-store";
import "@/components/templates/templates.css";

/**
 * liffio.com/@username. Next treats a folder starting with "@" as a parallel route slot, so the page
 * lives at /u/[username] and next.config.ts rewrites /@:username here; the canonical address stays
 * liffio.com/@username.
 */
type Params = { params: Promise<{ username: string }> };

export const revalidate = 300;
export async function generateStaticParams() {
  return [];
}

const description = (p: PublicProfile) =>
  p.bio || `${p.stats?.templates ?? p.templates.length} Instagram DM templates by ${p.displayName} on Liffio. Copy any of them into your account in one tap.`;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const name = normaliseUsername((await params).username);
  const p = name ? await loadProfile(name) : null;
  if (!p) return { title: "Profile not available | Liffio", robots: { index: false, follow: false } };
  const title = `${p.displayName} (@${p.username}) · DM templates on Liffio`;
  return {
    title: { absolute: title },
    description: description(p),
    alternates: { canonical: `/@${p.username}` },
    openGraph: { title, description: description(p), url: `${SITE_URL}/@${p.username}`, siteName: siteConfig.brand.name, type: "profile" },
    twitter: { card: "summary_large_image", title, description: description(p) },
  };
}

export default async function ProfilePage({ params }: Params) {
  const raw = (await params).username;
  const name = normaliseUsername(raw);
  if (!name) notFound();
  if (raw !== name) redirect(`/@${name}`);

  const profile = await loadProfile(name);
  if (!profile) {
    // A renamed profile's old name points at the new one for 14 days (expired documents are ignored).
    // Temporary on purpose: the old name is free for someone else once the hold ends.
    const to = await loadProfileRedirect(name);
    if (to) redirect(`/@${to}`);
    notFound();
  }

  const all = await loadTemplatesByIds([...profile.templates, ...profile.hearted].join(","));
  const byId = new Map(all.map((t) => [t.id, t]));
  const own = profile.templates.flatMap((id) => byId.get(id) ?? []);
  const hearted = profile.hearted.flatMap((id) => byId.get(id) ?? []);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: `${SITE_URL}/@${profile.username}`,
    mainEntity: {
      "@type": "Person",
      name: profile.displayName,
      alternateName: `@${profile.username}`,
      description: profile.bio || undefined,
      image: profile.photo ?? undefined,
      sameAs: profile.instagram ? [`https://instagram.com/${profile.instagram}`] : undefined,
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeForScript(jsonLd) }} />
      <Navbar />
      <main id="main-content" className="flex-1">
        <ProfileView profile={profile} templates={own} hearted={hearted} now={new Date().toISOString()} />
      </main>
    </>
  );
}
