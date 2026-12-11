"use client";

import { APP_ORIGIN } from "@/lib/origins";
import { useEffect, useState } from "react";
import { FEATURE_SALE_TRACKING } from "@/config/feature-flags";
import { TechBadge } from "@/components/TechBadge";
import { siteConfig } from "@/config/site.config";

/*
  Applications are taken in the Liffio app, not on this page.

  🚩 The marketing site no longer collects them at all: there is no form, no
  validation, no submit handler and no POST route behind it. This page's job is
  to explain the programme and hand the visitor over.
*/
const APPLY_URL = `${APP_ORIGIN}/creators-program`;

const STATIC_BENEFITS = [
  {
    title: "Advanced Analytics",
    description:
      FEATURE_SALE_TRACKING
        ? "Full conversion tracking: comment → DM → click → sale. See exactly what's driving your revenue at every step of the funnel."
        : "Full conversion tracking: comment → DM → click. See exactly what's driving results at every step of the funnel.",
    tag: "Full attribution",
  },
  {
    title: "Smart Link System",
    description:
      "Branded short links with click tracking and UTM attribution built in. Every link delivered inside your DMs is tracked end-to-end.",
    tag: "Click-level tracking",
  },
  {
    title: "Team Members",
    description:
      "Invite your VA, manager, or team to collaborate on your workspace. Full role-based access included at no extra cost.",
    tag: "Up to 15 team members",
  },
  {
    // A Creators Program benefit, not a Business plan feature: paid Business
    // plans do not list priority support, so it is described as the program's.
    title: "Priority Support",
    description:
      "Priority email support from our team for as long as you are in the program. It is a benefit of the Creators Program itself, on top of your Business plan access.",
    tag: "Program benefit",
  },
];

function getBenefits(businessPlanValue: string) {
  return [
    {
      title: "Free Business Plan",
      description: `Our ${businessPlanValue ? `${businessPlanValue} ` : ""}Business plan at zero cost. Every Business feature unlocked from day one, with up to 250 automations and Liffio branding kept on.`,
      tag: businessPlanValue ? `Worth ${businessPlanValue}` : "Program benefit",
    },
    {
      title: "Business Chatbots",
      description:
        "Every Business chatbot feature: unlimited live chatbots, lead capture into your leads list, the webhook step, A/B testing on a step, handover routing, business hours and the notify step. Liffio branding stays on in your chatbots.",
      tag: "Unlimited live chatbots",
    },
    {
      title: "Up to 250 Automations",
      description:
        "Everything in Business, with up to 250 comment-to-DM automations across your posts. Every one sends unlimited automated DMs, with no throttling and no hidden per-message fees.",
      tag: "Up to 250 workflows",
    },
    ...STATIC_BENEFITS,
  ];
}

const QUALIFICATIONS = [
  "5,000 to 100,000 Instagram followers",
  "Engagement rate above 3%",
  "Posts content at least once per week",
  "Business, marketing, fitness, or creator niche",
  "Already drives comment engagement on posts",
  "Actively sells products, courses, or services",
];

const REQUIREMENTS = [
  {
    label: "Volume",
    text: "Send at least 300 automated DMs per month via Liffio",
  },
  {
    label: "Activity",
    text: "Keep at least 2 active automation campaigns running every 30 days",
  },
  {
    label: "Branding",
    text: 'Keep the "Powered by @getliffio" tag in place',
  },
];

const HOW_STEPS = [
  {
    num: "1",
    title: "Apply in 2 Minutes",
    desc: "Connect your Instagram account in the Liffio app, then apply from the Creators Program section. There is no long form to fill in.",
  },
  {
    num: "2",
    title: "Manual Review",
    desc: "Our team reviews every application personally - no automated filters. You'll hear back with a decision within 48 to 72 hours.",
  },
  {
    num: "3",
    title: "Start for Free",
    desc: "Accepted creators get immediate Business plan access, chatbots included, at zero cost from day one, with up to 250 automations. Liffio branding stays on.",
  },
];

function Check({ green }: { green?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4 flex-shrink-0 mt-0.5" fill="none">
      <circle cx="8" cy="8" r="8" fill={green ? "rgba(16,185,129,0.1)" : "rgba(245, 24, 76,0.1)"} />
      <path d="M4.5 8.5l2 2 4.5-5" stroke={green ? "#10b981" : "#f5184c"} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function CreatorsProgramContent({ businessPlanValue }: { businessPlanValue: string }) {
  const benefits = getBenefits(businessPlanValue);
  const [spotsRemaining, setSpotsRemaining] = useState<number | null>(null);
  const [spotsCap, setSpotsCap] = useState(50);
  const [showFab, setShowFab] = useState(true);

  useEffect(() => {
    fetch("/api/creators", { cache: "no-store" })
      .then(r => r.json())
      .then(data => {
        const cap = typeof data?.spotsCap === "number" && data.spotsCap > 0 ? data.spotsCap : 50;
        const remaining = typeof data?.spotsRemaining === "number"
          ? Math.max(0, Math.min(cap, data.spotsRemaining)) : cap;
        setSpotsCap(cap);
        setSpotsRemaining(remaining);
      })
      .catch(() => {
        setSpotsCap(siteConfig.creatorsProgram.spotsCap);
        setSpotsRemaining(siteConfig.creatorsProgram.spotsRemainingFallback);
      });
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setShowFab(!entry.isIntersecting),
      { threshold: 0.1, rootMargin: "100px 0px 0px 0px" }
    );
    const target = document.getElementById("apply");
    if (target) observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    function onUpdate(e: Event) {
      const detail = (e as CustomEvent<number>).detail;
      if (typeof detail === "number") setSpotsRemaining(Math.max(0, detail));
    }
    window.addEventListener("creators-spots-remaining", onUpdate as EventListener);
    return () => window.removeEventListener("creators-spots-remaining", onUpdate as EventListener);
  }, []);

  return (
    <>
      {/* Sticky "Apply Now" FAB */}
      <div className={`fixed bottom-6 right-6 z-50 transition-all duration-300 ${showFab ? "translate-y-0 opacity-100" : "translate-y-16 opacity-0 pointer-events-none"}`}>
        <button
          onClick={() => document.getElementById("apply")?.scrollIntoView({ behavior: "smooth" })}
          data-cta="creator_program"
          className="flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-bold text-white shadow-xl transition-all duration-200 hover:opacity-90"
          style={{ background: "linear-gradient(135deg,#f5184c,#b20d8f)", boxShadow: "0 10px 40px rgba(178, 13, 143,0.45)" }}>
          Apply Now ↓
        </button>
      </div>

      {/* Hero */}
      <section className="py-14 sm:py-20 px-4 text-center"
        style={{ background: "linear-gradient(155deg,#fff1f2 0%,#ffe4e6 50%,#fff4f2 100%)" }}>
        <div className="mx-auto max-w-3xl">
          <TechBadge
            className="mb-6"
            label={`Creators program · only ${spotsCap} spots`}
            variant="section"
          />

          <h1 className="font-extrabold text-[#0a0a0a] leading-tight mb-5"
            style={{ fontFamily: "var(--font-outfit,sans-serif)", fontSize: "clamp(2.2rem,5vw,3.75rem)" }}>
            Get{" "}
            <span style={{ background: "linear-gradient(130deg,#ff7c49,#f5184c,#b20d8f)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              Business Plan
            </span>
            {" "}access -{" "}
            <br className="hidden sm:block" />
            completely free.
          </h1>

          <p className="text-base sm:text-lg text-gray-500 leading-relaxed max-w-2xl mx-auto mb-7">
            We&apos;re selecting <strong className="text-[#0a0a0a]">{spotsCap} Instagram creators</strong> who already drive comment engagement to use Liffio&apos;s Business plan at zero cost - in exchange for real, active usage that helps us grow organically.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-gray-500">
            {["Free forever for approved creators", "Reviewed within 48 to 72 hours", "No credit card required"].map(t => (
              <span key={t} className="flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Stats bar */}
      <section style={{ background: "white", borderTop: "1px solid rgba(245, 24, 76,0.08)", borderBottom: "1px solid rgba(245, 24, 76,0.08)" }}>
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-0">
          <div className="grid grid-cols-2 lg:grid-cols-4">
            {[
              {
                num: spotsRemaining !== null ? String(spotsRemaining) : "-",
                label: `Spots remaining out of ${spotsCap}`,
                color: "#f5184c",
              },
              // No published Business price: the tile drops out rather than showing a blank figure.
              ...(businessPlanValue ? [{ num: businessPlanValue, label: "Value - completely free", color: "#ff7c49" }] : []),
              { num: "48h", label: "Review turnaround", color: "#b20d8f" },
              { num: "5K to 100K", label: "Follower range", color: "#2ea957" },
            ].map((s, i) => (
              <div key={s.label}
                className={`px-6 py-7 text-center ${i < 3 ? "border-r border-[#ffe4e6]" : ""}`}>
                <div className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-1"
                  style={{ fontFamily: "var(--font-outfit,sans-serif)", color: s.color }}>
                  {s.num}
                </div>
                <div className="text-xs text-gray-500 leading-snug">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 sm:py-20 px-4 bg-white">
        <div className="mx-auto max-w-4xl">
          <div className="text-center mb-10">
            <p className="text-xs font-bold uppercase tracking-widest text-[#f5184c] mb-2">Getting started</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0a0a0a]"
              style={{ fontFamily: "var(--font-outfit,sans-serif)" }}>How It Works</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {HOW_STEPS.map(step => (
              <div key={step.num}
                className="rounded-2xl p-6 bg-white transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
                style={{ border: "1px solid rgba(245, 24, 76,0.12)", boxShadow: "0 2px 12px rgba(245, 24, 76,0.05)" }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-lg mb-4"
                  style={{ background: "linear-gradient(135deg,#f5184c,#b20d8f)" }}>
                  {step.num}
                </div>
                <h3 className="text-base font-bold text-[#0a0a0a] mb-2">{step.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits grid */}
      <section className="py-16 sm:py-20 px-4" style={{ background: "#fff7f7" }}>
        <div className="mx-auto max-w-5xl">
          <div className="text-center mb-10">
            <p className="text-xs font-bold uppercase tracking-widest text-[#f5184c] mb-2">What you get</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0a0a0a] mb-3"
              style={{ fontFamily: "var(--font-outfit,sans-serif)" }}>
              Everything Included. No Strings.
            </h2>
            <p className="text-gray-500 max-w-xl mx-auto text-sm sm:text-base">
              Accepted creators get the Business plan, chatbots included. Not a trial: every Business feature from day one, with up to 250 automations and Liffio branding kept on.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {benefits.map(b => (
              <div key={b.title}
                className="group rounded-2xl bg-white p-6 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl"
                style={{ border: "1px solid rgba(245, 24, 76,0.1)", boxShadow: "0 2px 12px rgba(245, 24, 76,0.05)" }}>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h3 className="text-base font-bold text-[#0a0a0a]">{b.title}</h3>
                  <span className="flex-shrink-0 text-[10px] font-bold rounded-full px-2.5 py-1"
                    style={{ background: "rgba(245, 24, 76,0.08)", color: "#f5184c", border: "1px solid rgba(245, 24, 76,0.15)" }}>
                    {b.tag}
                  </span>
                </div>
                <p className="text-sm text-gray-500 leading-relaxed">{b.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Divider */}
      <div className="mx-6 sm:mx-12 h-px"
        style={{ background: "linear-gradient(90deg,transparent,rgba(245, 24, 76,0.15),transparent)" }} />

      {/* Who qualifies + Requirements */}
      <section className="py-16 sm:py-20 px-4 bg-white">
        <div className="mx-auto max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-6">

          <div className="rounded-2xl p-7 bg-white"
            style={{ border: "1px solid rgba(16,185,129,0.18)", boxShadow: "0 2px 16px rgba(16,185,129,0.05)" }}>
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#0a0a0a] mb-5">
              <span className="w-8 h-8 rounded-xl bg-green-50 flex items-center justify-center text-base"><Check green /></span>
              Who Qualifies
            </h3>
            <ul className="space-y-3">
              {QUALIFICATIONS.map(q => (
                <li key={q} className="flex items-start gap-2.5 text-sm text-gray-600">
                  <Check green />{q}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl p-7 bg-white"
            style={{ border: "1px solid rgba(245, 24, 76,0.18)", boxShadow: "0 2px 16px rgba(245, 24, 76,0.06)" }}>
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#0a0a0a] mb-2">
              <span className="w-8 h-8 rounded-xl flex items-center justify-center text-base"
                style={{ background: "rgba(245, 24, 76,0.08)" }}><Check /></span>
              What We Ask in Return
            </h3>
            <p className="text-xs text-gray-500 mb-5 leading-relaxed">
              The program is free - but it&apos;s not passive. We need creators who actively use the platform.
            </p>
            <ul className="space-y-4">
              {REQUIREMENTS.map((r, i) => (
                <li key={r.label} className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                    style={{ background: "linear-gradient(135deg,#f5184c,#b20d8f)" }}>
                    {i + 1}
                  </span>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#f5184c] block mb-0.5">
                      {r.label}
                    </span>
                    <span className="text-sm text-gray-600">{r.text}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Apply: handover to the app, no form on this site */}
      <section id="apply" className="py-16 sm:py-20 px-4"
        style={{ background: "linear-gradient(155deg,#fff1f2,#ffe4e6 60%,#fff4f2)" }}>
        <div className="mx-auto max-w-2xl">
          <div className="text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-widest text-[#f5184c] mb-2">Application</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0a0a0a] mb-3"
              style={{ fontFamily: "var(--font-outfit,sans-serif)" }}>
              Apply to the Creators Program
            </h2>
            <p className="text-gray-500 text-sm">
              Takes under 2 minutes · Reviewed within 48 hours · No credit card required
            </p>
            <p className="mt-2 text-gray-500 text-sm">Applications are taken in the Liffio app.</p>
            {spotsRemaining !== null && (
              <TechBadge
                className="mt-4"
                label={
                  spotsRemaining > 0
                    ? `${spotsRemaining} of ${spotsCap} spots remaining`
                    : "All spots claimed - join waitlist"
                }
                variant="chip"
                accent="#10b981"
                format="label"
              />
            )}
          </div>

          <div className="rounded-3xl bg-white p-7 text-center sm:p-9"
            style={{ border: "1px solid rgba(245, 24, 76,0.14)", boxShadow: "0 8px 40px rgba(245, 24, 76,0.12)" }}>
            <a
              href={APPLY_URL}
              data-cta="creator_program"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-base font-bold text-white transition-all duration-200 hover:opacity-90 active:scale-[0.99] sm:w-auto sm:px-10"
              style={{
                background: "linear-gradient(135deg,#f5184c,#b20d8f)",
                boxShadow: "0 8px 24px rgba(178, 13, 143,0.3)",
              }}
            >
              Apply now
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
              </svg>
            </a>
            <p className="mt-4 text-xs leading-relaxed text-gray-500">
              You will be taken to the Creators Program section of your Liffio account. Connect your
              Instagram account before you apply, or we cannot assess your profile. Applications are
              not accepted by email, social media or direct message.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
