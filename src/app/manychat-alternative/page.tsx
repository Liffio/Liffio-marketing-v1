import type { Metadata } from "next";
import { FEATURE_WELCOME_DM } from "@/config/feature-flags";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ComparisonTable from "@/components/marketing/ComparisonTable";
import { buildPageMetadata } from "@/config/seo.config";
import { SITE_URL, siteConfig } from "@/config/site.config";
import { BreadcrumbJsonLd, FaqPageJsonLd, SoftwareApplicationJsonLd } from "@/lib/seo/json-ld";
import { Breadcrumb } from "@/components/Breadcrumb";
import type { FaqCategory } from "@/config/faq.config";

/**
 * Renders pricing (the offers in SoftwareApplicationJsonLd, or the plan banner),
 * read through Next's data cache; 300s is the safety net behind /api/revalidate.
 */
export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
  title: "ManyChat vs Liffio: Should You Switch? (2026)",
  description:
    "Already comparing ManyChat and Liffio? Where each one wins, what switching costs you, and how to move your automations across in about two hours.",
  pathname: "/manychat-alternative",
  ogImagePath: siteConfig.meta.ogImagePath,
  ogImageAlt: siteConfig.meta.ogImageAlt,
});

const faqCategories: FaqCategory[] = [
  {
    id: "manychat-alt",
    label: "ManyChat alternative FAQ",
    items: [
        {
          id: "is-it-safe",
          question: "Is it safe to connect my Instagram account?",
          answer:
            "Liffio connects through the official Instagram API using Instagram Login: you approve the permissions on Instagram's own consent screen, no password is shared, and you can revoke access from Instagram at any time. Liffio's business is Meta-verified as a Tech Provider and its Instagram permissions passed Meta's App Review. Any tool running on the official API needs both, so treat this as the baseline to check for rather than a point of difference. The question worth asking about any Instagram tool is whether it uses the official API at all, or signs in as you and drives the app in a browser.",
        },
      {
        id: "is-liffio-better",
        question: "Is Liffio better than ManyChat for Instagram?",
        answer:
          "For Instagram-only DM automation, Liffio is the better choice for most creators and small agencies. Liffio is built specifically for Instagram and includes unlimited automated DMs on every plan, Free included, with no per-contact pricing. ManyChat is a strong choice if you need multi-channel automation across Facebook Messenger, WhatsApp, and Instagram simultaneously. If Instagram is your only channel, you end up paying for infrastructure you don't use. Liffio also includes post scheduling, bio links (bio.liffio.com), and short links (go.liffio.com) in the same workspace, which replaces two or three separate tools most creators pay for.",
      },
      {
        id: "does-liffio-work-with-reels",
        question: "Does Liffio work with Instagram Reels?",
        answer:
          "Yes. Comment-to-DM automation works on both feed posts and Reels. When someone comments a keyword on your Reel, Liffio sends the automated DM after your chosen delay, whether that Reel gets 50 comments or 50,000. Story reply and story mention triggers fire when someone replies to or mentions a Story, including Stories that promote a Reel, and come with chatbots on Growth and above. Comment-to-DM on feed posts and Reels is available on the free plan.",
      },
      {
        id: "run-both",
        question: "Can I run both Liffio and ManyChat at the same time?",
        answer:
          "Yes, technically. Both tools can be connected to the same Instagram account simultaneously because they both use the official Instagram API. Running both in parallel for a short migration window (five to seven days) is the recommended approach before you cut over entirely. During that period, run your main comment-to-DM flow only in Liffio and keep ManyChat for any automations you have not yet recreated. The risk of running both permanently is duplicate DMs: if the same trigger fires in both tools at the same time, the same person gets two identical messages. That is worth avoiding once migration is complete.",
      },
      {
        id: "free-trial",
        question: "Does Liffio have a free trial?",
        answer:
          "Liffio has a free plan, not a time-limited free trial. There is no credit card required and no trial period that expires. The free plan includes unlimited DMs, comment keyword triggers on posts and Reels, public comment auto-replies, 2 live chatbots, a bio link page at bio.liffio.com, and overview analytics. It is intended to run in production, not as a demo that locks you out after 14 days. It connects one Instagram account, the same as every workspace on any tier. If you outgrow the free plan's 3 automations, paid plans add more automations and chatbots, and the price for your country is at liffio.com/pricing.",
      },
      {
        id: "manychat-flows-switch",
        question: "What happens to my ManyChat flows if I switch to Liffio?",
        answer:
          "ManyChat does not offer a flow export that Liffio can import directly. Migration is manual: screenshot or document each active ManyChat automation (trigger keyword, delay setting, DM text, public comment reply text), then recreate each one in Liffio. For a typical creator with three to five active automations, this takes one to two hours. Agencies with ten or more flows should budget a half day. Start with your highest-revenue automation, usually the comment-to-DM flow on your most recent or most active Reel. Run both tools in parallel for a short period on a smaller post before migrating the big campaigns.",
      },
    ],
  },
];

// Competitor pricing verified 2026-11-13 by reading each vendor's own live
// pricing page. Refresh from these URLs only, never from memory or an article,
// and keep "as of November 2026" in the visible copy next to the table:
//   ManyChat      https://manychat.com/pricing      (blocks automated fetching,
//                                                    refresh in a real browser)
//   SendDM        https://senddm.ai/pricing
//   LinkDM        https://www.linkdm.com/pricing
//   SuperProfile  https://superprofile.bio/in/pricing and /pricing
const competitorPricing: {
  name: string;
  free: boolean | string;
  startingPrice: string;
  paidFrom: string;
  perContact: boolean;
  instagramOnly: boolean;
}[] = [
  // Liffio's own figures come from src/config/pricing.config.ts. Never retype
  // them from memory. Both rate cards are real, so both are shown.
  { name: "Liffio", free: true, startingPrice: "₹0 / $0 per month", paidFrom: "See liffio.com/pricing", perContact: false, instagramOnly: true },
  // MANYCHAT, read from https://manychat.com/pricing, verified 2026-11-13 in a
  // real browser.
  // 🚩 manychat.com blocks automated fetching: a domain-wide Cloudflare bot
  // check returns HTTP 403 to curl, to WebFetch and to headless browser
  // engines. A refresh therefore needs a REAL browser, not curl. The
  // interstitial clears after roughly 8 seconds. Blocked != unlisted: the
  // figures below are published, so do not replace them with a placeholder
  // just because an automated fetch failed.
  // Monthly, then annual, then active-contact cap / channels / users:
  //   Free       $0                                25 / 2 / 1
  //   Essential  $14/mo    $168/yr   (18% off)    250 / 2 / 2
  //   Pro        $29/mo    $348/yr   (25% off)  2,500 / 3 / 3
  //   Business   $69/mo    $828/yr   (30% off)  7,500 / unlimited / 5
  //   Advanced   $139/mo   $1,668/yr           25,000 / unlimited / 10
  // The billing unit is the Active Contact: one real person interacted with
  // during a monthly billing period counts once for that month. Going over the
  // cap does not switch automations off; ManyChat charges a small overage fee
  // per additional Active Contact. On annual plans contacts are still counted
  // monthly and overages billed monthly. Free needs no card, carries Manychat
  // branding and allows up to 4 live triggers; Essential and above remove the
  // branding. 14-day free trial on Essential or Pro. Prices exclude tax and
  // depend on the billing country.
  // 🔴 USD ONLY, and NO INR. https://manychat.com/pricing?country=IN still
  // rendered $29/mo with no rupee symbol anywhere on the page. So the accurate
  // statement is "its pricing page shows USD only and publishes no rupee
  // price". Do NOT write "bills Indian users in USD": the page never says so.
  { name: "ManyChat", free: "Yes, 25 contacts", startingPrice: "$0/month (25 active contacts)", paidFrom: "$14/month (Essential, 250 contacts)", perContact: true, instagramOnly: false },
  // https://senddm.ai/pricing, verified 2026-11-13 in BOTH regional views: curl
  // for the international rate card, an India-geolocated browser for the rupee
  // rate card. The page GEO-LOCALIZES, so a curl result shows only the default
  // or US view and is not evidence about what an Indian customer sees. An
  // earlier pass made exactly that mistake and wrote "USD only, no rupee
  // pricing" here. The original "₹399/month" was correct all along: it is
  // Creator on annual billing. Tier names match in both regions (Free, Creator,
  // Growth, Scale, Custom). Annual per month / monthly / billed yearly:
  //   India:         Free ₹0; Creator ₹399/₹499/₹4,790; Growth ₹719/₹899/₹8,630;
  //                  Scale ₹1,439/₹1,799/₹17,270; Custom quote
  //   International: Free $0;  Creator $9/$11/$105.60;   Growth $16/$20/$192;
  //                  Scale $31/$39/$374;                 Custom quote
  // Free is capped at 300 DMs/month with 1 Instagram account; every PAID tier
  // has UNLIMITED DMs, so never present unlimited DMs as a Liffio-only edge
  // over SendDM.
  { name: "SendDM", free: true, startingPrice: "₹0 / $0 (300 DMs/mo cap)", paidFrom: "₹399/month in India, $9/month internationally (annual billing)", perContact: false, instagramOnly: true },
  // Verified 2026-11-13: LinkDM DOES have a permanent free plan (1 Instagram
  // account, 1,000 DMs/month). The previous "No free plan" row was a false
  // negative about a named competitor, which is exactly what this file's
  // verification rule exists to prevent.
  { name: "LinkDM", free: true, startingPrice: "$0 (1 account, 1,000 DMs/mo)", paidFrom: "$19/month (Pro)", perContact: false, instagramOnly: true },
  // Verified 2026-11-13: India ₹99 first month then ₹499; global $4.99 first
  // month then $29/month. The previous "From ~$15/month" matched neither.
  { name: "SuperProfile", free: true, startingPrice: "Free Starter tier", paidFrom: "₹499/month India, $29/month global", perContact: false, instagramOnly: false },
];

export default function ManyChatAlternativePage() {
  return (
    <>
      <SoftwareApplicationJsonLd />
      <BreadcrumbJsonLd
        items={[
          { name: "Home", item: SITE_URL },
          { name: "ManyChat vs Liffio", item: `${SITE_URL}/manychat-alternative` },
        ]}
      />
      <FaqPageJsonLd categories={faqCategories} />
      <Navbar />
      <main id="main-content" className="flex-1">

        {/* Hero */}
        <section className="hero-gradient py-20 sm:py-28">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center">
            <Breadcrumb
              className="justify-center mb-6"
              items={[
                { label: "Home", href: "/" },
                { label: "ManyChat vs Liffio", href: "/manychat-alternative" },
              ]}
            />
            <h1
              className="text-4xl sm:text-5xl font-extrabold text-gray-900 leading-tight"
              style={{ fontFamily: "var(--font-outfit, sans-serif)" }}
            >
              ManyChat vs Liffio: should you switch?
            </h1>
            <p className="mt-5 text-lg text-gray-600 max-w-2xl mx-auto">
              You already know both tools. This page is about the decision: where each one is
              genuinely better, what switching actually costs you in time, and how to move your
              automations across without losing a campaign. ManyChat is the stronger pick if you
              run Messenger and WhatsApp too. If Instagram is your only channel, keep reading.
            </p>
            <p className="mt-4 text-sm text-gray-500">Last updated: November 2026</p>
            <div className="mt-8 flex flex-wrap gap-4 justify-center">
              <a
                href={siteConfig.urls.appSignup}
                className="inline-flex rounded-xl px-8 py-3.5 text-sm font-semibold text-white shadow-lg [background:linear-gradient(135deg,#f5184c,#b20d8f)]"
              >
                Get Started Free
              </a>
              <a
                href="#comparison"
                className="inline-flex rounded-xl border border-gray-200 px-8 py-3.5 text-sm font-semibold text-gray-700 bg-white hover:border-[#f5184c] hover:text-[#f5184c] transition-colors"
              >
                See full comparison ↓
              </a>
            </div>
          </div>
        </section>

        {/* Why creators leave ManyChat */}
        <section className="py-16 bg-white">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-6" style={{ fontFamily: "var(--font-outfit, sans-serif)" }}>
              Why Instagram creators are leaving ManyChat
            </h2>
            <div className="space-y-4 text-gray-600 leading-relaxed">
              <p>
                ManyChat is the most recognized name in comment-to-DM automation, and for good reason:
                they popularized the workflow and have a large template library. But the product is built
                for marketers running multi-channel campaigns across Instagram, Facebook Messenger, and
                WhatsApp simultaneously. If Instagram comments and DMs are ninety percent of your
                automation workflow, you end up paying for infrastructure you never open.
              </p>
              <p>
                The complaints we hear most often from creators switching away from ManyChat are not
                about missing features. They are about contact-based pricing that scales unexpectedly
                when a Reel goes viral, a flow builder that takes an afternoon to learn just for a
                simple comment trigger, and paying for multi-channel capabilities when all they need
                is reliable Instagram automation at a sane price.
              </p>
              <p>
                A creator running comment-to-DM on three Reels per week does not need a general
                chatbot platform. They need reliable keyword triggers, clean analytics, flat pricing,
                and a predictable price for every Instagram account they manage. When they do want a
                full conversation in the DM, Liffio&apos;s chatbots are a separate module, so the
                simple automation stays simple.
              </p>
              <ul className="mt-4 space-y-2 list-none">
                <li className="flex gap-3">
                  <span className="text-[#f5184c] font-bold mt-0.5">→</span>
                  <span><strong className="text-gray-900">Per-contact pricing:</strong> ManyChat bills by Active Contact, and the caps are tight at the bottom of the ladder: 25 on the free plan and 250 on the $14/month Essential plan as of November 2026. One Reel that performs can clear 250 unique people in an afternoon and put you into overage before you have reviewed the bill.</span>
                </li>
                <li className="flex gap-3">
                  <span className="text-[#f5184c] font-bold mt-0.5">→</span>
                  <span><strong className="text-gray-900">Multi-channel complexity:</strong> ManyChat's flow builder is optimized for Messenger bots. Instagram-only workflows require navigating features designed for different platforms.</span>
                </li>
                <li className="flex gap-3">
                  <span className="text-[#f5184c] font-bold mt-0.5">→</span>
                  <span><strong className="text-gray-900">No rupee price:</strong> ManyChat&apos;s pricing page shows US dollars only and publishes no rupee price, as of November 2026, even with the billing country set to India. Liffio bills in INR natively through Razorpay with GST-friendly invoices.</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Feature comparison table */}
        <section id="comparison" className="py-16 bg-[#fff7f7] border-y border-[#ffe4e6]">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4" style={{ fontFamily: "var(--font-outfit, sans-serif)" }}>
              Liffio vs ManyChat: side-by-side comparison
            </h2>
            <p className="text-gray-600 mb-8">
              Compare comment-to-DM, pricing model, and platform extras.{" "}
              <a href="/blog/manychat-alternatives" className="text-[#b20d8f] font-semibold hover:underline">
                Read the full alternatives guide →
              </a>
            </p>
            <p className="text-sm text-gray-500 mb-6">
              Also comparing:{" "}
              <a href="/senddm-alternative" className="text-[#b20d8f] hover:underline">Liffio vs SendDM</a>
              {" · "}
              <a href="/chatfuel-alternative" className="text-[#b20d8f] hover:underline">Liffio vs Chatfuel</a>
            </p>
            <ComparisonTable competitorName="ManyChat" />
          </div>
        </section>

        {/* Pricing comparison */}
        <section className="py-16 bg-white">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-6" style={{ fontFamily: "var(--font-outfit, sans-serif)" }}>
              Pricing comparison: Liffio vs ManyChat vs alternatives
            </h2>
            <div className="overflow-x-auto rounded-2xl border border-gray-200">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Tool</th>
                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Free plan</th>
                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Paid from</th>
                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Per-contact fees</th>
                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Instagram-only</th>
                  </tr>
                </thead>
                <tbody>
                  {competitorPricing.map((tool, i) => (
                    <tr key={tool.name} className={`border-b border-gray-100 ${i === 0 ? "bg-[#fff7f7]" : ""}`}>
                      <td className="py-3 px-4 font-semibold text-gray-900">
                        {i === 0 ? <span className="text-[#f5184c]">{tool.name} ★</span> : tool.name}
                      </td>
                      <td className="py-3 px-4 text-gray-600">{typeof tool.free === "string" ? tool.free : tool.free ? "✓ Yes" : "✗ No"}</td>
                      <td className="py-3 px-4 text-gray-600">{tool.paidFrom}</td>
                      <td className="py-3 px-4 text-gray-600">{tool.perContact ? "Yes, scales with contacts" : "No, flat pricing"}</td>
                      <td className="py-3 px-4 text-gray-600">{tool.instagramOnly ? "Yes" : "No, multi-channel"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-6 space-y-4 text-gray-600 leading-relaxed">
              <p>
                The structural difference between Liffio and ManyChat on pricing is not the starting
                number. It is the unit.{" "}
                <a
                  href="https://manychat.com/pricing"
                  target="_blank"
                  rel="noopener nofollow"
                  className="text-[#b20d8f] font-semibold hover:underline"
                >
                  ManyChat&apos;s pricing page, as of November 2026
                </a>
                , prices by Active Contact: Free at $0 for 25 active contacts, Essential at
                $14/month for 250, Pro at $29/month for 2,500, Business at $69/month for 7,500,
                and Advanced at $139/month for 25,000. On annual billing those four paid tiers
                are $168, $348, $828 and $1,668 for the year. An Active Contact is one real
                person your automations interacted with during a monthly billing period, counted
                once for that month. Going over the cap does not switch your automations off:
                ManyChat charges a small overage fee for each extra Active Contact instead, and
                on annual plans contacts are still counted monthly with overages billed monthly.
                Prices exclude tax and depend on your billing country.
              </p>
              <p>
                The caps matter more than the dollar figures. 25 active contacts on Free and 250
                on the $14 plan are small numbers for anyone running comment-to-DM on a Reel that
                performs, because every person who comments your keyword is a contact. Clear the
                cap and the bill starts moving with your reach, which is the wrong way round for
                a creator. Compare the ceiling as well as the price: ManyChat Pro at $29/month caps at 2,500 active
                contacts with overage beyond, while Liffio Growth (<a href="/pricing" className="font-semibold text-[#b20d8f] hover:underline">see the price</a>) has no
                contact ceiling at all. No Liffio plan meters DMs or contacts, Free included.
              </p>
              <p>
                ManyChat&apos;s free plan needs no credit card, which is worth knowing if you
                want to try it, but it carries Manychat branding and allows up to 4 live
                triggers. Essential and above remove the branding, and there is a 14-day
                free trial on Essential or Pro. Liffio&apos;s free plan has no expiry, no card
                requirement and no DM ceiling, and it is capped on automation workflows rather
                than on the people who reach you.
              </p>
              <p>
                Liffio charges a flat monthly rate regardless of how many automated DMs you send or
                how many contacts you accumulate. The Starter plan (<a href="/pricing" className="font-semibold text-[#b20d8f] hover:underline">see the price for your country</a>) covers unlimited DMs whether you are
                sending to 500 people or 50,000. That predictability matters when
                you are scaling a launch campaign and cannot afford a surprise overage charge.
              </p>
              <p>
                SendDM and LinkDM are simpler tools with focused feature sets, and both publish
                their prices openly.{" "}
                <a
                  href="https://senddm.ai/pricing"
                  target="_blank"
                  rel="noopener nofollow"
                  className="text-[#b20d8f] font-semibold hover:underline"
                >
                  SendDM
                </a>{" "}
                is free with a 300 DM per month cap, then Creator at ₹399/month in India, or
                $9/month internationally, both on annual billing (₹499 or $11 month to month).
                Its pricing page geo-localizes, so both rate cards are real, and its paid tiers
                carry unlimited DMs. LinkDM Pro is $19/month, US dollars only. All figures are as
                of November 2026. SuperProfile bundles a bio-link
                storefront with a genuine comment-to-DM tool, which is useful if the link-in-bio is
                your primary need, though it has no chatbot layer if full DM conversations matter.
              </p>
            </div>
          </div>
        </section>

        {/* Use cases */}
        <section className="py-16 bg-[#fff7f7] border-y border-[#ffe4e6]">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-10" style={{ fontFamily: "var(--font-outfit, sans-serif)" }}>
              Who uses Liffio as a ManyChat alternative
            </h2>
            <div className="space-y-10">

              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-3" style={{ fontFamily: "var(--font-outfit, sans-serif)" }}>
                  Creators with 5K to 100K followers
                </h3>
                <p className="text-gray-600 leading-relaxed">
                  This is the core use case. A creator posts a Reel about a digital product, coaching
                  program, or giveaway and tells viewers to comment a keyword to get the link, discount
                  code, or guide. Liffio sends the DM automatically to every person who comments that
                  keyword, whether the post gets 30 comments or 3,000. The free plan handles
                  comment-to-DM on posts and Reels, which is enough for most creators to test
                  and prove out the workflow before paying anything.
                </p>
                <p className="mt-3 text-gray-600 leading-relaxed">
                  Common automations in this segment: comment-to-DM for lead magnets and freebie
                  downloads{FEATURE_WELCOME_DM ? ", story reply sequences for limited-time offers, and welcome DMs for new followers linked to an onboarding sequence" : ", and story reply sequences for limited-time offers"}.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-3" style={{ fontFamily: "var(--font-outfit, sans-serif)" }}>
                  DTC and product brands
                </h3>
                <p className="text-gray-600 leading-relaxed">
                  Direct-to-consumer brands use comment-to-DM during product launches and
                  restocks. When a brand posts a new product announcement with a keyword
                  trigger, interested commenters receive a DM with a direct product link or
                  a limited-time discount code that expires in 24 hours. The automation
                  captures purchase intent at peak engagement, at the moment someone is watching
                  the post, rather than hoping they navigate to a bio link later.
                </p>
                <p className="mt-3 text-gray-600 leading-relaxed">
                  Liffio's analytics track the full comment-to-DM-to-click chain, which gives
                  DTC teams a clear signal on which posts convert to link clicks and which posts
                  generate engagement without purchase intent. The Business plan adds per
                  automation attribution and chatbot lead capture, so answers land straight in
                  the leads list.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-3" style={{ fontFamily: "var(--font-outfit, sans-serif)" }}>
                  Social media agencies
                </h3>
                <p className="text-gray-600 leading-relaxed">
                  Agencies managing multiple client Instagram accounts use Liffio's Agency plan,
                  which bundles 20 workspaces into a single subscription: one Instagram account
                  each, and every workspace a full Business workspace. The agency team manages
                  everything from a single dashboard, on one invoice with one renewal date, and
                  there is no per-account surcharge within that allowance.
                </p>
                <p className="mt-3 text-gray-600 leading-relaxed">
                  For agencies coming from ManyChat, the migration path is straightforward: recreate
                  the active automations for your highest-value clients first, run both tools in
                  parallel for one campaign cycle, then cut over. Agencies with INR-billing clients
                  in India benefit from Liffio's native Razorpay integration and GST invoicing.
                </p>
              </div>

            </div>
          </div>
        </section>

        {/* Is Liffio safe */}
        <section className="py-16 bg-white">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-6" style={{ fontFamily: "var(--font-outfit, sans-serif)" }}>
              Is Liffio safe for your Instagram account?
            </h2>
            <div className="space-y-4 text-gray-600 leading-relaxed">
              <p>
                Yes, and the reason is the connection method. Liffio connects to your Instagram
                account through Meta&apos;s official OAuth flow, the same authorization mechanism used by
                major social media management tools. You see Instagram's own login screen, you
                approve the requested permissions, and Meta issues an access token directly to
                Liffio. Your Instagram password is never entered into Liffio at any point.
              </p>
              <p>
                The permissions Liffio requests are the ones you approve on Meta&apos;s consent
                screen when you connect your account. You can review each permission before
                approving, and you can revoke Liffio&apos;s access at any time from your Instagram
                settings under Apps and Websites.
              </p>
              <p>
                The other factor is send behavior. Liffio spaces automated sends with a
                configurable 10 to 60 second delay between trigger and send. That pause creates a
                natural conversation rhythm for the person on the receiving end: a reply that
                lands a moment after their comment rather than a wall of instant messages.
              </p>
              <p>
                The contrast is with tools that use unofficial access methods: browser automation,
                session cookie hijacking, or apps that ask for your Instagram password directly.
                Those tools work outside Meta&apos;s permitted use guidelines and carry real account
                suspension risk. Liffio does not use any unofficial methods.
              </p>
            </div>
          </div>
        </section>

        {/* Migration guide */}
        <section className="py-16 bg-[#fff7f7] border-y border-[#ffe4e6]">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-6" style={{ fontFamily: "var(--font-outfit, sans-serif)" }}>
              How to migrate from ManyChat to Liffio (about 2 hours)
            </h2>
            <div className="space-y-6">
              {[
                {
                  step: "1",
                  title: "Document your active ManyChat automations",
                  body: "Before touching anything, screenshot or write down every active automation: the trigger keyword, the delay setting, the DM text, any public comment reply text, and which posts the automation is running on. This takes 15 to 30 minutes depending on how many active flows you have. Do not skip this step, because recreating from memory is slower than recreating from notes.",
                },
                {
                  step: "2",
                  title: "Sign up for Liffio and connect Instagram",
                  body: "Create a Liffio account at app.liffio.com and connect your Instagram account through Instagram Login. The connection takes about two minutes. If you manage multiple Instagram accounts, note that each one runs in its own workspace, and the Agency plan bundles 20 workspaces into a single subscription.",
                },
                {
                  step: "3",
                  title: "Recreate your automations in Liffio",
                  body: "Start with your highest-revenue automation, usually the comment-to-DM flow on your most active Reel. Create a Comment automation, select the post, enter the trigger keyword, write the DM text, and set the delay. The flow builder is designed for simple keyword-to-DM workflows, so most comment automations can be recreated in five to ten minutes each.",
                },
                {
                  step: "4",
                  title: "Run both tools in parallel for one week",
                  body: "Do not disconnect ManyChat immediately. Run both tools on a smaller post for five to seven days while you verify that Liffio's automations are firing correctly. Check that DMs are being delivered, the delay is working, and public comment replies are posting. Watch for duplicate DMs during the overlap period: if the same trigger fires in both tools simultaneously, the same person can receive two messages.",
                },
                {
                  step: "5",
                  title: "Cut over and revoke ManyChat permissions",
                  body: "Once you have confirmed that Liffio is running reliably, disable your ManyChat automations. Then go to Instagram Settings → Apps and Websites and revoke ManyChat's access token. This ensures ManyChat no longer has permissions to send messages on your behalf. Cancel your ManyChat subscription from your billing settings.",
                },
              ].map((item) => (
                <div key={item.step} className="flex gap-5">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#f5184c] text-white flex items-center justify-center text-sm font-bold">
                    {item.step}
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-1">{item.title}</h3>
                    <p className="text-gray-600 text-sm leading-relaxed">{item.body}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-6 text-sm text-gray-500">
              Estimated migration time: 1 to 2 hours for a typical creator setup with 3 to 5 active automations.
              Agencies with 10+ flows should budget a half day.
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-16 bg-white">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-8" style={{ fontFamily: "var(--font-outfit, sans-serif)" }}>
              Frequently asked questions
            </h2>
            <dl className="space-y-8">
              {faqCategories[0].items.map((item) => (
                <div key={item.id}>
                  <dt className="font-semibold text-gray-900 mb-2">{item.question}</dt>
                  <dd className="text-gray-600 text-sm leading-relaxed">{item.answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* CTA */}
        <section className="py-16 bg-[#fff7f7] border-t border-[#ffe4e6] text-center">
          <div className="mx-auto max-w-2xl px-4 sm:px-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-4" style={{ fontFamily: "var(--font-outfit, sans-serif)" }}>
              Start free, no card required
            </h2>
            <p className="text-gray-600 mb-8">
              Set up comment-to-DM automation on your first Reel in under five minutes.
              The free plan works in production, not just as a demo.
            </p>
            <a
              href={siteConfig.urls.appSignup}
              className="inline-flex rounded-xl px-10 py-4 text-base font-semibold text-white shadow-lg [background:linear-gradient(135deg,#f5184c,#b20d8f)]"
            >
              Get Started Free
            </a>
            <p className="mt-3 text-xs text-gray-500">
              Free plan, no expiry · No credit card required · Setup takes under 5 minutes
            </p>
          </div>
        </section>

      </main>
      <Footer />
    </>
  );
}
