import test from "node:test";
import assert from "node:assert/strict";

import { handleRevalidate } from "@/lib/revalidate-handler";
import { templateRevalidation } from "@/lib/templates-store";

/*
  The publisher (Backend services/templates/publicDoc.ts templatePaths/profilePaths) sends
  /templates, /t/{id}, /@{name} and /u/{name}. The handler must accept them, expire the data tags
  and mark the real routes (/@name is a rewrite of /u/name).
*/

const SECRET = "s3cret-revalidate";

async function call(body: unknown) {
  const calls = { tags: [] as string[], paths: [] as string[], pricing: 0 };
  const res = await handleRevalidate(new Request(`https://liffio.com/api/revalidate?secret=${SECRET}`, { method: "POST", body: JSON.stringify(body) }), {
    secret: SECRET,
    expirePricing: () => void (calls.pricing += 1),
    revalidatePath: (p) => void calls.paths.push(p),
    expireTag: (t) => void calls.tags.push(t),
    log: () => {},
  });
  return { status: res.status, body: (await res.json()) as Record<string, unknown>, calls };
}

test("a template change: gallery, template page and the creator's profile", async () => {
  const res = await call({ paths: ["/templates", "/t/free-guide-k7f2x9", "/@inoblitz", "/u/inoblitz"] });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.paths, ["/templates", "/t/free-guide-k7f2x9", "/@inoblitz", "/u/inoblitz"]);
  assert.deepEqual(res.calls.paths, ["/templates", "/t/free-guide-k7f2x9", "/u/inoblitz"]);
  assert.deepEqual(res.calls.tags.sort(), ["profile:inoblitz", "template:free-guide-k7f2x9", "templates"]);
});

test("a profile change alone expires only that profile", async () => {
  const res = await call({ paths: ["/@Yoga.With_Meera"] });
  assert.equal(res.status, 200);
  assert.deepEqual(res.calls.paths, ["/u/yoga.with_meera"]);
  assert.deepEqual(res.calls.tags, ["profile:yoga.with_meera"]);
});

test("pricing and help calls behave as before (no template tags)", async () => {
  const res = await call({ paths: ["/pricing", "/"] });
  assert.deepEqual(res.calls.paths, ["/pricing", "/"]);
  assert.deepEqual(res.calls.tags, []);
  assert.equal(res.calls.pricing, 1);
});

test("odd template paths never mark junk routes", () => {
  assert.deepEqual(templateRevalidation(["/@bad name", "/@..x", "/t/<x>", "/u/"]), { paths: ["/u/"], tags: ["templates"] });
  assert.deepEqual(templateRevalidation(["/templates/"]), { paths: ["/templates"], tags: ["templates"] });
});

test("a malformed body is still refused", async () => {
  const res = await call({ paths: ["no-slash"] });
  assert.equal(res.status, 400);
});
