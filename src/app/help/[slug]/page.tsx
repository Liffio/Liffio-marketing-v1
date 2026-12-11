import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Camera, ChevronRight, CirclePlay, Clock3, MousePointerClick, RefreshCw } from "lucide-react";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import ArticleFeedback from "@/components/help/ArticleFeedback";
import AskGuides from "@/components/help/AskGuides";
import { buildPageMetadata } from "@/config/seo.config";
import { SITE_URL } from "@/config/site.config";
import shots from "@/data/help-shots.json" with { type: "json" };
import { byTopic, readMinutes, showInAppUrl, type HelpArticle, type Topic } from "@/lib/help-articles";
import { loadHelpArticles } from "@/lib/help-data.server";
import { APP_ORIGIN } from "@/lib/origins";
import { BreadcrumbJsonLd } from "@/lib/seo/json-ld";

/** Publishing a guide refreshes these at once; 300s is the backstop. */
export const revalidate = 300;

type Params = { params: Promise<{ slug: string }> };
type Shot = { width: number; height: number };
const SHOTS = shots as Record<string, Shot>;

const find = async (slug: string) => (await loadHelpArticles()).find((a) => a.slug === slug);

export async function generateStaticParams() {
  return (await loadHelpArticles()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const article = await find((await params).slug);
  if (!article) return {};
  return buildPageMetadata({
    title: `${article.title} - Liffio Help`,
    description: article.steps
      .map((s) => s.text)
      .join(" ")
      .slice(0, 155),
    pathname: `/help/${article.slug}`,
  });
}

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default async function HelpArticlePage({ params }: Params) {
  const { slug } = await params;
  const articles = await loadHelpArticles();
  const article = articles.find((a) => a.slug === slug);
  if (!article) notFound();
  const topics = byTopic(articles);
  const pictures = article.steps.some((s) => s.anchor && SHOTS[s.anchor]);

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", item: SITE_URL },
          { name: "Help", item: `${SITE_URL}/help` },
          { name: article.title, item: `${SITE_URL}/help/${article.slug}` },
        ]}
      />
      <Navbar />
      <main id="main-content" className="flex-1 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_200px]">
          <TopicNav topics={topics} current={article} />

          <article className="mx-auto w-full max-w-2xl">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-gray-500">
              <Link href="/help" className="hover:text-[#b20d8f]">
                Help
              </Link>
              <ChevronRight className="h-4 w-4" aria-hidden />
              {article.topic}
            </nav>
            <h1
              className="mt-3 text-3xl font-extrabold text-gray-900 sm:text-4xl"
              style={{ fontFamily: "var(--font-outfit, sans-serif)" }}
            >
              {article.title}
            </h1>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-gray-500">
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="h-4 w-4" aria-hidden /> {readMinutes(article)} min read
              </span>
              <span className="inline-flex items-center gap-1.5">
                <RefreshCw className="h-4 w-4" aria-hidden /> Updated {DATE.format(new Date(article.updatedAt))}
              </span>
              {pictures && (
                <span className="inline-flex items-center gap-1.5">
                  <Camera className="h-4 w-4" aria-hidden /> Screenshots from the current app
                </span>
              )}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={showInAppUrl(APP_ORIGIN, article.guideKey)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#e31048] px-5 text-sm font-semibold text-white hover:bg-[#f5184c]"
              >
                <MousePointerClick className="h-4 w-4" aria-hidden /> Show me in the app
              </a>
              {article.videoUrl && (
                <a
                  href={article.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 px-5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <CirclePlay className="h-4 w-4" aria-hidden /> Watch the video
                </a>
              )}
            </div>

            <ol className="mt-10 space-y-10">
              {article.steps.map((step, i) => {
                const shot = step.anchor ? SHOTS[step.anchor] : undefined;
                return (
                  <li key={i} id={`step-${i + 1}`} className="scroll-mt-24">
                    <h2 className="flex items-center gap-3 text-xl font-bold text-gray-900">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#fff0f3] text-sm text-[#e31048]">
                        {i + 1}
                      </span>
                      {step.title}
                    </h2>
                    <p className="mt-2 leading-relaxed text-gray-700">{step.text}</p>
                    {shot && (
                      <div className="mt-4 overflow-hidden rounded-2xl border border-gray-200 bg-[#fbf9f5] p-4">
                        <Image
                          src={`/help/shots/${step.anchor}.png`}
                          alt={`${step.title} in Liffio`}
                          width={shot.width}
                          height={shot.height}
                          className="mx-auto h-auto max-h-[420px] w-auto max-w-full rounded-lg"
                        />
                      </div>
                    )}
                    <a
                      href={showInAppUrl(APP_ORIGIN, article.guideKey, i + 1)}
                      className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#b20d8f] hover:underline"
                    >
                      <MousePointerClick className="h-4 w-4" aria-hidden /> Show me in the app
                    </a>
                  </li>
                );
              })}
            </ol>

            <ArticleFeedback guideKey={article.guideKey} />
            <AskGuides />
            <p className="mt-6 text-sm text-gray-600">
              Want a person?{" "}
              <Link href="/help#contact" className="font-semibold text-[#b20d8f] hover:underline">
                Send us a message
              </Link>{" "}
              and we&apos;ll reply within 24 hours.
            </p>
          </article>

          <aside className="sticky top-24 hidden self-start xl:block">
            <p className="text-sm font-semibold text-gray-900">On this page</p>
            <ol className="mt-3 space-y-2 border-l border-gray-200 pl-4 text-sm">
              {article.steps.map((step, i) => (
                <li key={i}>
                  <a href={`#step-${i + 1}`} className="text-gray-600 hover:text-[#b20d8f]">
                    {step.title}
                  </a>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}

/** Every article by module. On phones it folds away so the article comes first. */
function TopicNav({ topics, current }: { topics: Topic[]; current: HelpArticle }) {
  const list = (
    <div className="space-y-6">
      {topics.map((topic) => (
        <div key={topic.name}>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">{topic.name}</p>
          <ul>
            {topic.articles.map((a) => (
              <li key={a.slug}>
                <Link
                  href={`/help/${a.slug}`}
                  aria-current={a.slug === current.slug ? "page" : undefined}
                  className="block rounded-lg px-2.5 py-1.5 text-sm text-gray-600 hover:bg-gray-50 aria-[current]:bg-[#fff0f3] aria-[current]:font-semibold aria-[current]:text-[#e31048]"
                >
                  {a.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
  return (
    <nav aria-label="Help topics">
      <details className="rounded-2xl border border-gray-200 px-4 py-3 lg:hidden">
        <summary className="cursor-pointer text-sm font-semibold text-gray-900">All help topics</summary>
        <div className="mt-4">{list}</div>
      </details>
      <div className="sticky top-24 hidden lg:block">{list}</div>
    </nav>
  );
}
