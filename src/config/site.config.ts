import { APP_ORIGIN } from "../lib/origins";

const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://liffio.com";

/** Canonical marketing site origin (no trailing slash). */
export const SITE_URL = rawSiteUrl.endsWith("/") ? rawSiteUrl.slice(0, -1) : rawSiteUrl;

export const siteConfig = {
  urls: {
    site: SITE_URL,
    appBase: APP_ORIGIN,
    appSignup: "/register",
    appLogin: "/login",
    preregister: "/signup",
  },

  brand: {
    name: "Liffio",
    tagline: "The best auto DM tool for Instagram",
    description:
      "Liffio is an Instagram auto DM tool for creators and brands. Auto DMs from comments, stories, and messages - with auto comment reply, keyword triggers, and DM automation running 24/7.",
    logoLight: "/logo/light.png",
    logoDark: "/logo/colored.png",
    defaultLogo: "/logo/light.png",
  },

  launch: {
    date: new Date(
      process.env.NEXT_PUBLIC_LAUNCH_DATE || "2026-06-01T00:00:00",
    ),
    badgeText: "Launching June 1, 2026",
  },

  offers: {
    tier1: {
      maxSpots: 15,
      discount: 50,
      headline: "50% off your first purchase",
      description: "Exclusive to the first 15 pre-registrations only",
    },
    tier2: {
      maxSpots: 30,
      discount: 10,
      headline: "10% off your first purchase",
      description: "Exclusive early access discount",
    },
    tier3: {
      discount: 0,
      headline: "Early access",
      description: "Be the first to know when we launch",
    },
  },

  waitlist: {
    totalSpots: 15,
    initialClaimed: 3,
    formTitle: "Get started free",
    formHint: "Grow your Instagram on autopilot",
    ctaText: "Get Started Free",
    successMessage:
      "You're in! We'll email you with your early access details.",
  },

  trustBadges: [
    { icon: "star", text: "No credit card required" },
    { icon: "lock", text: "No spam, ever" },
    { icon: "none", text: "Cancel anytime" },
  ] as const,

  meta: {
    title: "Liffio - Auto DM Tool for Instagram",
    description:
      "Instagram auto DM tool with auto comment reply, comment-to-DM automation, and keyword triggers.",
    ogTitle: "Liffio - Instagram Auto DM & Comment Automation",
    ogDescription:
      "Automate Instagram DMs from comments, stories, and messages - auto DM tool for creators and brands.",
    /*
      The 1200x630 social share card.

      🔴 THE FILENAME IS VERSIONED AND THE REASON IS CACHING. Telegram, like
      Google's favicon fetcher, caches a preview per URL and re-fetches on its
      own schedule, not on yours. `/og/homepage.png` had carried the correct
      card since commit 568580a on 2026-10-07, and on 2026-12-01 Telegram was
      still rendering the purple pre-October version while WhatsApp and
      Instagram showed the current one. A new path is the only server-side
      lever: nothing has `/og/homepage-v2.jpg` cached.

      Two other things were wrong and are fixed here, both of which this comment
      exists to stop coming back:

      - The file was 1733x907 while every page declared width 1200 height 630.
        A scraper that trusts the declared size renders the wrong box. It is now
        actually 1200x630.
      - It was 1.5MB as PNG, now 130KB as JPEG at quality 92, checked at 2x for
        artefacts around the headline. WhatsApp commonly drops preview images
        over roughly 300KB, so the old file was one size bump from breaking
        there too.

      `/og/homepage.png` stays in public/ on purpose: links shared before today
      still point at it.

      If you replace the card again, bump to -v3 rather than overwriting, keep
      it 1200x630, and keep it well under 300KB.
    */
    ogImagePath: "/og/homepage-v2.jpg",
    ogImageAlt: "Liffio - Turn Instagram Comments Into Automated DMs",
  },

  contact: {
    email: "support@liffio.com",
    /** E.164 digits only (no +). Set NEXT_PUBLIC_WHATSAPP_NUMBER in production. */
    whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "",
  },

  social: {
    twitter: "https://twitter.com/liffio",
    // Creators Policy 6.2 and 6.3 name @getliffio as the handle creators must
    // tag and the tag Liffio adds to their automated DMs. The account the site
    // links to has to be that same account.
    instagram: "https://instagram.com/getliffio",
    linkedin: "https://linkedin.com/company/liffio",
    // Verified live 2026-11-13. Listed in Organization sameAs so answer engines
    // can tie the channel to the brand entity.
    youtube: "https://www.youtube.com/@liffio",
  },

  creatorsProgram: {
    spotsCap: 50,
    /** Shown when live API stats are unavailable */
    spotsRemainingFallback: 47,
  },
} as const;

export function getWhatsAppUrl(): string | null {
  const digits = siteConfig.contact.whatsappNumber.replace(/\D/g, "");
  return digits.length >= 10 ? `https://wa.me/${digits}` : null;
}

export type SiteConfig = typeof siteConfig;
