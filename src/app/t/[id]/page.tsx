import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Copy, Download, Flag } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { SITE_URL, siteConfig } from "@/config/site.config";
import { HeartButton } from "@/components/templates/HeartButton";
import { PhoneMock } from "@/components/templates/PhoneMock";
import { NamedIcon, TemplateIcon } from "@/components/templates/TemplateIcon";
import { CopyLinkButton, ReportButton, UseLink, ViewerProvider } from "@/components/templates/TemplatesViewer";
import { loadTemplate } from "@/lib/templates-data.server";
import { serializeForScript } from "@/lib/safe-json";
import {
  creditText,
  displaySteps,
  isPublicId,
  kindLabel,
  kindPlural,
  previewText,
  slotMeta,
  stepMeta,
  withSentence,
} from "@/lib/templates-store";
import "@/components/templates/templates.css";

type Params = { params: Promise<{ id: string }> };

/** No pages at build time: each is built on its first visit and kept until revalidated (ISR). */
export const revalidate = 300;
export async function generateStaticParams() {
  return [];
}

const find = async (raw: string) => (isPublicId(raw) ? loadTemplate(raw) : null);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const t = await find(id);
  if (!t) return { title: "Template not found | Liffio", robots: { index: false, follow: false } };
  const title = `${t.name}: Instagram ${t.kind === "chatbot" ? "chatbot" : "Auto DM"} template | Liffio`;
  const description = withSentence(t.description, "Copy it into your Liffio account in one tap, then change anything you like.");
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/t/${t.id}` },
    openGraph: { title, description, url: `${SITE_URL}/t/${t.id}`, siteName: siteConfig.brand.name, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function TemplatePage({ params }: Params) {
  const { id } = await params;
  const t = await find(id);
  if (!t) notFound();

  const gate = { id: t.id, name: t.name, icon: t.icon, colour: t.colour };
  const steps = displaySteps(t);
  const link = `liffio.com/t/${t.id}`;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Templates", item: `${SITE_URL}/templates` },
        { "@type": "ListItem", position: 2, name: t.name, item: `${SITE_URL}/t/${t.id}` },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      name: t.name,
      description: t.description,
      url: `${SITE_URL}/t/${t.id}`,
      keywords: t.tags.join(", "),
      dateModified: t.updatedAt || undefined,
      author:
        t.credit.type === "creator"
          ? { "@type": "Person", name: `@${t.credit.username}`, url: `${SITE_URL}/@${t.credit.username}` }
          : { "@type": "Organization", name: "Liffio" },
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeForScript(jsonLd) }} />
      <Navbar />
      <main id="main-content" className="lt lg flex-1">
        <ViewerProvider ids={[t.id]}>
          <div className="wbody">
            <div className="wdet">
              <div>
                <nav className="crumb" aria-label="Breadcrumb">
                  <Link href="/templates">Templates</Link>
                  <ChevronRight className="lucide" aria-hidden="true" />
                  <Link href={`/templates?kind=${t.kind}`}>{kindPlural(t.kind)}</Link>
                </nav>
                <h1 className="wh1">
                  <TemplateIcon icon={t.icon} style={{ background: t.colour }} />
                  <span>{t.name}</span>
                </h1>
                <div className="by">
                  <span className="av" style={t.source === "liffio" ? undefined : { background: "#AD36A7" }} aria-hidden="true">
                    {t.credit.type === "liffio" ? "L" : t.credit.type === "creator" ? t.credit.username.slice(0, 2).toUpperCase() : "?"}
                  </span>
                  <span>
                    by{" "}
                    {t.credit.type === "creator" ? (
                      <Link href={`/@${t.credit.username}`}>@{t.credit.username}</Link>
                    ) : (
                      <b>{creditText(t.credit)}</b>
                    )}
                  </span>
                  <span>·</span>
                  <span>{t.uses} uses</span>
                  <span>·</span>
                  <span>{kindLabel(t.kind)}</span>
                </div>
                <p className="lead">{withSentence(t.description, "Copy it into your Liffio account in one tap, then change anything you like.")}</p>
                {t.tags.length > 0 && (
                  <div className="tg2">
                    {t.tags.map((g) => (
                      <span key={g}>#{g}</span>
                    ))}
                  </div>
                )}
                {steps.length > 0 && (
                  <>
                    <h3 className="h3s">How it works</h3>
                    <div className="flowl">
                      {steps.map((s, i) => {
                        const meta = stepMeta(s.type);
                        const body = previewText(s.text, t);
                        return (
                          <div key={i} className="fl">
                            <div className="ln">
                              <i style={{ background: meta.colour }}>
                                <NamedIcon name={meta.icon} />
                              </i>
                              {i < steps.length - 1 && <span />}
                            </div>
                            <div className="bx">
                              <b>{s.title || meta.label}</b>
                              {body && <p>{body}</p>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
                {t.slots.length > 0 && (
                  <>
                    <h3 className="h3s" style={{ marginTop: 10, marginBottom: 10 }}>
                      You add your own
                    </h3>
                    {t.slots.map((s) => {
                      const meta = slotMeta(s.type);
                      return (
                        <div key={s.id} className="slot">
                          <NamedIcon name={meta.icon} />
                          <b>{s.label}</b>
                          <span>{meta.hint}</span>
                        </div>
                      );
                    })}
                  </>
                )}
                {t.source === "community" && (
                  <p className="rep">
                    <Flag className="lucide" aria-hidden="true" />
                    <ReportButton target={{ publicId: t.id }} className="">
                      Report this template
                    </ReportButton>
                  </p>
                )}
              </div>
              <aside className="wside">
                <PhoneMock t={t} />
                <div className="usebox">
                  <div className="row">
                    <UseLink template={gate} className="btn p">
                      <Download className="lucide" aria-hidden="true" />
                      Use this template
                    </UseLink>
                    <HeartButton template={gate} hearts={t.hearts} className="st" />
                  </div>
                  <p className="note">Free to use. Lands as a draft in your account.</p>
                  <div className="linkbox">
                    <input className="in" value={link} readOnly aria-label="Template link" />
                    <CopyLinkButton url={`https://${link}`} className="ib" label="Copy link">
                      <Copy className="lucide" aria-hidden="true" />
                    </CopyLinkButton>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </ViewerProvider>
      </main>
      <Footer />
    </>
  );
}
