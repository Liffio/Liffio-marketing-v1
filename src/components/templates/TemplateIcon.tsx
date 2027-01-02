import { createElement, type CSSProperties } from "react";
import { lucideIcon } from "@/lib/template-icons";

/**
 * A template's icon: one emoji, or `lucide:<name>`. Rendered as text or an SVG component, never as
 * HTML. Safe in server and client components (no hooks).
 */
export function TemplateIcon({ icon, className = "te", style }: { icon: string; className?: string; style?: CSSProperties }) {
  const value = icon || "📦";
  if (value.startsWith("lucide:")) {
    return (
      <span className={className} style={style} aria-hidden="true">
        {createElement(lucideIcon(value.slice(7)), { className: "lucide" })}
      </span>
    );
  }
  return (
    <span className={className} style={style} aria-hidden="true">
      {value}
    </span>
  );
}

/** A lucide icon by name (steps, slots). */
export function NamedIcon({ name }: { name: string }) {
  return createElement(lucideIcon(name), { className: "lucide", "aria-hidden": true });
}

/**
 * Official network logos on public pages (UI polish item 11, Shivam 29 Dec): the brand's own file, unchanged,
 * only for the networks whose rules allow it here (a SOURCES file beside each in public/logo/brands). Every other
 * network shows a neutral icon with its name written beside it; no logo is drawn by hand. Same list as the app.
 */
// The YouTube file keeps its own clear space round the icon, so 24 px of file is a 16 px icon (the brand minimum).
const BRAND_FILES = { instagram: "instagram-glyph-gradient-128.png", youtube: "youtube.png" } as const;
const BRAND_PX = { instagram: 18, youtube: 24 } as const;

export function BrandLogo({ brand }: { brand: keyof typeof BRAND_FILES }) {
  // eslint-disable-next-line @next/next/no-img-element -- the official file is served as it is, never re-encoded
  return <img className="blogo" src={`/logo/brands/${BRAND_FILES[brand]}`} alt="" width={BRAND_PX[brand]} height={BRAND_PX[brand]} draggable={false} />;
}
