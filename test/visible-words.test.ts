import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

// PF.13 (Shivam, 26 Dec): text people see on the site carries no em dash and
// never the word "automation", "automations" or "automate". The feature is
// "Auto DM". Code comments, identifiers, keys, routes and slugs are not text
// people see, so they are left out of the scan.
//
// Exceptions, each with its reason:
// - SEO landing pages keep "automation" for search until the marketing refresh
//   after the build (Shivam, 22 Dec, item 23.10a).
// - The blog is an SEO page too: titles, meta and target keywords keep
//   "automation" (Shivam, 26 Dec, PF.13 call 1).
// - Legal pages change only through Shivam's legal check in HUMAN-STEPS, so
//   their text stays exactly as written, em dashes included (PF.13 call 2).

const root = path.resolve(import.meta.dirname, "..");
const src = path.join(root, "src");

const SEO_PAGES = [
  "src/app/instagram-automation-for-agencies/",
  "src/app/instagram-comment-to-dm/",
  "src/app/is-instagram-dm-automation-safe/",
  "src/app/vs/",
  "src/app/chatfuel-alternative/",
  "src/app/senddm-alternative/",
  "src/app/manychat-alternative/",
  "src/config/comparisons.config.ts",
  // Blog: list page, post pages and the posts themselves (SEO, PF.13 call 1).
  "src/app/blog/",
  "src/lib/blog/",
  // Legal: the policy markdown and every legal page (legal check only, PF.13 call 2).
  "src/content/legal/",
  "src/lib/legal/",
  "src/app/acceptable-use-policy/",
  "src/app/affiliate-policy/",
  "src/app/cookie-policy/",
  "src/app/creators-policy/",
  "src/app/privacy-policy/",
  "src/app/refund-policy/",
  "src/app/shipping-delivery-policy/",
  "src/app/terms-of-service/",
];

// Object properties that belong to an exception page but live in a shared file:
// the blog's meta title and description in seo.config.ts (SEO, PF.13 call 1).
const EXEMPT_PROPS: Record<string, string[]> = {
  "src/config/seo.config.ts": ["blog"],
};

function inExemptProp(node: ts.Node, rel: string): boolean {
  const names = EXEMPT_PROPS[rel];
  if (!names) return false;
  for (let cur: ts.Node | undefined = node.parent; cur; cur = cur.parent) {
    if (ts.isPropertyAssignment(cur) && names.includes(nameOf(cur.name as ts.Node) ?? "")) return true;
  }
  return false;
}

// Property, attribute and variable names whose values are never copy.
const NOT_COPY = new Set([
  "id", "href", "slug", "path", "pathname", "url", "src", "key", "className",
  "canonical", "rel", "type", "as", "target", "method", "event", "eventName",
  "category_id", "testId", "data-testid", "htmlFor", "role", "fill", "stroke",
]);
const NOT_COPY_NAME = /keywords?$/i;

const BANNED_WORD = /\bautomat(?:ions?|es?)\b/i;
// Built from char codes so scripts/check-dashes.mjs does not flag this file.
const DASH = String.fromCharCode(0x2014);
const EM_DASH = new RegExp([DASH, "&m" + "dash;", "&#" + "8212;", "&#x" + "2014;"].join("|"), "i");

/** Lowercase single tokens are keys, ids, slugs or routes, not copy. */
const looksLikeCode = (s: string) => /^[a-z0-9_.:/#?=&@-]*$/.test(s.trim());

/** Drop routes, link targets and slug-like compounds before looking for the word. */
function visiblePart(text: string): string {
  return text
    .replace(/\]\([^)]*\)/g, "]")
    .replace(/\S*\/\S*/g, " ")
    .replace(/\b[\w]+(?:-[\w]+)+\b/g, (m) => (/automat/i.test(m) ? " " : m));
}

type Finding = { file: string; line: number; text: string; why: string };

function judge(file: string, line: number, raw: string, out: Finding[]) {
  if (!raw.trim() || looksLikeCode(raw)) return;
  const text = visiblePart(raw);
  if (EM_DASH.test(raw)) out.push({ file, line, text: raw.trim(), why: "em dash" });
  if (BANNED_WORD.test(text)) out.push({ file, line, text: raw.trim(), why: "automation word" });
}

function nameOf(node: ts.Node | undefined): string | undefined {
  if (!node) return undefined;
  if (ts.isIdentifier(node) || ts.isStringLiteral(node) || ts.isPrivateIdentifier(node)) return node.text;
  if (ts.isJsxNamespacedName?.(node)) return `${node.namespace.text}:${node.name.text}`;
  return undefined;
}

function skipByContext(node: ts.Node): boolean {
  for (let cur: ts.Node | undefined = node.parent, depth = 0; cur && depth < 6; cur = cur.parent, depth++) {
    if (ts.isImportDeclaration(cur) || ts.isExportDeclaration(cur) || ts.isLiteralTypeNode(cur)) return true;
    if (ts.isPropertyAssignment(cur) || ts.isJsxAttribute(cur) || ts.isVariableDeclaration(cur) || ts.isPropertyDeclaration(cur)) {
      if (ts.isPropertyAssignment(cur) && cur.name === node) return true; // a key, not a value
      const name = nameOf(cur.name as ts.Node);
      if (name && (NOT_COPY.has(name) || NOT_COPY_NAME.test(name))) return true;
      if (!ts.isVariableDeclaration(cur)) return false;
    }
    if (ts.isCallExpression(cur)) {
      const callee = cur.expression.getText();
      if (/^(require|import|console\.\w+|logger\.\w+|track\w*|fetch|apiRequest\w*)$/.test(callee)) return true;
    }
    if (ts.isBinaryExpression(cur) && /=/.test(cur.operatorToken.getText())) return true;
    if (ts.isCaseClause(cur) || ts.isElementAccessExpression(cur)) return true;
  }
  return false;
}

function scanTs(file: string, rel: string, out: Finding[]) {
  const text = readFileSync(file, "utf8");
  const kind = file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const lineOf = (n: ts.Node) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) judge(rel, lineOf(node), node.getText(sf), out);
    else if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      const host = ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)
        ? node.parent.parent ?? node.parent
        : node;
      if (!inExemptProp(node, rel) && !skipByContext(ts.isTemplateSpan(node.parent) || ts.isTemplateExpression(node.parent) ? host : node)) {
        judge(rel, lineOf(node), node.text, out);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

function scanJson(rel: string, value: unknown, out: Finding[], key?: string) {
  if (key && (NOT_COPY.has(key) || NOT_COPY_NAME.test(key))) return;
  if (typeof value === "string") judge(rel, 0, value, out);
  else if (Array.isArray(value)) value.forEach((v) => scanJson(rel, v, out));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) scanJson(rel, v, out, k);
  }
}

function scanMarkdown(file: string, rel: string, out: Finding[]) {
  readFileSync(file, "utf8").split(/\r?\n/).forEach((l, i) => judge(rel, i + 1, l, out));
}

function walk(dir: string, files: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

function scanAll(): Finding[] {
  const out: Finding[] = [];
  for (const file of walk(src)) {
    const rel = path.relative(root, file).split(path.sep).join("/");
    if (SEO_PAGES.some((p) => rel === p || rel.startsWith(p))) continue;
    if (/\.test\.|\.d\.ts$/.test(rel)) continue;
    if (/\.(ts|tsx)$/.test(rel)) scanTs(file, rel, out);
    else if (rel.endsWith(".json")) scanJson(rel, JSON.parse(readFileSync(file, "utf8")), out);
    else if (rel.endsWith(".md") && rel.startsWith("src/content/")) scanMarkdown(file, rel, out);
  }
  return out;
}

test("user-visible text has no em dash and no automation word outside the SEO pages", () => {
  const findings = scanAll();
  const report = findings
    .map((f) => `${f.file}${f.line ? `:${f.line}` : ""} [${f.why}] ${f.text.slice(0, 140)}`)
    .join("\n");
  assert.equal(findings.length, 0, `Rewrite these (use "Auto DM", and no em dash):\n${report}`);
});

test("the scan catches the words it is meant to catch", () => {
  const out: Finding[] = [];
  judge("x", 1, "Unlimited automations from Growth up", out);
  judge("x", 2, "Automate your DMs", out);
  judge("x", 3, `Fast ${DASH} and simple`, out);
  judge("x", 4, "automation-vs-chatbot", out);
  judge("x", 5, "Read [the guide](/blog/instagram-automation-mistakes) first", out);
  judge("x", 6, "Automated DMs are not metered", out);
  assert.deepEqual(out.map((f) => f.line), [1, 2, 3]);
});

test("the exceptions do not hide a bad string on other pages", () => {
  const isExempt = (rel: string) => SEO_PAGES.some((p) => rel === p || rel.startsWith(p));
  assert.equal(isExempt("src/app/blog/page.tsx"), true);
  assert.equal(isExempt("src/content/legal/privacy-policy.md"), true);
  assert.equal(isExempt("src/app/pricing/page.tsx"), false);
  assert.equal(isExempt("src/components/Footer.tsx"), false);
  assert.equal(isExempt("src/config/seo.config.ts"), false);
  const out: Finding[] = [];
  judge("src/app/pricing/page.tsx", 1, "Unlimited automations from Growth up", out);
  assert.equal(out.length, 1);
});
