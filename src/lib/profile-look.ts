import type { ProfileLook } from "@/lib/templates-store";

/**
 * The colours a public profile is drawn with, from its theme (profile-page-ui-v5 `themeVars`).
 * Pure: returns CSS custom properties for the page's root element.
 *
 *   c1, c2, c3  banner colours        ac   accent (buttons, ring)
 *   acs         soft accent (tags)    act  accent text on soft
 *   acon        text on accent        cg   the gradient banner
 */

/** [banner gradient, accent, soft accent, theme dot] for each preset. */
export const THEMES: Record<Exclude<ProfileLook["theme"], "custom">, [string, string, string, string]> = {
  sunset: ["linear-gradient(120deg,#FF7C49 0%,#F5184C 48%,#B20D8F 100%)", "#E8103F", "#FFF1F4", "#F5184C"],
  ocean: ["linear-gradient(120deg,#0F5FA8,#1FA6D6 55%,#7FE3F0)", "#0F74C5", "#EAF4FB", "#1FA6D6"],
  forest: ["linear-gradient(120deg,#05612F,#03A14A 55%,#A6DD7A)", "#03803C", "#E9F6EC", "#03A14A"],
  grape: ["linear-gradient(120deg,#3F1A9C,#8E3FE4 55%,#E05CC8)", "#7A33D6", "#F3ECFC", "#8E3FE4"],
  mono: ["linear-gradient(120deg,#160A08,#55433E)", "#160A08", "#F3EEE8", "#3a2a26"],
};

const PRESET_STOPS: Record<Exclude<ProfileLook["theme"], "custom">, [string, string, string]> = {
  sunset: ["#FF7C49", "#F5184C", "#B20D8F"],
  ocean: ["#0F5FA8", "#1FA6D6", "#7FE3F0"],
  forest: ["#05612F", "#03A14A", "#A6DD7A"],
  grape: ["#3F1A9C", "#8E3FE4", "#E05CC8"],
  mono: ["#160A08", "#3A2A26", "#6B5A55"],
};

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** WCAG relative luminance of a #RRGGBB colour. */
export function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => {
    const x = parseInt(hex.slice(i, i + 2), 16) / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100;
  const lig = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

export function hexToHsl(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = (mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  }
  return [h, s * 100, l * 100];
}

export type ThemeColours = { c1: string; c2: string; c3: string; ac: string; acs: string; act: string; acon: string; cg: string };

export function themeColours(look: Pick<ProfileLook, "theme" | "hex">): ThemeColours {
  if (look.theme !== "custom") {
    const [c1, c2, c3] = PRESET_STOPS[look.theme];
    const [cg, ac, acs] = THEMES[look.theme];
    return { c1, c2, c3, ac, acs, act: ac, acon: "#fff", cg };
  }
  const hex = /^#[0-9A-Fa-f]{6}$/.test(look.hex) ? look.hex.toUpperCase() : "#F5184C";
  const [h, s, l] = hexToHsl(hex);
  const light = luminance(hex) > 0.36;
  const c1 = hslToHex((h + 345) % 360, s, clamp(l - 14, 8, 80));
  const c3 = hslToHex((h + 28) % 360, s, clamp(l + 16, 22, 90));
  return {
    c1,
    c2: hex,
    c3,
    ac: hex,
    acs: hslToHex(h, clamp(s, 0, 85), 95),
    act: light ? hslToHex(h, clamp(s, 0, 90), clamp(l, 0, 32)) : hex,
    acon: light ? "#160A08" : "#fff",
    cg: `linear-gradient(120deg,${c1} 0%,${hex} 52%,${c3} 100%)`,
  };
}

/** As CSS custom properties (`--c1` ...) for a style attribute. */
export function themeStyle(look: Pick<ProfileLook, "theme" | "hex">): Record<string, string> {
  const c = themeColours(look);
  return Object.fromEntries(Object.entries(c).map(([k, v]) => [`--${k}`, v]));
}

/** A stable colour for the generated blob avatar, from its public seed (never a user id). */
export function blobColour(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return hslToHex(hash % 360, 78, 62);
}
