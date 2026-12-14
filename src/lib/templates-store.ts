/**
 * Templates and Liffio public profiles on liffio.com (one-go build 12.9).
 *
 * The API's publisher (Backend `services/templates/publicDoc.ts`) writes three collections to the
 * `liffio_marketing` Atlas database; this site only reads them:
 *
 *   templates          { _id: publicId, ... }   one per public template
 *   profiles           { _id: username, ... }   one per public profile
 *   profile_redirects  { _id: oldName, to, expiresAt }
 *
 * Pure: the shapes, the hand-written readers (every field checked, anything odd dropped, so a bad
 * document can never break a page or put something unexpected on it), and the sort, filter and
 * text helpers the pages share. The Atlas reads take a tiny `TemplatesDb` interface so the tests
 * drive them with a fake; `templates-data.server.ts` wires the real client and the data cache.
 */

export const TEMPLATES_COLLECTION = "templates";
export const PROFILES_COLLECTION = "profiles";
export const PROFILE_REDIRECTS_COLLECTION = "profile_redirects";

/** Every template read carries this tag; any template change expires it. */
export const TEMPLATES_CACHE_TAG = "templates";
export const templateTag = (publicId: string) => `template:${publicId}`;
export const profileTag = (username: string) => `profile:${username}`;
/** The safety net behind the publisher's on-demand revalidation. */
export const TEMPLATES_REVALIDATE_SECONDS = 300;

/** How many templates the gallery reads at most. */
export const GALLERY_MAX = 500;
/** A profile lists at most 200 of its own and 100 hearted (the publisher's caps). */
export const PROFILE_TEMPLATES_MAX = 300;

/* ---------------------------------------------------------------- shapes */

export type TemplateKind = "chatbot" | "autodm";
export type TemplateSourceName = "liffio" | "community";
export type TemplateSort = "top" | "uses" | "new";
export type Credit = { type: "liffio" } | { type: "creator"; username: string } | { type: "anonymous" };

export type PublicStep = { type: string; title: string; text: string; buttons: string[] };
export type PublicSlot = { id: string; type: string; label: string };

export type PublicTemplate = {
  id: string;
  kind: TemplateKind;
  source: TemplateSourceName;
  name: string;
  description: string;
  icon: string;
  colour: string;
  category: { key: string; label: string } | null;
  tags: string[];
  keywords: string[];
  featured: boolean;
  order: number;
  credit: Credit;
  uses: number;
  hearts: number;
  version: number;
  stepCount: number;
  steps: PublicStep[];
  preview: string[];
  slots: PublicSlot[];
  createdAt: string;
  updatedAt: string;
};

export const PROFILE_THEMES = ["sunset", "ocean", "forest", "grape", "mono", "custom"] as const;
export const PROFILE_BANNERS = ["grad", "solid", "mesh", "aurora", "waves", "shapes", "dots", "grid", "stripes", "image"] as const;
export const PROFILE_PAGE_BACKGROUNDS = ["white", "tint", "dots"] as const;
export const PROFILE_CARDS = ["white", "tint", "glass", "outline", "dark"] as const;
export const PROFILE_CORNERS = ["round", "soft", "sharp"] as const;
export const PROFILE_PHOTO_SHAPES = ["circle", "square"] as const;
export const PROFILE_FONTS = ["modern", "classic", "friendly", "mono"] as const;
export const PROFILE_ALIGNS = ["center", "left"] as const;
export const PROFILE_LINK_TYPES = ["ig", "web", "yt", "wa", "x", "li", "other"] as const;

export type ProfileLook = {
  theme: (typeof PROFILE_THEMES)[number];
  hex: string;
  banner: (typeof PROFILE_BANNERS)[number];
  pageBg: (typeof PROFILE_PAGE_BACKGROUNDS)[number];
  card: (typeof PROFILE_CARDS)[number];
  corners: (typeof PROFILE_CORNERS)[number];
  photoShape: (typeof PROFILE_PHOTO_SHAPES)[number];
  ring: boolean;
  font: (typeof PROFILE_FONTS)[number];
  align: (typeof PROFILE_ALIGNS)[number];
};

export const DEFAULT_PROFILE_LOOK: ProfileLook = {
  theme: "sunset",
  hex: "#F5184C",
  banner: "grad",
  pageBg: "white",
  card: "white",
  corners: "round",
  photoShape: "circle",
  ring: false,
  font: "modern",
  align: "center",
};

export type ProfileLink = { type: (typeof PROFILE_LINK_TYPES)[number]; url: string };

export type PublicProfile = {
  username: string;
  displayName: string;
  photo: string | null;
  banner: string | null;
  blob: string;
  bio: string;
  instagram: string | null;
  tags: string[];
  links: ProfileLink[];
  button: { label: string; url: string } | null;
  look: ProfileLook;
  layout: "grid" | "list";
  sort: TemplateSort;
  showUses: boolean;
  showHearts: boolean;
  showHearted: boolean;
  /** "2026-09" */
  since: string | null;
  stats: { templates: number; uses: number | null; hearts: number | null } | null;
  templates: string[];
  pins: string[];
  hearted: string[];
};

/* ---------------------------------------------------------------- ids and names */

/** Same rule as the API's `PUBLIC_ID_RE` (slug of the name plus a random suffix). */
export const PUBLIC_ID_RE = /^[a-z0-9][a-z0-9-]{2,47}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isPublicId = (value: unknown): value is string =>
  typeof value === "string" && PUBLIC_ID_RE.test(value) && !UUID_RE.test(value);

/** Same rule as the API's `USERNAME_RE`. */
export const USERNAME_RE = /^(?!\.)(?!.*\.\.)(?!.*\.$)[a-z0-9._]{2,30}$/;

/**
 * The username in a `/@name` or `/u/name` address: decoded, `@` dropped, lower case. Null when it
 * can't be a username at all (the page is then a plain not found, with no Atlas read).
 */
export function normaliseUsername(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let value = raw;
  try {
    value = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const name = value.trim().replace(/^@/, "").toLowerCase();
  return USERNAME_RE.test(name) ? name : null;
}

/* ---------------------------------------------------------------- readers */

type Doc = Record<string, unknown>;
const isDoc = (v: unknown): v is Doc => !!v && typeof v === "object" && !Array.isArray(v);

/** Control characters out (newlines and tabs stay), trimmed, cut. Non-strings become "". */
export function text(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
}

const strings = (value: unknown, maxEach: number, maxCount: number): string[] =>
  (Array.isArray(value) ? value : []).map((v) => text(v, maxEach)).filter(Boolean).slice(0, maxCount);

const count = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;

const isoDate = (value: unknown): string => {
  if (typeof value !== "string") return "";
  const t = Date.parse(value);
  return Number.isNaN(t) ? "" : new Date(t).toISOString();
};

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;

/** https only, parsed and re-serialised (no quotes or spaces left to break an attribute or CSS). */
export function httpsUrl(value: unknown, max = 500): string | null {
  if (typeof value !== "string" || value.length > max) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

export const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
export const DEFAULT_TEMPLATE_COLOUR = "#F3EEE8";

function credit(value: unknown, source: TemplateSourceName): Credit {
  if (source === "liffio") return { type: "liffio" };
  if (isDoc(value) && value.type === "creator" && typeof value.username === "string" && USERNAME_RE.test(value.username)) {
    return { type: "creator", username: value.username };
  }
  return { type: "anonymous" };
}

function steps(value: unknown): PublicStep[] {
  return (Array.isArray(value) ? value : [])
    .filter(isDoc)
    .slice(0, 60)
    .map((s) => ({
      type: typeof s.type === "string" && /^[a-z_]{1,32}$/.test(s.type) ? s.type : "step",
      title: text(s.title, 60),
      text: text(s.text, 1000),
      buttons: strings(s.buttons, 20, 10),
    }));
}

function slots(value: unknown): PublicSlot[] {
  return (Array.isArray(value) ? value : [])
    .filter(isDoc)
    .filter((s) => typeof s.id === "string" && /^[a-z][a-z0-9_]{0,31}$/.test(s.id))
    .slice(0, 30)
    .map((s) => ({ id: s.id as string, type: text(s.type, 16) || "link", label: text(s.label, 40) }));
}

/** One template document, or null when it is not one we can show. */
export function templateFromDocument(doc: unknown): PublicTemplate | null {
  if (!isDoc(doc) || !isPublicId(doc._id)) return null;
  const kind = doc.kind === "chatbot" || doc.kind === "autodm" ? doc.kind : null;
  const name = text(doc.name, 60);
  if (!kind || !name) return null;
  const source: TemplateSourceName = doc.source === "community" ? "community" : "liffio";
  const category =
    isDoc(doc.category) && typeof doc.category.key === "string" && text(doc.category.label, 80)
      ? { key: text(doc.category.key, 64), label: text(doc.category.label, 80) }
      : null;
  return {
    id: doc._id,
    kind,
    source,
    name,
    description: text(doc.description, 140),
    icon: text(doc.icon, 64),
    colour: typeof doc.colour === "string" && HEX_RE.test(doc.colour) ? doc.colour.toUpperCase() : DEFAULT_TEMPLATE_COLOUR,
    category,
    tags: strings(doc.tags, 24, 10),
    keywords: strings(doc.keywords, 40, 5),
    featured: doc.featured === true,
    order: typeof doc.order === "number" && Number.isFinite(doc.order) ? doc.order : 0,
    credit: credit(doc.credit, source),
    uses: count(doc.uses),
    hearts: count(doc.hearts),
    version: Math.max(1, count(doc.version)),
    stepCount: count(doc.stepCount),
    steps: steps(doc.steps),
    preview: strings(doc.preview, 1000, 4),
    slots: slots(doc.slots),
    createdAt: isoDate(doc.createdAt),
    updatedAt: isoDate(doc.updatedAt) || isoDate(doc.createdAt),
  };
}

function look(value: unknown): ProfileLook {
  if (!isDoc(value)) return DEFAULT_PROFILE_LOOK;
  const d = DEFAULT_PROFILE_LOOK;
  return {
    theme: pick(value.theme, PROFILE_THEMES, d.theme),
    hex: typeof value.hex === "string" && HEX_RE.test(value.hex) ? value.hex.toUpperCase() : d.hex,
    banner: pick(value.banner, PROFILE_BANNERS, d.banner),
    pageBg: pick(value.pageBg, PROFILE_PAGE_BACKGROUNDS, d.pageBg),
    card: pick(value.card, PROFILE_CARDS, d.card),
    corners: pick(value.corners, PROFILE_CORNERS, d.corners),
    photoShape: pick(value.photoShape, PROFILE_PHOTO_SHAPES, d.photoShape),
    ring: value.ring === true,
    font: pick(value.font, PROFILE_FONTS, d.font),
    align: pick(value.align, PROFILE_ALIGNS, d.align),
  };
}

const ids = (value: unknown, max: number): string[] => [...new Set((Array.isArray(value) ? value : []).filter(isPublicId))].slice(0, max);

/** One profile document, or null when it is not one we can show. */
export function profileFromDocument(doc: unknown): PublicProfile | null {
  if (!isDoc(doc) || typeof doc._id !== "string" || !USERNAME_RE.test(doc._id)) return null;
  const links = (Array.isArray(doc.links) ? doc.links : [])
    .filter(isDoc)
    .flatMap((l): ProfileLink[] => {
      const url = httpsUrl(l.url);
      return url ? [{ type: pick(l.type, PROFILE_LINK_TYPES, "other"), url }] : [];
    })
    .slice(0, 5);
  const buttonUrl = isDoc(doc.button) ? httpsUrl(doc.button.url) : null;
  const buttonLabel = isDoc(doc.button) ? text(doc.button.label, 20) : "";
  const stats = isDoc(doc.stats)
    ? {
        templates: count(doc.stats.templates),
        uses: doc.stats.uses === null ? null : count(doc.stats.uses),
        hearts: doc.stats.hearts === null ? null : count(doc.stats.hearts),
      }
    : null;
  const instagram = typeof doc.instagram === "string" && /^[A-Za-z0-9._]{1,30}$/.test(doc.instagram) ? doc.instagram : null;
  return {
    username: doc._id,
    displayName: text(doc.displayName, 40) || doc._id,
    photo: httpsUrl(doc.photo),
    banner: httpsUrl(doc.banner),
    blob: text(doc.blob, 64) || doc._id,
    bio: text(doc.bio, 160),
    instagram,
    tags: strings(doc.tags, 20, 3),
    links,
    button: buttonUrl && buttonLabel ? { label: buttonLabel, url: buttonUrl } : null,
    look: look(doc.look),
    layout: doc.layout === "list" ? "list" : "grid",
    sort: pick(doc.sort, ["top", "uses", "new"] as const, "top"),
    showUses: doc.showUses !== false,
    showHearts: doc.showHearts !== false,
    showHearted: doc.showHearted === true,
    since: typeof doc.since === "string" && /^\d{4}-\d{2}$/.test(doc.since) ? doc.since : null,
    stats,
    templates: ids(doc.templates, 200),
    pins: ids(doc.pins, 3),
    hearted: doc.showHearted === true ? ids(doc.hearted, 100) : [],
  };
}

/**
 * Where an old username now lives, or null. A document past its `expiresAt` is ignored (the API's
 * nightly sweep removes it; until then the name must not keep sending people on).
 */
export function redirectFromDocument(doc: unknown, now: Date): string | null {
  if (!isDoc(doc) || typeof doc.to !== "string" || !USERNAME_RE.test(doc.to)) return null;
  const expires = typeof doc.expiresAt === "string" ? Date.parse(doc.expiresAt) : NaN;
  if (Number.isNaN(expires) || expires <= now.getTime()) return null;
  return doc.to === doc._id ? null : doc.to;
}

/* ---------------------------------------------------------------- Atlas reads */

/** The part of a mongodb `Db` these reads use; the tests pass a fake. */
export interface TemplatesDb {
  collection(name: string): {
    findOne(filter: Record<string, unknown>, options?: Record<string, unknown>): Promise<unknown>;
    find(filter: Record<string, unknown>, options?: Record<string, unknown>): { toArray(): Promise<unknown[]> };
  };
}

const keep = <T>(list: Array<T | null>): T[] => list.filter((x): x is T => x !== null);

/** Every public template for the gallery (no step lists: cards need only the preview). */
export async function readGallery(db: TemplatesDb): Promise<PublicTemplate[]> {
  const docs = await db.collection(TEMPLATES_COLLECTION).find({}, { projection: { steps: 0 }, limit: GALLERY_MAX }).toArray();
  return keep(docs.map(templateFromDocument));
}

export async function readTemplate(db: TemplatesDb, publicId: string): Promise<PublicTemplate | null> {
  if (!isPublicId(publicId)) return null;
  return templateFromDocument(await db.collection(TEMPLATES_COLLECTION).findOne({ _id: publicId }));
}

/** The templates with these ids, in the order asked; missing or bad ones are left out. */
export async function readTemplatesByIds(db: TemplatesDb, wanted: readonly string[]): Promise<PublicTemplate[]> {
  const list = [...new Set(wanted.filter(isPublicId))].slice(0, PROFILE_TEMPLATES_MAX);
  if (!list.length) return [];
  const docs = await db.collection(TEMPLATES_COLLECTION).find({ _id: { $in: list } }, { limit: list.length }).toArray();
  const byId = new Map(keep(docs.map(templateFromDocument)).map((t) => [t.id, t]));
  return keep(list.map((id) => byId.get(id) ?? null));
}

export async function readProfile(db: TemplatesDb, username: string): Promise<PublicProfile | null> {
  if (!USERNAME_RE.test(username)) return null;
  return profileFromDocument(await db.collection(PROFILES_COLLECTION).findOne({ _id: username }));
}

/** The raw redirect document; `redirectFromDocument` decides with the current time (never cached). */
export async function readProfileRedirect(db: TemplatesDb, username: string): Promise<unknown> {
  if (!USERNAME_RE.test(username)) return null;
  return db.collection(PROFILE_REDIRECTS_COLLECTION).findOne({ _id: username });
}

/* ---------------------------------------------------------------- lists */

export type TemplateFilter = { kind?: "all" | TemplateKind; category?: string; q?: string };

export function filterTemplates(list: readonly PublicTemplate[], filter: TemplateFilter): PublicTemplate[] {
  const q = (filter.q ?? "").trim().toLowerCase();
  return list.filter((t) => {
    if (filter.kind && filter.kind !== "all" && t.kind !== filter.kind) return false;
    if (filter.category && filter.category !== "all" && t.category?.key !== filter.category) return false;
    if (!q) return true;
    return [t.name, t.description, ...t.tags, ...t.keywords, t.category?.label ?? ""].join(" ").toLowerCase().includes(q);
  });
}

/** Most hearted, Most used or Newest; ties by the admin's order, then name. */
export function sortTemplates(list: readonly PublicTemplate[], sort: TemplateSort, opts: { featuredFirst?: boolean; pinned?: readonly string[] } = {}): PublicTemplate[] {
  const pins = opts.pinned ?? [];
  const pinRank = (t: PublicTemplate) => (pins.includes(t.id) ? pins.indexOf(t.id) : pins.length);
  const by = (a: PublicTemplate, b: PublicTemplate) =>
    sort === "top" ? b.hearts - a.hearts : sort === "uses" ? b.uses - a.uses : Date.parse(b.createdAt || "0") - Date.parse(a.createdAt || "0");
  return [...list].sort(
    (a, b) =>
      pinRank(a) - pinRank(b) ||
      (opts.featuredFirst ? Number(b.featured) - Number(a.featured) : 0) ||
      by(a, b) ||
      a.order - b.order ||
      a.name.localeCompare(b.name),
  );
}

/** The gallery's category chips: categories that have at least one template, by label. */
export function galleryCategories(list: readonly PublicTemplate[]): Array<{ key: string; label: string }> {
  const seen = new Map<string, string>();
  for (const t of list) if (t.category && !seen.has(t.category.key)) seen.set(t.category.key, t.category.label);
  return [...seen].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label));
}

/* ---------------------------------------------------------------- copy helpers */

export const kindLabel = (k: TemplateKind) => (k === "chatbot" ? "Chatbot" : "Auto DM");
export const kindPlural = (k: TemplateKind) => (k === "chatbot" ? "Chatbots" : "Auto DMs");

/** 1240 -> "1.2k" (the previews' format). */
export const formatCount = (n: number): string => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n));

export function creditText(c: Credit): string {
  if (c.type === "liffio") return "Liffio";
  if (c.type === "creator") return `@${c.username}`;
  return "A Liffio creator";
}

/** "Updated today", "Updated 1 day ago", "Updated 12 days ago". */
export function updatedAgo(iso: string, now: Date): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "Updated recently";
  const days = Math.max(0, Math.floor((now.getTime() - t) / 86_400_000));
  return days === 0 ? "Updated today" : `Updated ${days} ${days === 1 ? "day" : "days"} ago`;
}

/** "2026-09" -> "Sep 2026". */
export function sinceLabel(since: string | null): string | null {
  if (!since) return null;
  const [y, m] = since.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return m >= 1 && m <= 12 ? `${months[m - 1]} ${y}` : null;
}

/**
 * Template text as the phone mock shows it: merge fields filled with a sample person, slots named.
 * The result is rendered as text, never as HTML.
 */
export function previewText(raw: string, t: Pick<PublicTemplate, "keywords" | "slots">): string {
  return raw.replace(/\{\{\s*([^{}|]+?)\s*(?:\|([^{}]*))?\}\}/g, (_m, field: string, fallback?: string) => {
    const f = field.trim();
    if (f === "first_name" || f === "name") return "Riya";
    if (f === "username") return "riya";
    if (f === "keyword") return (t.keywords[0] ?? "link").toUpperCase();
    if (f.startsWith("slot:")) {
      const slot = t.slots.find((s) => s.id === f.slice(5));
      return slot?.label ? `[${slot.label}]` : "[your link]";
    }
    return (fallback ?? "").trim();
  });
}

/** Lucide icon name, tile colour and fallback title for each step type. */
export const STEP_META: Record<string, { icon: string; colour: string; label: string }> = {
  message: { icon: "message-square-text", colour: "#F5184C", label: "Message" },
  question: { icon: "circle-help", colour: "#F5184C", label: "Ask a question" },
  follow_gate: { icon: "user-plus", colour: "#F5184C", label: "Ask to follow" },
  handover: { icon: "headset", colour: "#F5184C", label: "Hand to a person" },
  sell: { icon: "shopping-bag", colour: "#0F74C5", label: "Sell a product" },
  send_file: { icon: "file-text", colour: "#0F74C5", label: "Send a file" },
  file: { icon: "file-text", colour: "#0F74C5", label: "Send a file" },
  audio: { icon: "mic", colour: "#0F74C5", label: "Send an audio message" },
  lead_form: { icon: "clipboard-list", colour: "#0F74C5", label: "Collect details" },
  comment: { icon: "message-circle", colour: "#6B5E59", label: "Comment keyword" },
  start_chatbot: { icon: "bot", colour: "#6B5E59", label: "Start a chatbot" },
  webhook: { icon: "webhook", colour: "#6B5E59", label: "Send to your webhook" },
  notify: { icon: "bell", colour: "#6B5E59", label: "Notify your team" },
  condition: { icon: "git-branch", colour: "#AD36A7", label: "Check a condition" },
  split: { icon: "split", colour: "#AD36A7", label: "Split" },
  step: { icon: "circle-dot", colour: "#6B5E59", label: "Step" },
};
export const stepMeta = (type: string) => STEP_META[type] ?? STEP_META.step;

/**
 * The steps "How it works" lists. An Auto DM document whose flow carries no step list still gets
 * its comment trigger from the keywords, so the page never shows an empty flow.
 */
export function displaySteps(t: Pick<PublicTemplate, "kind" | "steps" | "keywords">): PublicStep[] {
  if (t.steps.length || t.kind !== "autodm") return t.steps;
  const kw = t.keywords[0];
  return [
    { type: "comment", title: "Comment keyword", text: kw ? `They comment ${kw.toUpperCase()}` : "They comment on your post", buttons: [] },
    { type: "message", title: "DM", text: "Sends your DM", buttons: [] },
  ];
}

/** Lines for a card's chat strip and the phone mock (first `max` with text). */
export function previewLines(t: Pick<PublicTemplate, "kind" | "steps" | "keywords" | "slots" | "preview">, max: number): Array<{ me: boolean; text: string }> {
  const lines: Array<{ me: boolean; text: string }> = [];
  if (t.kind === "autodm" && t.keywords[0]) lines.push({ me: true, text: t.keywords[0].toUpperCase() });
  for (const p of t.preview) lines.push({ me: false, text: previewText(p, t) });
  if (lines.length === (t.kind === "autodm" && t.keywords[0] ? 1 : 0)) {
    for (const s of displaySteps(t)) if (s.type !== "comment") lines.push({ me: false, text: previewText(s.text || s.title, t) });
  }
  return lines.filter((l) => l.text).slice(0, max);
}

/** The short "Pick yours" line under each slot. */
export const SLOT_META: Record<string, { icon: string; hint: string }> = {
  post: { icon: "image", hint: "Pick a post" },
  product: { icon: "shopping-bag", hint: "Pick a product" },
  file: { icon: "file-text", hint: "Pick a file" },
  audio: { icon: "mic", hint: "Pick an audio" },
  link: { icon: "link", hint: "Add your link" },
  chatbot: { icon: "bot", hint: "Pick a chatbot" },
  webhook: { icon: "webhook", hint: "Add your webhook" },
};
export const slotMeta = (type: string) => SLOT_META[type] ?? SLOT_META.link;

/** "Free guide for email" + "Copy it into..." with one full stop between them. */
export function withSentence(description: string, sentence: string): string {
  const d = description.trim();
  if (!d) return sentence;
  return /[.!?]$/.test(d) ? `${d} ${sentence}` : `${d}. ${sentence}`;
}

/* ---------------------------------------------------------------- the viewer island */

/** The API call the island makes after load (Backend `api/routes/publicTemplates.ts`). */
export function viewerUrl(apiOrigin: string, publicIds: readonly string[], profile: string | null): string {
  const url = new URL("/api/v1/template-viewer", apiOrigin);
  const list = [...new Set(publicIds.filter(isPublicId))].slice(0, 60);
  if (list.length) url.searchParams.set("ids", list.join(","));
  if (profile && USERNAME_RE.test(profile)) url.searchParams.set("profile", profile);
  return url.toString();
}

export type ViewerData = { heartedIds: string[]; ownTemplateIds: string[]; ownsProfile: boolean };
export const EMPTY_VIEWER: ViewerData = { heartedIds: [], ownTemplateIds: [], ownsProfile: false };

/** Anything but a well-formed 200 is "nothing known": the page behaves as logged out. */
export function parseViewerResponse(status: number, body: unknown): ViewerData {
  if (status !== 200 || !isDoc(body) || !isDoc(body.data)) return EMPTY_VIEWER;
  const d = body.data;
  return {
    heartedIds: ids(d.heartedIds, 300),
    ownTemplateIds: ids(d.ownTemplateIds, 300),
    ownsProfile: d.ownsProfile === true,
  };
}

/** Report reasons the API takes (`TEMPLATE_REPORT_REASONS`), with the words people see. */
export const REPORT_REASONS: ReadonlyArray<{ value: string; label: string; templatesOnly?: boolean }> = [
  { value: "SCAM", label: "Scam or fraud" },
  { value: "HARMFUL_LINK", label: "Harmful or fake link" },
  { value: "IMPERSONATION", label: "Pretending to be someone else" },
  { value: "COPIED", label: "Copied from someone else", templatesOnly: true },
  { value: "HATE_OR_VIOLENCE", label: "Hate or violence" },
  { value: "ADULT", label: "Adult content" },
  { value: "OTHER", label: "Something else" },
];
export const REPORT_NOTE_MAX = 300;

/** The body for `POST /api/v1/public/template-reports`; null when the reason isn't one we offer. */
export function reportBody(target: { publicId: string } | { username: string }, reason: string, note: string): Record<string, string> | null {
  if (!REPORT_REASONS.some((r) => r.value === reason)) return null;
  const trimmed = note.trim().slice(0, REPORT_NOTE_MAX);
  return { ...target, reason, ...(trimmed ? { note: trimmed } : {}) };
}

/* ---------------------------------------------------------------- revalidation */

/**
 * What one revalidate call should refresh for template and profile pages. The publisher sends
 * `/templates`, `/t/{id}`, `/@{name}` and `/u/{name}`; `/@name` is a rewrite, so the real route
 * `/u/name` is what gets marked. Other paths pass through untouched.
 */
export function templateRevalidation(paths: readonly string[]): { paths: string[]; tags: string[] } {
  const outPaths = new Set<string>();
  const tags = new Set<string>();
  for (const path of paths) {
    const profile = /^\/(?:@|u\/)([^/?#]+)\/?$/.exec(path);
    if (profile) {
      const name = normaliseUsername(profile[1]);
      if (!name) continue;
      tags.add(profileTag(name));
      outPaths.add(`/u/${name}`);
      continue;
    }
    if (path === "/templates" || path === "/templates/") {
      tags.add(TEMPLATES_CACHE_TAG);
      outPaths.add("/templates");
      continue;
    }
    const tpl = /^\/t\/([^/?#]+)\/?$/.exec(path);
    if (tpl) {
      tags.add(TEMPLATES_CACHE_TAG);
      if (isPublicId(tpl[1])) {
        tags.add(templateTag(tpl[1]));
        outPaths.add(`/t/${tpl[1]}`);
      }
      continue;
    }
    outPaths.add(path);
  }
  return { paths: [...outPaths], tags: [...tags] };
}

/* ---------------------------------------------------------------- reserved names */

/**
 * Top-level liffio.com paths that look like usernames. The API's `RESERVED_USERNAMES` must hold
 * every one (`test/templates-reserved.test.ts` checks this list against `src/app` and `public`).
 */
export const MARKETING_TOP_LEVEL_NAMES: readonly string[] = [
  // pages and route groups
  "about", "affiliate", "api", "auth", "blog", "claim", "compare", "features", "help", "login", "oauth", "onboarding",
  "partners", "pricing", "redeem", "register", "t", "templates", "u", "vs",
  // redirects in next.config.ts
  "signup", "terms", "tos", "privacy", "cookies", "refund",
  // metadata routes and rewrites
  "robots.txt", "sitemap.xml", "favicon.ico", "icon.png",
  // public/
  "file.svg", "globe.svg", "icons", "llms.txt", "logo", "next.svg", "og", "screenshots", "vercel.svg", "window.svg",
];
