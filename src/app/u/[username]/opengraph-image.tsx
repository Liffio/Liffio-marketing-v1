import { ImageResponse } from "next/og";
import { loadProfile } from "@/lib/templates-data.server";
import { blobColour, themeColours } from "@/lib/profile-look";
import { formatCount, normaliseUsername } from "@/lib/templates-store";

/**
 * The link preview for liffio.com/@username (profile-page-ui-v5 "Link preview"): the theme banner,
 * photo or blob, name, @username, templates and hearts. Changes when the profile is republished.
 */
export const alt = "Liffio creator profile";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 300;

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const name = normaliseUsername((await params).username);
  const p = name ? await loadProfile(name) : null;
  const colours = themeColours(p?.look ?? { theme: "sunset", hex: "#F5184C" });
  const templates = p?.stats?.templates ?? p?.templates.length ?? 0;
  const hearts = p?.stats?.hearts ?? null;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 48, padding: "0 80px", background: colours.cg, color: "#fff", fontFamily: "sans-serif" }}>
        <div style={{ width: 200, height: 200, borderRadius: 100, background: "#E4FAFD", border: "8px solid #fff", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flex: "none" }}>
          {p?.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.photo} alt="" width={200} height={200} style={{ objectFit: "cover" }} />
          ) : (
            <div style={{ width: 130, height: 84, borderRadius: "50%", background: blobColour(p?.blob ?? "liffio"), display: "flex", gap: 22, alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 12, height: 32, background: "#160A08", borderRadius: 8 }} />
              <div style={{ width: 12, height: 32, background: "#160A08", borderRadius: 8 }} />
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05 }}>{p?.displayName ?? "Liffio"}</div>
          <div style={{ fontSize: 36, opacity: 0.92 }}>{p ? `@${p.username} · ${templates} templates` : "DM templates on Liffio"}</div>
          {hearts !== null && <div style={{ fontSize: 36, opacity: 0.92 }}>{`♥ ${formatCount(hearts)} hearts`}</div>}
          <div style={{ fontSize: 28, opacity: 0.85, marginTop: 24 }}>liffio.com</div>
        </div>
      </div>
    ),
    { ...size, emoji: "twemoji" },
  );
}
