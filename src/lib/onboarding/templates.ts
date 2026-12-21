/**
 * The onboarding template registry, the ONLY place template copy lives.
 *
 * Spec: `Website/v2/docs/onboarding/liffio-onboarding-stage2.md` §"Template registry".
 * The app renders its suggestion from the same ids, and makes the first draft from them.
 *
 * ## Why the copy is here and not on the server
 *
 * `workspace.onboarding_state` stores **ids and ISO timestamps only**: `{ id: 'resource',
 * version: 1 }`, never a caption or a DM body. Two consequences, both deliberate:
 *
 * - Changing a suggestion's wording is a deploy, not a data migration.
 * - The server's onboarding PATCH schema is a short list of enums with nothing free-text in it,
 *   which is what makes it safe to accept from a browser at all.
 *
 * ## What is NOT here
 *
 * The Free branding line and the follow-up DM. Those are set on the server.
 */

export type TemplateId = 'link' | 'resource' | 'code' | 'prices';

/** What screen 2 records. `unsure` is an answer; it maps to the `resource` template. */
export type OnboardingGoal = TemplateId | 'unsure';

export type OnboardingRole = 'creator' | 'business' | 'agency';

export type OnboardingTemplate = {
  id: TemplateId;
  /** Keywords the demo matches on. Lower case here; stored upper case after Go live. */
  demoKeywords: string[];
  /** Short label used in headings and buttons, e.g. "Use the GUIDE Auto DM". */
  displayKeyword: string;
  /** Caption on the demo's sample post. */
  demoCaption: string;
  /** The public reply posted under the commenter's comment. */
  publicReply: string;
  /** The DM body. */
  dmMessage: string;
  /** The DM button label. */
  dmButtonLabel: string;
};

export const TEMPLATES: Record<TemplateId, OnboardingTemplate> = {
  link: {
    id: 'link',
    demoKeywords: ['link'],
    displayKeyword: 'LINK',
    demoCaption: "Comment LINK and I'll send you the shop link 👇",
    publicReply: 'Sent you the link 📩',
    dmMessage: "Here's the link you asked for 👇",
    dmButtonLabel: 'Open the shop',
  },
  resource: {
    id: 'resource',
    demoKeywords: ['guide'],
    displayKeyword: 'GUIDE',
    demoCaption: "Comment GUIDE and I'll send you my free checklist 👇",
    publicReply: 'Check your DMs 📩',
    dmMessage: "Here's your free guide, enjoy! 👇",
    dmButtonLabel: 'Get the guide',
  },
  code: {
    id: 'code',
    demoKeywords: ['code'],
    displayKeyword: 'CODE',
    demoCaption: 'Comment CODE for 20% off 👇',
    publicReply: 'Your code is in your DMs 🎉',
    dmMessage: "Here's your 20% off code: SAVE20 👇",
    dmButtonLabel: 'Use the code',
  },
  prices: {
    /**
     * Four keywords rather than one: "price" and "prices" are separate, because the matcher
     * compares whole words, and people ask "how much?" without being told to.
     */
    id: 'prices',
    demoKeywords: ['price', 'prices', 'cost', 'how much'],
    displayKeyword: 'PRICE',
    demoCaption: 'Comment PRICE for prices and details 👇',
    publicReply: 'Sent you the details 📩',
    dmMessage: 'Here are the prices and details 👇',
    dmButtonLabel: 'See prices',
  },
};

export type GoalOption = { goal: OnboardingGoal; title: string; subtitle: string };

const GOAL_COPY: Record<OnboardingGoal, Omit<GoalOption, 'goal'>> = {
  link: { title: 'A link to buy', subtitle: 'Shop, product or booking link' },
  resource: { title: 'A free resource', subtitle: 'Guide, PDF, checklist or playlist' },
  code: { title: 'A discount code', subtitle: 'A code plus a link to use it' },
  prices: { title: 'Prices or details', subtitle: 'Answers the "how much?" comments for you' },
  unsure: { title: 'Not sure yet', subtitle: "We'll start you with a free resource" },
};

/**
 * Screen 2's option order, by the role chosen on screen 1.
 *
 * The only thing screen 1's answer changes: it reorders, it never filters. Someone who says "my
 * own account" can still pick "a link to buy"; it just is not the first thing they read.
 */
const GOAL_ORDER: Record<OnboardingRole | 'default', OnboardingGoal[]> = {
  creator: ['resource', 'link', 'code', 'prices', 'unsure'],
  business: ['link', 'prices', 'code', 'resource', 'unsure'],
  agency: ['link', 'resource', 'prices', 'code', 'unsure'],
  default: ['resource', 'link', 'code', 'prices', 'unsure'],
};

export function goalOptionsForRole(role: OnboardingRole | null): GoalOption[] {
  return (GOAL_ORDER[role ?? 'default'] ?? GOAL_ORDER.default).map((goal) => ({
    goal,
    ...GOAL_COPY[goal],
  }));
}

/**
 * The template a goal resolves to.
 *
 * `unsure`, which is also what Skip on step 2 saves, lands on `resource`: a free guide needs no
 * shop, no discount and no price list to make sense. So does an old skip, stored as `goal: null`.
 */
export function templateForGoal(goal: OnboardingGoal | null | undefined): OnboardingTemplate {
  if (goal && goal !== 'unsure' && goal in TEMPLATES) {
    return TEMPLATES[goal as TemplateId];
  }
  return TEMPLATES.resource;
}
