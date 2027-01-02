"use client";

import { useMemo, useState, type CSSProperties, type KeyboardEvent, type ReactElement, type ReactNode } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  Blocks,
  Bot,
  Calendar,
  Download,
  Eye,
  Flag,
  Globe,
  Heart,
  LayoutGrid,
  Link as LinkIcon,
  ListOrdered,
  Pencil,
  Pin,
  Search,
  Share2,
  SlidersHorizontal,
  X,
  Zap,
} from "lucide-react";
import { APP_ORIGIN } from "@/lib/origins";
import { blobColour, themeStyle } from "@/lib/profile-look";
import {
  displaySteps,
  filterTemplates,
  formatCount,
  kindLabel,
  previewLines,
  previewText,
  sinceLabel,
  sortTemplates,
  updatedAgo,
  type ProfileLink,
  type PublicProfile,
  type PublicTemplate,
  type TemplateKind,
  type TemplateSort,
} from "@/lib/templates-store";
import { HeartButton } from "./HeartButton";
import { BrandLogo, TemplateIcon } from "./TemplateIcon";
import { CopyLinkButton, ReportButton, ShareButton, UseLink, useViewer, ViewerProvider } from "./TemplatesViewer";

/**
 * liffio.com/@username (profile-page-ui-v5): banner, profile card, Templates and Hearted tabs,
 * filters, sort, search, pinned first, grid or list, detail popup, owner bar, call to action.
 * Rendered on the server for the logged-out visitor; the viewer island adds the rest after load.
 */

type Props = { profile: PublicProfile; templates: PublicTemplate[]; hearted: PublicTemplate[]; now: string };

export function ProfileView(props: Props) {
  const ids = [...props.templates, ...props.hearted].map((t) => t.id).slice(0, 60);
  const look = props.profile.look;
  // The theme and look switches sit on the root, so the popups and toast inside it are styled too.
  return (
    <div
      className="lt lp"
      style={themeStyle(look) as CSSProperties}
      data-pbg={look.pageBg}
      data-cor={look.corners}
      data-card={look.card}
      data-av={look.photoShape}
      data-ring={look.ring ? "on" : "off"}
      data-font={look.font}
      data-align={look.align}
    >
      <ViewerProvider ids={ids} profile={props.profile.username}>
        <ProfileBody {...props} />
      </ViewerProvider>
    </div>
  );
}

const SETTINGS_URL = `${APP_ORIGIN}/settings/public-profile`;
const SHARE_URL = `${APP_ORIGIN}/templates/shared`;

const NeutralNetworkIcon = () => <Blocks className="lucide" aria-hidden="true" />;

/** `mark`: "logo" = the official file on a plain white disc; "named" = a neutral icon with the network's name. */
const LINK_META: Record<ProfileLink["type"], { label: string; Icon: () => ReactElement; mark?: "logo" | "named" }> = {
  ig: { label: "Instagram", Icon: () => <BrandLogo brand="instagram" />, mark: "logo" },
  web: { label: "Website", Icon: () => <Globe className="lucide" aria-hidden="true" /> },
  yt: { label: "YouTube", Icon: () => <BrandLogo brand="youtube" />, mark: "logo" },
  wa: { label: "WhatsApp", Icon: NeutralNetworkIcon, mark: "named" },
  x: { label: "X", Icon: NeutralNetworkIcon, mark: "named" },
  li: { label: "LinkedIn", Icon: NeutralNetworkIcon, mark: "named" },
  other: { label: "Link", Icon: () => <LinkIcon className="lucide" aria-hidden="true" /> },
};

const KIND_CHIP: Record<TemplateKind, ReactElement> = {
  chatbot: (
    <>
      <Bot className="lucide" aria-hidden="true" />
      Chatbot
    </>
  ),
  autodm: (
    <>
      <Zap className="lucide" aria-hidden="true" />
      Auto DM
    </>
  ),
};

function Blob({ seed, small = false }: { seed: string; small?: boolean }) {
  return (
    <span className={`blob${small ? " sm" : ""}`} style={{ background: blobColour(seed) }} aria-hidden="true">
      <i />
      <i />
    </span>
  );
}

function ProfileBody({ profile: p, templates, hearted, now }: Props) {
  const viewer = useViewer();
  const owner = viewer.data.ownsProfile;
  const [tab, setTab] = useState<"mine" | "liked">("mine");
  const [kind, setKind] = useState<"all" | TemplateKind>("all");
  const [sort, setSort] = useState<TemplateSort>(p.sort);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<PublicTemplate | null>(null);
  const mineIds = useMemo(() => new Set(templates.map((t) => t.id)), [templates]);

  const src = tab === "mine" ? templates : hearted;
  const list = useMemo(
    () => sortTemplates(filterTemplates(src, { kind, q }), sort, tab === "mine" ? { pinned: p.pins } : {}),
    [src, kind, q, sort, tab, p.pins],
  );

  const look = p.look;
  const banner = look.banner === "image" && !p.banner ? "grad" : look.banner;
  const bannerStyle: CSSProperties | undefined = banner === "image" && p.banner ? { backgroundImage: `url("${p.banner}")` } : undefined;
  const since = sinceLabel(p.since);
  const stats = p.stats;
  const statCols = stats ? 1 + (stats.uses !== null ? 1 : 0) + (stats.hearts !== null ? 1 : 0) : 0;
  const pageUrl = `https://liffio.com/@${p.username}`;

  const gate = (t: PublicTemplate) => ({ id: t.id, name: t.name, icon: t.icon, colour: t.colour });
  const card = (t: PublicTemplate) => {
    const pinned = tab === "mine" && p.pins.includes(t.id);
    const by = tab === "liked" ? t.credit : null;
    const openIt = () => setOpen(t);
    const keys = (e: KeyboardEvent) => {
      if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        openIt();
      }
    };
    const title = (
      <a href={`/t/${t.id}`} onClick={(e) => e.preventDefault()}>
        {t.name}
      </a>
    );
    const heart = <HeartButton template={gate(t)} hearts={t.hearts} ownedByProfile={mineIds.has(t.id)} className={p.layout === "list" ? "st" : ""} />;
    if (p.layout === "list") {
      return (
        <article key={t.id} className="tr2" tabIndex={0} aria-label={`Open ${t.name}`} onClick={openIt} onKeyDown={keys}>
          <TemplateIcon icon={t.icon} style={{ background: t.colour }} />
          <div className="inf">
            <h3>
              {title}
              {pinned && (
                <span className="chp pin">
                  <Pin className="lucide" aria-hidden="true" />
                  Pinned
                </span>
              )}
            </h3>
            <p>{t.description}</p>
            <div className="meta2">
              <span className="chp">{KIND_CHIP[t.kind]}</span>
              {p.showUses && (
                <span>
                  <Download className="lucide" aria-hidden="true" />
                  {formatCount(t.uses)} uses
                </span>
              )}
              {by?.type === "creator" && (
                <span>
                  by <b style={{ color: "var(--ink)" }}>@{by.username}</b>
                </span>
              )}
            </div>
          </div>
          {heart}
        </article>
      );
    }
    return (
      <article key={t.id} className="tc" tabIndex={0} aria-label={`Open ${t.name}`} onClick={openIt} onKeyDown={keys}>
        <div className="tp" style={{ background: t.colour }}>
          <div className="tl">
            <span className="chp">{KIND_CHIP[t.kind]}</span>
            {pinned && (
              <span className="chp pin">
                <Pin className="lucide" aria-hidden="true" />
                Pinned
              </span>
            )}
          </div>
          {heart}
          {previewLines(t, 3).map((l, i) => (
            <span key={i} className={`pb${l.me ? " me" : ""}`}>
              {l.text}
            </span>
          ))}
        </div>
        <div className="tb3">
          <TemplateIcon icon={t.icon} style={{ background: t.colour }} />
          <h3>{title}</h3>
          <p>{t.description}</p>
          {by && by.type !== "anonymous" && (
            <div className="byl">
              {by.type === "liffio" && <span className="lf" />}
              by <b>{by.type === "liffio" ? "Liffio" : `@${by.username}`}</b>
            </div>
          )}
          <div className="meta2">
            {p.showUses && (
              <span>
                <Download className="lucide" aria-hidden="true" />
                {formatCount(t.uses)} uses
              </span>
            )}
            <span>
              <ListOrdered className="lucide" aria-hidden="true" />
              {t.stepCount || displaySteps(t).length} steps
            </span>
            <span className="use">
              Use
              <ArrowUpRight className="lucide" aria-hidden="true" />
            </span>
          </div>
        </div>
      </article>
    );
  };

  let grid: ReactNode;
  if (!src.length) {
    grid =
      tab === "mine" ? (
        <div className="empty">
          <LayoutGrid className="lucide" aria-hidden="true" />
          <b>{owner ? "You haven't shared a template yet" : "No templates yet"}</b>
          {owner ? (
            <>
              Share a chatbot or Auto DM and it shows up here.
              <br />
              <a className="b4 ac" href={SHARE_URL} style={{ display: "inline-flex" }}>
                Share a template
              </a>
            </>
          ) : (
            `${p.displayName} hasn't shared anything yet. Check back soon.`
          )}
        </div>
      ) : (
        <div className="empty">
          <Heart className="lucide" aria-hidden="true" />
          <b>Nothing hearted yet</b>
        </div>
      );
  } else if (!list.length) {
    grid = (
      <div className="empty">
        <Search className="lucide" aria-hidden="true" />
        <b>Nothing matches</b>Try another word or filter.
      </div>
    );
  } else {
    grid = <div className={`cgrid ${p.layout}`}>{list.map(card)}</div>;
  }

  return (
    <>
      <div className="ban" data-bg={banner} style={bannerStyle}>
        <BannerArt kind={banner} />
      </div>
      <div className="wrap">
        <div className="lay">
          <aside className="side">
            <div className="pc">
              <div className="pav">
                {p.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.photo} alt="" width={100} height={100} />
                ) : (
                  <Blob seed={p.blob} />
                )}
              </div>
              <h1 className="nm">
                {p.displayName}
                {p.instagram && (
                  <span title="Instagram connected" aria-label="Instagram connected">
                    <BadgeCheck className="lucide" />
                  </span>
                )}
              </h1>
              <div className="hdl">@{p.username}</div>
              {p.instagram && (
                <a className="igp" href={`https://instagram.com/${p.instagram}`} target="_blank" rel="nofollow noopener noreferrer">
                  <span className="disc"><BrandLogo brand="instagram" /></span>@{p.instagram}
                </a>
              )}
              {p.bio && <p className="bio2">{p.bio}</p>}
              {p.tags.length > 0 && (
                <div className="tags">
                  {p.tags.map((x) => (
                    <span key={x} className="tag">
                      {x}
                    </span>
                  ))}
                </div>
              )}
              {stats && (
                <div className="stx" style={{ gridTemplateColumns: `repeat(${statCols},1fr)` }}>
                  <div>
                    <b>{stats.templates}</b>
                    <span>Templates</span>
                  </div>
                  {stats.uses !== null && (
                    <div>
                      <b>{formatCount(stats.uses)}</b>
                      <span>Uses</span>
                    </div>
                  )}
                  {stats.hearts !== null && (
                    <div>
                      <b>
                        <Heart className="lucide" aria-hidden="true" />
                        {formatCount(stats.hearts)}
                      </b>
                      <span>Hearts</span>
                    </div>
                  )}
                </div>
              )}
              <div className="pacts">
                {owner ? (
                  <a className="b4 k" href={SETTINGS_URL}>
                    <Pencil className="lucide" aria-hidden="true" />
                    Edit profile
                  </a>
                ) : (
                  p.button && (
                    <a className="b4 ac" href={p.button.url} target="_blank" rel="nofollow noopener noreferrer ugc">
                      {p.button.label}
                      <ArrowUpRight className="lucide" aria-hidden="true" />
                    </a>
                  )
                )}
                <CopyLinkButton url={pageUrl} className="b4 sq" label="Copy link" done={`Link copied: liffio.com/@${p.username}`}>
                  <LinkIcon className="lucide" aria-hidden="true" />
                </CopyLinkButton>
                <ShareButton url={pageUrl} title={`${p.displayName} on Liffio`} className="b4 sq">
                  <Share2 className="lucide" aria-hidden="true" />
                </ShareButton>
              </div>
              {p.links.length > 0 && (
                <div className="lnks">
                  {p.links.map((l, i) => {
                    const { label, Icon, mark } = LINK_META[l.type];
                    return (
                      <a key={i} className={mark} href={l.url} aria-label={label} title={label} target="_blank" rel="nofollow noopener noreferrer ugc">
                        <Icon />
                        {mark === "named" && <span>{label}</span>}
                      </a>
                    );
                  })}
                </div>
              )}
              {since && (
                <div className="since">
                  <Calendar className="lucide" aria-hidden="true" />
                  On Liffio since {since}
                </div>
              )}
            </div>
            {!owner && (
              <ReportButton target={{ username: p.username }} className="rep">
                <Flag className="lucide" aria-hidden="true" />
                Report profile
              </ReportButton>
            )}
          </aside>
          <main className="pmain">
            {owner && (
              <div className="ownbar">
                <Eye className="lucide" aria-hidden="true" />
                <span>This is how everyone sees your profile.</span>
                <a className="b4" href={SETTINGS_URL}>
                  <SlidersHorizontal className="lucide" aria-hidden="true" />
                  Customise
                </a>
              </div>
            )}
            <div className="ptabs" role="tablist">
              <button type="button" className={`tab${tab === "mine" ? " on" : ""}`} role="tab" aria-selected={tab === "mine"} onClick={() => setTab("mine")}>
                Templates<span className="n">{templates.length}</span>
              </button>
              {p.showHearted && (
                <button type="button" className={`tab${tab === "liked" ? " on" : ""}`} role="tab" aria-selected={tab === "liked"} onClick={() => setTab("liked")}>
                  <Heart className="lucide" aria-hidden="true" />
                  Hearted<span className="n">{hearted.length}</span>
                </button>
              )}
            </div>
            <div className="tb2">
              {(
                [
                  ["all", "All"],
                  ["chatbot", "Chatbots"],
                  ["autodm", "Auto DMs"],
                ] as const
              ).map(([k, label]) => (
                <button key={k} type="button" className={`fch${kind === k ? " on" : ""}`} aria-pressed={kind === k} onClick={() => setKind(k)}>
                  {label}
                </button>
              ))}
              <select className="sel3" value={sort} onChange={(e) => setSort(e.target.value as TemplateSort)} aria-label="Sort">
                <option value="top">Most hearted</option>
                <option value="uses">Most used</option>
                <option value="new">Newest</option>
              </select>
              <label className="srch">
                <Search className="lucide" aria-hidden="true" />
                <input placeholder="Search templates" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search templates" />
              </label>
            </div>
            {grid}
            {!owner && (
              <div className="cta">
                <div>
                  <h3>Send Auto DMs like {p.displayName}</h3>
                  <p>Use any of these on your own Instagram in a minute. Free to start.</p>
                </div>
                <a className="b4" href="/register">
                  Start free on Liffio
                </a>
              </div>
            )}
          </main>
        </div>
        <div className="foot">
          <span>© Liffio</span>
          <a href="/templates">Templates</a>
          <a href="/pricing">Pricing</a>
          <a href="/terms-of-service">Terms</a>
          <a href="/privacy-policy">Privacy</a>
        </div>
      </div>
      {open && <Detail t={open} profile={p} mine={mineIds.has(open.id)} now={now} onClose={() => setOpen(null)} />}
    </>
  );
}

function BannerArt({ kind }: { kind: string }) {
  if (kind !== "waves") return null;
  return (
    <svg viewBox="0 0 1200 200" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 110 C200 50 400 170 600 110 S1000 50 1200 100 V200 H0Z" style={{ fill: "var(--c2)" }} />
      <path d="M0 158 C250 108 450 198 700 148 S1050 118 1200 148 V200 H0Z" style={{ fill: "var(--c3)" }} />
    </svg>
  );
}

function Detail({ t, profile, mine, now, onClose }: { t: PublicTemplate; profile: PublicProfile; mine: boolean; now: string; onClose: () => void }) {
  const steps = displaySteps(t);
  const byName = t.credit.type === "creator" ? `@${t.credit.username}` : t.credit.type === "liffio" ? "Liffio" : "a Liffio creator";
  const handle = mine ? `@${profile.instagram ?? profile.username}` : byName;
  return (
    <div className="ov" onClick={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="lt-dhn" style={{ width: "min(780px,100%)" }}>
        <header>
          <div className="dhd">
            <TemplateIcon icon={t.icon} style={{ background: t.colour }} />
            <div>
              <h2 id="lt-dhn">{t.name}</h2>
              <small>
                {kindLabel(t.kind)} · by {byName}
              </small>
            </div>
          </div>
          <button type="button" className="ib" onClick={onClose} aria-label="Close" autoFocus>
            <X className="lucide" aria-hidden="true" />
          </button>
        </header>
        <div className="mb">
          <div className="dt">
            <div className="phn" aria-hidden="true">
              <div className="ph">
                <span style={{ width: 22, height: 22, borderRadius: "50%", background: "#4FD9EE", flex: "none" }} />
                {handle}
              </div>
              {previewLines(t, 6).map((l, i) => (
                <span key={i} className={`pb${l.me ? " me" : ""}`}>
                  {l.text}
                </span>
              ))}
            </div>
            <div className="dinf">
              <p>{t.description}</p>
              {steps.length > 0 && (
                <>
                  <h4>How it works</h4>
                  <ol className="steps">
                    {steps.map((s, i) => (
                      <li key={i}>{s.title || previewText(s.text, t)}</li>
                    ))}
                  </ol>
                </>
              )}
              <div className="dst">
                {profile.showUses && (
                  <span>
                    <Download className="lucide" aria-hidden="true" />
                    {formatCount(t.uses)} uses
                  </span>
                )}
                <span>
                  <Calendar className="lucide" aria-hidden="true" />
                  {updatedAgo(t.updatedAt, new Date(now))}
                </span>
              </div>
              <div className="dact">
                <UseLink template={{ id: t.id, name: t.name, icon: t.icon, colour: t.colour }} className="b4 ac">
                  <Download className="lucide" aria-hidden="true" />
                  Use this template
                </UseLink>
                <HeartButton template={{ id: t.id, name: t.name, icon: t.icon, colour: t.colour }} hearts={t.hearts} ownedByProfile={mine} className="st" />
                <CopyLinkButton url={`https://liffio.com/t/${t.id}`} className="b4 sq" label="Copy template link" done={`Link copied: liffio.com/t/${t.id}`}>
                  <LinkIcon className="lucide" aria-hidden="true" />
                </CopyLinkButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
