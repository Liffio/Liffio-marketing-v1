import { createElement, type CSSProperties, type SVGProps } from "react";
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

/* Brand marks: lucide-react 1.x ships none, so these are drawn here in lucide's stroke style. */
const base = (props: SVGProps<SVGSVGElement>): SVGProps<SVGSVGElement> => ({
  xmlns: "http://www.w3.org/2000/svg",
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  className: "lucide",
  ...props,
});

export const InstagramIcon = () => (
  <svg {...base({})}>
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

export const YoutubeIcon = () => (
  <svg {...base({})}>
    <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
    <path d="m10 15 5-3-5-3z" />
  </svg>
);

export const XIcon = () => (
  <svg {...base({})}>
    <path d="M4 4l16 16M20 4L4 20" />
  </svg>
);

export const LinkedinIcon = () => (
  <svg {...base({})}>
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
    <rect width="4" height="12" x="2" y="9" />
    <circle cx="4" cy="4" r="2" />
  </svg>
);
