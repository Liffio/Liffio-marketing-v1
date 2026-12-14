import test from "node:test";
import assert from "node:assert/strict";

import {
  displaySteps,
  filterTemplates,
  galleryCategories,
  normaliseUsername,
  parseViewerResponse,
  previewLines,
  previewText,
  profileFromDocument,
  readGallery,
  readProfile,
  readProfileRedirect,
  readTemplate,
  readTemplatesByIds,
  redirectFromDocument,
  reportBody,
  sinceLabel,
  sortTemplates,
  templateFromDocument,
  updatedAgo,
  viewerUrl,
  withSentence,
  type PublicTemplate,
  type TemplatesDb,
} from "@/lib/templates-store";

/*
  The liffio.com side of 12.9. Atlas is never contacted: every read goes through a fake `TemplatesDb`
  that records the queries and answers from in-memory documents.
*/

const tplDoc = (over: Record<string, unknown> = {}) => ({
  _id: "free-guide-k7f2x9",
  contentHash: "x",
  publicId: "free-guide-k7f2x9",
  kind: "chatbot",
  source: "community",
  name: "Free guide for email",
  description: "Checks they follow, asks for an email, then sends the PDF.",
  icon: "📩",
  colour: "#e6f1fa",
  category: { key: "creators", label: "Creators" },
  tags: ["guide", "email"],
  keywords: ["guide"],
  featured: false,
  order: 2,
  credit: { type: "creator", username: "inoblitz" },
  uses: 88,
  hearts: 61,
  version: 3,
  stepCount: 4,
  steps: [
    { type: "message", title: "Hello", text: "Hi {{first_name|there}}! Here: {{slot:link_1}}", buttons: ["Get it"] },
    { type: "webhook", title: "Send to CRM", text: "", buttons: [] },
  ],
  preview: ["Hi {{first_name}}!", "Where should I send it?"],
  slots: [{ id: "link_1", type: "link", label: "Your guide link" }],
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-10T10:00:00.000Z",
  ...over,
});

const profileDoc = (over: Record<string, unknown> = {}) => ({
  _id: "inoblitz",
  displayName: "Inoblitz",
  photo: null,
  banner: null,
  blob: "abc123",
  bio: "Building Instagram DM flows",
  instagram: "mensarena._",
  tags: ["Creators"],
  links: [{ type: "web", url: "https://inoblitz.com" }],
  button: { label: "Work with me", url: "https://inoblitz.com/contact" },
  look: { theme: "ocean", hex: "#0F74C5", banner: "waves", pageBg: "tint", card: "dark", corners: "soft", photoShape: "square", ring: true, font: "mono", align: "left", show: {} },
  layout: "list",
  sort: "uses",
  showUses: true,
  showHearts: false,
  showHearted: true,
  since: "2026-09",
  stats: { templates: 2, uses: 10, hearts: null },
  templates: ["free-guide-k7f2x9", "book-a-call-a1b2c3"],
  pins: ["book-a-call-a1b2c3"],
  hearted: ["yoga-challenge-z9y8x7"],
  ...over,
});

function fakeDb(collections: Record<string, Array<Record<string, unknown>>>) {
  const calls: Array<{ collection: string; op: string; filter: Record<string, unknown>; options?: Record<string, unknown> }> = [];
  const match = (doc: Record<string, unknown>, filter: Record<string, unknown>) => {
    const id = filter._id as unknown;
    if (id === undefined) return true;
    if (id && typeof id === "object" && "$in" in (id as object)) return ((id as { $in: unknown[] }).$in).includes(doc._id);
    return doc._id === id;
  };
  const db: TemplatesDb = {
    collection(name) {
      const docs = collections[name] ?? [];
      return {
        findOne: async (filter, options) => {
          calls.push({ collection: name, op: "findOne", filter, options });
          return docs.find((d) => match(d, filter)) ?? null;
        },
        find: (filter, options) => {
          calls.push({ collection: name, op: "find", filter, options });
          return { toArray: async () => docs.filter((d) => match(d, filter)) };
        },
      };
    },
  };
  return { db, calls };
}

/* ---------------------------------------------------------------- readers */

test("a good template document reads with every field", () => {
  const t = templateFromDocument(tplDoc());
  assert.ok(t);
  assert.equal(t.id, "free-guide-k7f2x9");
  assert.equal(t.colour, "#E6F1FA");
  assert.deepEqual(t.credit, { type: "creator", username: "inoblitz" });
  assert.equal(t.steps[0].buttons[0], "Get it");
  assert.equal(t.updatedAt, "2026-12-10T10:00:00.000Z");
});

test("template documents with bad shapes are rejected or cleaned, never trusted", () => {
  assert.equal(templateFromDocument(null), null);
  assert.equal(templateFromDocument([]), null);
  assert.equal(templateFromDocument(tplDoc({ _id: "../etc" })), null);
  assert.equal(templateFromDocument(tplDoc({ _id: "1b4e28ba-2fa1-41d2-883f-0016d3cca427" })), null, "a row id is not a public id");
  assert.equal(templateFromDocument(tplDoc({ kind: "automation" })), null);
  assert.equal(templateFromDocument(tplDoc({ name: 5 })), null);
  assert.equal(templateFromDocument(tplDoc({ name: "   " })), null);

  const t = templateFromDocument(
    tplDoc({
      colour: "red; background:url(https://evil.example/x)",
      uses: -5,
      hearts: "lots",
      credit: { type: "creator", username: "Not Valid!" },
      tags: ["ok", 3, null, "x".repeat(50)],
      steps: [{ type: "<script>", title: 7, text: "a\u0000b", buttons: [{ label: "x" }, "fine"] }, "junk"],
      slots: [{ id: "BAD ID", type: "link", label: "x" }, { id: "post_1", type: "post", label: "Your post" }],
      email: "someone@example.com",
      workspaceId: "ws_1",
    }),
  );
  assert.ok(t);
  assert.equal(t.colour, "#F3EEE8");
  assert.equal(t.uses, 0);
  assert.equal(t.hearts, 0);
  assert.deepEqual(t.credit, { type: "anonymous" });
  assert.deepEqual(t.tags, ["ok", "x".repeat(24)]);
  assert.deepEqual(t.steps, [{ type: "step", title: "", text: "ab", buttons: ["fine"] }]);
  assert.deepEqual(t.slots, [{ id: "post_1", type: "post", label: "Your post" }]);
  assert.equal("email" in t, false);
  assert.equal("workspaceId" in t, false);
});

test("Liffio-made templates always credit Liffio", () => {
  const t = templateFromDocument(tplDoc({ source: "liffio", credit: { type: "creator", username: "someone" } }));
  assert.deepEqual(t?.credit, { type: "liffio" });
});

test("a profile document reads its look, links and lists", () => {
  const p = profileFromDocument(profileDoc());
  assert.ok(p);
  assert.equal(p.look.theme, "ocean");
  assert.equal(p.look.card, "dark");
  assert.equal(p.look.ring, true);
  assert.equal(p.layout, "list");
  assert.equal(p.sort, "uses");
  assert.deepEqual(p.stats, { templates: 2, uses: 10, hearts: null });
  assert.deepEqual(p.hearted, ["yoga-challenge-z9y8x7"]);
  assert.equal(p.button?.url, "https://inoblitz.com/contact");
});

test("profile documents drop unsafe links, images and look values", () => {
  const p = profileFromDocument(
    profileDoc({
      photo: "http://insecure.example/a.png",
      banner: "javascript:alert(1)",
      links: [
        { type: "web", url: "javascript:alert(1)" },
        { type: "ig", url: "https://user:pw@evil.example" },
        { type: "evil", url: "https://ok.example/a b" },
      ],
      button: { label: "Go", url: "data:text/html,x" },
      look: { theme: "neon", card: "<b>", hex: "red" },
      instagram: "bad handle!",
      showHearted: false,
    }),
  );
  assert.ok(p);
  assert.equal(p.photo, null);
  assert.equal(p.banner, null);
  assert.deepEqual(p.links, [{ type: "other", url: "https://ok.example/a%20b" }]);
  assert.equal(p.button, null);
  assert.equal(p.look.theme, "sunset");
  assert.equal(p.look.card, "white");
  assert.equal(p.look.hex, "#F5184C");
  assert.equal(p.instagram, null);
  assert.deepEqual(p.hearted, [], "hearted hidden when the owner turned it off");
  assert.equal(profileFromDocument(profileDoc({ _id: "Bad Name" })), null);
  assert.equal(profileFromDocument(profileDoc({ _id: "admin..x" })), null);
});

test("redirects past expiresAt are ignored", () => {
  const now = new Date("2026-12-14T00:00:00Z");
  assert.equal(redirectFromDocument({ _id: "old", to: "newname", expiresAt: "2026-12-20T00:00:00Z" }, now), "newname");
  assert.equal(redirectFromDocument({ _id: "old", to: "newname", expiresAt: "2026-12-13T23:59:59Z" }, now), null);
  assert.equal(redirectFromDocument({ _id: "old", to: "newname" }, now), null);
  assert.equal(redirectFromDocument({ _id: "old", to: "//evil.example", expiresAt: "2027-01-01T00:00:00Z" }, now), null);
  assert.equal(redirectFromDocument({ _id: "same", to: "same", expiresAt: "2027-01-01T00:00:00Z" }, now), null);
  assert.equal(redirectFromDocument(null, now), null);
});

test("usernames from the address are normalised or refused", () => {
  assert.equal(normaliseUsername("Inoblitz"), "inoblitz");
  assert.equal(normaliseUsername("%40inoblitz"), "inoblitz");
  assert.equal(normaliseUsername("@yoga.with_meera"), "yoga.with_meera");
  assert.equal(normaliseUsername(".dot"), null);
  assert.equal(normaliseUsername("a..b"), null);
  assert.equal(normaliseUsername("x"), null);
  assert.equal(normaliseUsername("has-dash"), null);
  assert.equal(normaliseUsername("%E0%A4%A"), null);
  assert.equal(normaliseUsername(undefined), null);
});

/* ---------------------------------------------------------------- Atlas reads, mocked */

test("gallery read: one find on templates without step lists, bad documents skipped", async () => {
  const { db, calls } = fakeDb({ templates: [tplDoc(), { _id: "broken" }, tplDoc({ _id: "other-one-aaaaaa", kind: "autodm" })] });
  const list = await readGallery(db);
  assert.deepEqual(list.map((t) => t.id), ["free-guide-k7f2x9", "other-one-aaaaaa"]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].collection, "templates");
  assert.deepEqual(calls[0].options?.projection, { steps: 0 });
});

test("template read: bad ids never reach Atlas", async () => {
  const { db, calls } = fakeDb({ templates: [tplDoc()] });
  assert.equal(await readTemplate(db, "../../x"), null);
  assert.equal(await readTemplate(db, "1b4e28ba-2fa1-41d2-883f-0016d3cca427"), null);
  assert.equal(calls.length, 0);
  assert.equal((await readTemplate(db, "free-guide-k7f2x9"))?.name, "Free guide for email");
  assert.deepEqual(calls[0].filter, { _id: "free-guide-k7f2x9" });
});

test("templates by ids keep the asked order and drop missing ones", async () => {
  const { db, calls } = fakeDb({ templates: [tplDoc(), tplDoc({ _id: "book-a-call-a1b2c3", name: "Book a call" })] });
  const list = await readTemplatesByIds(db, ["book-a-call-a1b2c3", "gone-zzzzzz", "free-guide-k7f2x9", "BAD!"]);
  assert.deepEqual(list.map((t) => t.id), ["book-a-call-a1b2c3", "free-guide-k7f2x9"]);
  assert.deepEqual(calls[0].filter, { _id: { $in: ["book-a-call-a1b2c3", "gone-zzzzzz", "free-guide-k7f2x9"] } });
  assert.deepEqual(await readTemplatesByIds(db, []), []);
  assert.equal(calls.length, 1, "an empty list makes no call");
});

test("profile and redirect reads look up by username only", async () => {
  const { db, calls } = fakeDb({ profiles: [profileDoc()], profile_redirects: [{ _id: "oldname", to: "inoblitz", expiresAt: "2099-01-01T00:00:00Z" }] });
  assert.equal((await readProfile(db, "inoblitz"))?.displayName, "Inoblitz");
  assert.equal(await readProfile(db, "nobody"), null);
  assert.equal(await readProfile(db, "Bad Name"), null);
  assert.equal(redirectFromDocument(await readProfileRedirect(db, "oldname"), new Date()), "inoblitz");
  assert.deepEqual(
    calls.map((c) => [c.collection, c.filter]),
    [
      ["profiles", { _id: "inoblitz" }],
      ["profiles", { _id: "nobody" }],
      ["profile_redirects", { _id: "oldname" }],
    ],
  );
});

/* ---------------------------------------------------------------- lists and copy */

const make = (over: Partial<PublicTemplate>): PublicTemplate => ({ ...(templateFromDocument(tplDoc()) as PublicTemplate), ...over });

test("filter by kind, category and words in name, tags or keywords", () => {
  const list = [
    make({ id: "a-aaaaaa", name: "Sell a course", kind: "chatbot", category: { key: "shop", label: "Shop" }, tags: [] }),
    make({ id: "b-bbbbbb", name: "Comment for a freebie", kind: "autodm", tags: ["gift"], keywords: ["free"] }),
  ];
  assert.deepEqual(filterTemplates(list, { kind: "autodm" }).map((t) => t.id), ["b-bbbbbb"]);
  assert.deepEqual(filterTemplates(list, { category: "shop" }).map((t) => t.id), ["a-aaaaaa"]);
  assert.deepEqual(filterTemplates(list, { q: "GIFT" }).map((t) => t.id), ["b-bbbbbb"]);
  assert.deepEqual(filterTemplates(list, { q: "free" }).map((t) => t.id), ["b-bbbbbb"]);
  assert.deepEqual(galleryCategories(list), [
    { key: "creators", label: "Creators" },
    { key: "shop", label: "Shop" },
  ]);
});

test("sorts: Most hearted, Most used, Newest; featured first in the gallery; pins first on a profile", () => {
  const list = [
    make({ id: "a-aaaaaa", name: "A", hearts: 5, uses: 50, createdAt: "2026-01-01T00:00:00.000Z" }),
    make({ id: "b-bbbbbb", name: "B", hearts: 9, uses: 10, createdAt: "2026-03-01T00:00:00.000Z" }),
    make({ id: "c-cccccc", name: "C", hearts: 1, uses: 20, createdAt: "2026-02-01T00:00:00.000Z", featured: true }),
  ];
  assert.deepEqual(sortTemplates(list, "top").map((t) => t.name), ["B", "A", "C"]);
  assert.deepEqual(sortTemplates(list, "uses").map((t) => t.name), ["A", "C", "B"]);
  assert.deepEqual(sortTemplates(list, "new").map((t) => t.name), ["B", "C", "A"]);
  assert.deepEqual(sortTemplates(list, "top", { featuredFirst: true }).map((t) => t.name), ["C", "B", "A"]);
  assert.deepEqual(sortTemplates(list, "top", { pinned: ["a-aaaaaa"] }).map((t) => t.name), ["A", "B", "C"]);
});

test("preview text fills merge fields and names slots, as text", () => {
  const t = { keywords: ["guide"], slots: [{ id: "link_1", type: "link", label: "Your guide link" }] };
  assert.equal(previewText("Hi {{first_name}}! {{ name }} {{username}}", t), "Hi Riya! Riya riya");
  assert.equal(previewText("Comment {{keyword}} for {{slot:link_1}} or {{slot:nope}}", t), "Comment GUIDE for [Your guide link] or [your link]");
  assert.equal(previewText("Your answer: {{answer.email|not given}} {{unknown}}", t), "Your answer: not given ");
  assert.equal(previewText("<script>x</script>", t), "<script>x</script>", "never turned into markup here; React escapes it");
});

test("an Auto DM with no step list still shows its comment trigger and a chat strip", () => {
  const t = make({ kind: "autodm", steps: [], preview: [], keywords: ["link"] });
  assert.deepEqual(displaySteps(t).map((s) => s.type), ["comment", "message"]);
  assert.deepEqual(previewLines(t, 3), [
    { me: true, text: "LINK" },
    { me: false, text: "Sends your DM" },
  ]);
  const c = make({});
  assert.deepEqual(previewLines(c, 3), [{ me: false, text: "Hi Riya!" }, { me: false, text: "Where should I send it?" }]);
});

test("small copy helpers", () => {
  const now = new Date("2026-12-14T12:00:00Z");
  assert.equal(updatedAgo("2026-12-14T01:00:00Z", now), "Updated today");
  assert.equal(updatedAgo("2026-12-13T01:00:00Z", now), "Updated 1 day ago");
  assert.equal(updatedAgo("2026-12-02T12:00:00Z", now), "Updated 12 days ago");
  assert.equal(sinceLabel("2026-09"), "Sep 2026");
  assert.equal(sinceLabel(null), null);
  assert.equal(withSentence("Sends the PDF.", "Copy it."), "Sends the PDF. Copy it.");
  assert.equal(withSentence("Sends the PDF", "Copy it."), "Sends the PDF. Copy it.");
  assert.equal(withSentence("", "Copy it."), "Copy it.");
});

/* ---------------------------------------------------------------- the island */

test("viewer call: only valid ids and username go in the URL", () => {
  const url = new URL(viewerUrl("https://api.liffio.com", ["free-guide-k7f2x9", "<x>", "free-guide-k7f2x9"], "inoblitz"));
  assert.equal(url.pathname, "/api/v1/template-viewer");
  assert.equal(url.searchParams.get("ids"), "free-guide-k7f2x9");
  assert.equal(url.searchParams.get("profile"), "inoblitz");
  assert.equal(new URL(viewerUrl("https://api.liffio.com", [], "Bad Name")).search, "");
});

test("viewer answer: anything but a clean 200 is logged-out behaviour", () => {
  const good = { data: { heartedIds: ["free-guide-k7f2x9", 5], ownTemplateIds: [], ownsProfile: true } };
  assert.deepEqual(parseViewerResponse(200, good), { heartedIds: ["free-guide-k7f2x9"], ownTemplateIds: [], ownsProfile: true });
  for (const [status, body] of [[401, good], [500, good], [200, null], [200, "<html>"], [200, { data: [] }]] as const) {
    assert.deepEqual(parseViewerResponse(status, body), { heartedIds: [], ownTemplateIds: [], ownsProfile: false });
  }
  assert.equal(parseViewerResponse(200, { data: { ownsProfile: "yes" } }).ownsProfile, false);
});

test("report body: known reasons only, note trimmed and capped", () => {
  assert.equal(reportBody({ publicId: "free-guide-k7f2x9" }, "NOT_A_REASON", ""), null);
  assert.deepEqual(reportBody({ username: "inoblitz" }, "IMPERSONATION", "  "), { username: "inoblitz", reason: "IMPERSONATION" });
  const body = reportBody({ publicId: "free-guide-k7f2x9" }, "COPIED", "x".repeat(400));
  assert.equal(body?.note.length, 300);
});
