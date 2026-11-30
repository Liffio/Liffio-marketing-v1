"use client";

import { siteConfig } from "@/config/site.config";
import HeroInteractiveDemo from "@/components/hero/HeroInteractiveDemo";
// Restore alongside the commented-out hero badge below:
// import { MetaVerifiedOnly } from "@/components/MetaVerifiedOnly";
import { metaCopy } from "@/config/meta-copy";



export default function HeroSection() {
  return (
    <section className="relative overflow-hidden">
      {/* Layered background */}
      <div className="pointer-events-none absolute inset-0 hero-mesh-bg" aria-hidden />
      <div
        className="pointer-events-none absolute -right-32 top-0 h-[500px] w-[500px] rounded-full opacity-70 blur-3xl hero-orb-a"
        style={{ background: "radial-gradient(circle, rgba(245, 24, 76,0.06) 0%, transparent 70%)" }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-24 h-[420px] w-[420px] rounded-full opacity-60 blur-3xl hero-orb-b"
        style={{ background: "radial-gradient(circle, rgba(20, 20, 30,0.04) 0%, transparent 70%)" }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.4]"
        style={{
          backgroundImage: `radial-gradient(rgba(20, 20, 30,0.05) 1px, transparent 1px)`,
          backgroundSize: "28px 28px",
        }}
        aria-hidden
      />

      <div className="relative mx-auto max-w-7xl px-4 pb-12 pt-10 sm:px-6 sm:pb-16 sm:pt-14 lg:px-8 lg:pb-20 lg:pt-24">
        <div className="grid grid-cols-1 items-center gap-8 sm:gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)] lg:gap-12 xl:gap-16">
          {/* Copy */}
          <div className="max-w-xl">
            {/*
              COMMENTED OUT, not deleted - restore by uncommenting this block AND
              the MetaVerifiedOnly import at the top of the file.

              This badge and the one heading <OfficialApiSection> were the same
              string, the same blue and the same prompt, 851px apart on one page.
              The section badge was kept because it heads a block that evidences
              the claim (two cards plus the stats rail); this one asserted it and
              moved straight into the H1.

              The hero keeps its trust signal either way: `secure instagram oauth`
              in the chip row below, and "Built on Instagram's official API" under
              the CTAs. If you restore this, remove the section one instead -
              having both is what we were fixing.

            <MetaVerifiedOnly>
              <TechBadge
                className="hero-stagger hero-stagger-1 mb-6"
                label={metaCopy.heroBadge!}
                variant="meta"
                format="label"
              />
            </MetaVerifiedOnly>
            */}

            {/* No entrance animation on the H1: it is the LCP element and the opacity
                gate added ~1s of render delay on mobile. */}
            <h1
              className="font-extrabold leading-[1.05] tracking-tight text-[#0a0a0a]"
              style={{ fontFamily: "var(--font-outfit,sans-serif)", fontSize: "clamp(2.75rem,5.5vw,4.75rem)" }}
            >
              The Best{" "}
              <span className="gradient-text">Auto DM Tool</span>{" "}
              <br />
              for Instagram
            </h1>

            {/*
              🔴 ORDER IS THE POINT: headline, one sentence, CTA, proof. The
              feature chips come AFTER, and not at all on mobile.

              Umami, 30 days to 2026-11-23: the homepage took 414 views and
              section_view fired 432 for the hero against 58 for how-it-works,
              43 for features and 35 for pricing. About 90% of visitors see the
              hero and nothing else, and 49% of them are on a phone. So the hero
              is not the top of the page, it IS the page, and everything that
              has to persuade has to fit one screen.

              Before this, the CTA sat at 618px on a 812px viewport, under five
              lines of subhead and three full-width chips. On a 667px phone it
              was below the fold entirely. It now lands around 420px.
            */}
            <p className="hero-stagger hero-stagger-3 mt-5 max-w-lg text-base leading-relaxed text-gray-600 sm:text-lg">
              {/*
                🚩 The old subhead bolded six keyword phrases in five lines:
                "Auto DMs", "Instagram auto DM", "auto comment reply", "DM
                automation", "24/7". That is copy written for a crawler, and it
                was the first thing a human read. The H1 still carries the
                keyword, and the body block at the bottom of the page carries
                the rest, so nothing was lost by saying the actual mechanism
                here instead.
              */}
              Someone comments on your post, they get your link in a DM. Automatically, in 10 to
              60 seconds, on Instagram&apos;s official API.
            </p>

            <div className="hero-stagger hero-stagger-4 mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href={siteConfig.urls.appSignup}
                data-cta="hero_start_free"
                data-signup-cta="true"
                className="group relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl px-7 py-4 text-base font-semibold text-white shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl active:scale-[0.98] sm:w-auto sm:py-3.5 sm:text-sm"
                style={{
                  background: "linear-gradient(135deg,#f5184c,#b20d8f)",
                  boxShadow: "0 8px 28px rgba(178, 13, 143,0.4)",
                }}
              >
                <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                Get Started Free
                <svg className="h-4 w-4 transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </a>
              {/*
                🚩 A quiet link, not a second button. It used to be a bordered
                button the same size as the primary, and it points at
                #how-it-works, a section only 14% of visitors ever reach. Two
                equal buttons split the click; this one stays available without
                competing.
              */}
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center gap-1.5 px-1 py-1 text-sm font-semibold text-gray-600 transition-colors hover:text-[#f5184c] sm:px-3"
              >
                See how it works
                <span aria-hidden>&rarr;</span>
              </a>
            </div>

            {/*
              Proof directly under the CTA, which is where Notion, ClickUp,
              Contractbook, Apollo and Plain all put it. Every line here is
              something the site can already stand behind: the Meta line is the
              same `isMetaVerified` flag the rest of the site gates on and is
              live today, the five minutes is the claim the announcement bar and
              HowItWorksSection already make, and the free plan is the free plan.
              Nothing here is a user count or a star rating, because there is no
              honest source for either yet.
            */}
            {/*
              🚩 The three VALUE_PROPS chips that used to sit here are gone, not
              hidden. Once the proof row existed they said the same things
              twice: "auto dm in 10-60s" against "First DM in under 5 minutes",
              "secure instagram oauth" against the Meta/official API line. They
              were also set in a monospace code style, which reads as developer
              tooling to an audience of Instagram creators.
            */}
            <ul className="hero-stagger hero-stagger-5 mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-gray-600">
              {[
                "Free plan, no credit card",
                "First DM in under 5 minutes",
                metaCopy.heroBadge ?? "Official Instagram API",
              ].map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <svg className="h-4 w-4 shrink-0 text-[#f5184c]" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                  {item}
                </li>
              ))}
            </ul>

          </div>

          <div className="hero-stagger hero-stagger-4 lg:justify-self-end">
            <HeroInteractiveDemo />
          </div>
        </div>
      </div>

      <div
        className="mx-auto h-px max-w-5xl"
        style={{ background: "linear-gradient(90deg,transparent,rgba(20, 20, 30,0.12),transparent)" }}
      />
    </section>
  );
}
