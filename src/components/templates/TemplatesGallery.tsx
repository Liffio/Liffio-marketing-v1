"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, Download, LayoutGrid, Search, User } from "lucide-react";
import {
  creditText,
  filterTemplates,
  galleryCategories,
  kindLabel,
  previewLines,
  sortTemplates,
  type PublicTemplate,
  type TemplateKind,
  type TemplateSort,
} from "@/lib/templates-store";
import { HeartButton } from "./HeartButton";
import { TemplateIcon } from "./TemplateIcon";
import { UseLink } from "./TemplatesViewer";

/**
 * liffio.com/templates (templates-ui-v6 website gallery): hero with search, kind and category chips,
 * sort (Most hearted, Most used, Newest), card grid. Featured first, then the chosen sort.
 * Filtering happens here; the full list is in the server HTML for search engines.
 */
const KINDS: Array<["all" | TemplateKind, string]> = [
  ["all", "All"],
  ["chatbot", "Chatbots"],
  ["autodm", "Auto DMs"],
];

export function TemplatesGallery({ templates }: { templates: PublicTemplate[] }) {
  const router = useRouter();
  const [kind, setKind] = useState<"all" | TemplateKind>("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<TemplateSort>("top");
  const [q, setQ] = useState("");

  // The template page's breadcrumb links here with ?kind=chatbot|autodm.
  useEffect(() => {
    const k = new URLSearchParams(window.location.search).get("kind");
    // A one-time read of the address after hydration; the server HTML always shows "All".
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (k === "chatbot" || k === "autodm") setKind(k);
  }, []);

  const categories = useMemo(() => galleryCategories(templates), [templates]);
  const list = useMemo(
    () => sortTemplates(filterTemplates(templates, { kind, category, q }), sort, { featuredFirst: true }),
    [templates, kind, category, q, sort],
  );

  return (
    <>
      <div className="whero">
        <h1>Instagram DM templates</h1>
        <p>Ready-made chatbots and Auto DMs, made by Liffio and by creators like you. Pick one, copy it in one tap, make it yours.</p>
        <label className="srch">
          <Search className="lucide" aria-hidden="true" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search: freebie, booking, sell a course..."
            autoComplete="off"
            aria-label="Search templates"
          />
        </label>
      </div>
      <div className="wbody">
        <div className="wfil">
          <div className="chips">
            {KINDS.map(([k, label]) => (
              <button key={k} type="button" className={`fch${kind === k ? " on" : ""}`} aria-pressed={kind === k} onClick={() => setKind(k)}>
                {label}
              </button>
            ))}
            <select className="sel3" value={sort} onChange={(e) => setSort(e.target.value as TemplateSort)} aria-label="Sort">
              <option value="top">Most hearted</option>
              <option value="uses">Most used</option>
              <option value="new">Newest</option>
            </select>
          </div>
          {categories.length > 0 && (
            <div className="chips">
              {[{ key: "all", label: "All" }, ...categories].map((c) => (
                <button key={c.key} type="button" className={`fch${category === c.key ? " on" : ""}`} aria-pressed={category === c.key} onClick={() => setCategory(c.key)}>
                  {c.label}
                </button>
              ))}
            </div>
          )}
        </div>
        {list.length === 0 ? (
          <div className="empty">
            <LayoutGrid className="lucide" aria-hidden="true" />
            <b>{templates.length ? "No templates match" : "No templates yet"}</b>
            {templates.length ? "Try another word or filter." : "Check back soon."}
          </div>
        ) : (
          <div className="cgrid">
            {list.map((t) => (
              <GalleryCard key={t.id} t={t} open={() => router.push(`/t/${t.id}`)} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function GalleryCard({ t, open }: { t: PublicTemplate; open: () => void }) {
  const gate = { id: t.id, name: t.name, icon: t.icon, colour: t.colour };
  return (
    <article
      className="tc big"
      tabIndex={0}
      aria-label={t.name}
      onClick={open}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          open();
        }
      }}
    >
      <div className="prev" style={{ background: t.colour }}>
        <HeartButton template={gate} hearts={t.hearts} />
        {previewLines(t, 3).map((line, i) => (
          <span key={i} className={`pb${line.me ? " me" : ""}`}>
            {line.text}
          </span>
        ))}
      </div>
      <div className="tt">
        <TemplateIcon icon={t.icon} />
        <div style={{ minWidth: 0 }}>
          <h3>
            <a href={`/t/${t.id}`} onClick={(e) => e.preventDefault()}>
              {t.name}
            </a>
          </h3>
          <p>{t.description}</p>
        </div>
      </div>
      <div className="meta">
        {t.featured && <span className="badge">Featured</span>}
        <span className="badge k">{kindLabel(t.kind)}</span>
        <span>
          {t.source === "liffio" ? <BadgeCheck className="lucide" aria-hidden="true" /> : <User className="lucide" aria-hidden="true" />}
          {creditText(t.credit)}
        </span>
        <span>
          <Download className="lucide" aria-hidden="true" />
          {t.uses}
        </span>
      </div>
      <div className="ft">
        <UseLink template={gate} className="btn sm p">
          Use this template
        </UseLink>
      </div>
    </article>
  );
}
