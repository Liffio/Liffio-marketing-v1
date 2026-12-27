"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { useSession } from "@/lib/auth/session";
import { API_ORIGIN, APP_ORIGIN } from "@/lib/origins";
import {
  EMPTY_VIEWER,
  parseViewerResponse,
  REPORT_NOTE_MAX,
  REPORT_REASONS,
  reportBody,
  viewerUrl,
  type ViewerData,
} from "@/lib/templates-store";
import { TemplateIcon } from "./TemplateIcon";

/**
 * The client island on /templates, /t/{id} and /@{username} (TECHSPEC 12, review point 7).
 *
 * The page renders from Atlas only. After load this asks the API who is looking: the session
 * (existing `/api/v1/auth/session`, cookie) and, when signed in, `/api/v1/template-viewer` for
 * hearted and own templates. Any failure leaves the logged-out behaviour. Nothing is stored.
 *
 * Hearting happens in the app: the hearts route is workspace scoped and this site holds no token,
 * so a signed-in heart opens app.liffio.com/templates/use/{id}?heart=1 (TECHSPEC fallback).
 */

export const templateUseUrl = (publicId: string) => `${APP_ORIGIN}/templates/use/${encodeURIComponent(publicId)}`;
export const heartUrl = (publicId: string) => `${APP_ORIGIN}/templates/use/${encodeURIComponent(publicId)}?heart=1`;
const authUrl = (page: "login" | "register", publicId: string, heart: boolean) =>
  `/${page}?redirect=${encodeURIComponent(`/templates/use/${publicId}${heart ? "?heart=1" : ""}`)}`;

export type GateTemplate = { id: string; name: string; icon: string; colour: string };
type ReportTarget = { publicId: string } | { username: string };

type ViewerContextValue = {
  signedIn: boolean;
  data: ViewerData;
  hearted: Set<string>;
  own: Set<string>;
  toast: (text: string) => void;
  openGate: (why: "heart" | "use", template: GateTemplate) => void;
  openReport: (target: ReportTarget) => void;
};

const ViewerContext = createContext<ViewerContextValue | null>(null);

export function useViewer(): ViewerContextValue {
  const ctx = useContext(ViewerContext);
  if (!ctx) throw new Error("useViewer outside ViewerProvider");
  return ctx;
}

const VIEWER_TIMEOUT_MS = 4_000;

export function ViewerProvider({ ids, profile = null, children }: { ids: string[]; profile?: string | null; children: ReactNode }) {
  const session = useSession();
  const signedIn = session.status === "authenticated";
  const [data, setData] = useState<ViewerData>(EMPTY_VIEWER);
  const [toastText, setToastText] = useState("");
  const [toastOn, setToastOn] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [gate, setGate] = useState<{ why: "heart" | "use"; template: GateTemplate } | null>(null);
  const [report, setReport] = useState<ReportTarget | null>(null);
  const idKey = ids.join(",");

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    fetch(viewerUrl(API_ORIGIN, idKey ? idKey.split(",") : [], profile), {
      credentials: "include",
      cache: "no-store",
      signal: AbortSignal.timeout(VIEWER_TIMEOUT_MS),
    })
      .then(async (res) => parseViewerResponse(res.status, await res.json().catch(() => null)))
      .catch(() => EMPTY_VIEWER)
      .then((next) => {
        if (live) setData(next);
      });
    return () => {
      live = false;
    };
  }, [signedIn, idKey, profile]);

  const toast = useCallback((text: string) => {
    setToastText(text);
    setToastOn(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastOn(false), 2600);
  }, []);

  const value = useMemo<ViewerContextValue>(
    () => ({
      signedIn,
      data: signedIn ? data : EMPTY_VIEWER,
      hearted: new Set(signedIn ? data.heartedIds : []),
      own: new Set(signedIn ? data.ownTemplateIds : []),
      toast,
      openGate: (why, template) => setGate({ why, template }),
      openReport: (target) => setReport(target),
    }),
    [signedIn, data, toast],
  );

  return (
    <ViewerContext.Provider value={value}>
      {children}
      {gate && <GateModal why={gate.why} template={gate.template} onProfile={!!profile} onClose={() => setGate(null)} />}
      {report && <ReportModal target={report} onClose={() => setReport(null)} onSent={toast} />}
      <div className={`toast${toastOn ? " on" : ""}`} role="status" aria-live="polite">
        {toastText}
      </div>
    </ViewerContext.Provider>
  );
}

/* ---------------------------------------------------------------- actions */

/** "Use this template": a real link to the app; logged out, the sign-up gate opens first. */
export function UseLink({ template, className, children }: { template: GateTemplate; className: string; children: ReactNode }) {
  const { signedIn, own, toast, openGate } = useViewer();
  return (
    <a
      href={templateUseUrl(template.id)}
      className={className}
      rel="nofollow"
      onClick={(e) => {
        e.stopPropagation();
        if (own.has(template.id)) {
          e.preventDefault();
          toast("This is yours. Edit it in Templates");
          return;
        }
        if (!signedIn) {
          e.preventDefault();
          openGate("use", template);
        }
      }}
    >
      {children}
    </a>
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function CopyLinkButton({ url, className, label, children, done = "Link copied" }: { url: string; className: string; label: string; children: ReactNode; done?: string }) {
  const { toast } = useViewer();
  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      title={label}
      onClick={async (e) => {
        e.stopPropagation();
        toast((await copyText(url)) ? done : "Couldn't copy. Copy it from the address bar");
      }}
    >
      {children}
    </button>
  );
}

export function ShareButton({ url, title, className, children }: { url: string; title: string; className: string; children: ReactNode }) {
  const { toast } = useViewer();
  return (
    <button
      type="button"
      className={className}
      aria-label="Share"
      title="Share"
      onClick={async () => {
        if (typeof navigator.share === "function") {
          try {
            await navigator.share({ title, url });
            return;
          } catch {
            return;
          }
        }
        toast((await copyText(url)) ? "Link copied" : "Couldn't copy. Copy it from the address bar");
      }}
    >
      {children}
    </button>
  );
}

export function ReportButton({ target, className, children }: { target: ReportTarget; className: string; children: ReactNode }) {
  const { openReport } = useViewer();
  return (
    <button type="button" className={className} onClick={() => openReport(target)}>
      {children}
    </button>
  );
}

/* ---------------------------------------------------------------- modals */

function Modal({ title, labelId, width, onClose, children }: { title: ReactNode; labelId: string; width: number; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    ref.current?.querySelector<HTMLElement>("button, a, select, input, textarea")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="ov" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={labelId} style={{ width: `min(${width}px,100%)` }} ref={ref}>
        <header>
          {title}
          <button type="button" className="ib" onClick={onClose} aria-label="Close">
            <X className="lucide" aria-hidden="true" />
          </button>
        </header>
        <div className="mb">{children}</div>
      </div>
    </div>
  );
}

function GateModal({ why, template, onProfile = false, onClose }: { why: "heart" | "use"; template: GateTemplate; onProfile?: boolean; onClose: () => void }) {
  if (why === "heart") {
    return (
      <Modal title={<h2 id="lt-gate">Log in to heart templates</h2>} labelId="lt-gate" width={420} onClose={onClose}>
        <p style={{ color: "var(--mut)", fontSize: 14, margin: "12px 0 0" }}>
          Hearts help good templates get found. You need a free Liffio account so each person counts once.
        </p>
        <div className="mf">
          <a className="btn" href={authUrl("login", template.id, true)}>
            Log in
          </a>
          <a className="btn p" href={authUrl("register", template.id, true)}>
            Start free
          </a>
        </div>
      </Modal>
    );
  }
  if (onProfile) {
    // PF.12 profile-page D2: on liffio.com/@username the sign-up popup is the profile preview's own (the gallery and
    // template pages keep the Templates preview's popup below): one line, then Log in and Start free.
    return (
      <Modal title={<h2 id="lt-gate">Use this template</h2>} labelId="lt-gate" width={420} onClose={onClose}>
        <p style={{ color: "var(--mut)", fontSize: 14, margin: "12px 0 0" }}>
          Sign up free to copy it into your Liffio account. We bring you right back here and import it as a draft.
        </p>
        <div className="mf">
          <a className="btn" href={authUrl("login", template.id, false)}>
            Log in
          </a>
          <a className="btn p" href={authUrl("register", template.id, false)}>
            Start free
          </a>
        </div>
      </Modal>
    );
  }
  return (
    <Modal title={<h2 id="lt-gate">Use this template</h2>} labelId="lt-gate" width={420} onClose={onClose}>
      <div className="lgate">
        <TemplateIcon icon={template.icon} style={{ background: template.colour }} />
        <b>Sign up free to use &ldquo;{template.name}&rdquo;</b>
        <p>Takes a minute. We bring you right back here and import it for you.</p>
        <a className="btn p" href={authUrl("register", template.id, false)}>
          Start free
        </a>
        <a className="btn" href={authUrl("login", template.id, false)}>
          Log in
        </a>
      </div>
    </Modal>
  );
}

function ReportModal({ target, onClose, onSent }: { target: ReportTarget; onClose: () => void; onSent: (text: string) => void }) {
  const isTemplate = "publicId" in target;
  const reasons = REPORT_REASONS.filter((r) => isTemplate || !r.templatesOnly);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async () => {
    const body = reportBody(target, reason, note);
    if (!body || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_ORIGIN}/api/v1/public/template-reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8_000),
      });
      if (res.status === 202 || res.ok) {
        onSent("Thanks. The Liffio team will take a look");
        onClose();
      } else if (res.status === 429) {
        onSent("Thanks, we have your reports. Try again later.");
        onClose();
      } else {
        onSent("Couldn't send that. Try again");
      }
    } catch {
      onSent("Couldn't send that. Try again");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={<h2 id="lt-report">{isTemplate ? "Report this template" : "Report profile"}</h2>} labelId="lt-report" width={460} onClose={onClose}>
      <label className="lbl" htmlFor="lt-reason">
        What&apos;s wrong?
      </label>
      <select id="lt-reason" className="sel" value={reason} onChange={(e) => setReason(e.target.value)}>
        <option value="" disabled>
          Pick a reason
        </option>
        {reasons.map((r) => (
          <option key={r.value} value={r.value}>
            {r.label}
          </option>
        ))}
      </select>
      <label className="lbl" htmlFor="lt-note">
        Anything else<small>optional</small>
      </label>
      <textarea id="lt-note" className="in" maxLength={REPORT_NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="mf">
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn p" disabled={!reason || busy} onClick={send}>
          Send report
        </button>
      </div>
    </Modal>
  );
}
