import { ImageResponse } from "next/og";
import { loadTemplate } from "@/lib/templates-data.server";
import { creditText, formatCount, isPublicId, kindLabel } from "@/lib/templates-store";

/** The link preview for liffio.com/t/{id}: icon tile in the card colour, name, description, credit. */
export const alt = "Instagram DM template on Liffio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 300;

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = isPublicId(id) ? await loadTemplate(id) : null;
  const name = t?.name ?? "Instagram DM templates";
  const icon = t && !t.icon.startsWith("lucide:") && t.icon ? t.icon : "💬";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, background: "#FBF9F5", color: "#160A08", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
          <div style={{ width: 140, height: 140, borderRadius: 36, background: t?.colour ?? "#F3EEE8", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 76 }}>{icon}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 900 }}>
            <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.05 }}>{name}</div>
            {t && <div style={{ fontSize: 30, color: "#625551" }}>{`${kindLabel(t.kind)} · by ${creditText(t.credit)} · ${formatCount(t.uses)} uses`}</div>}
          </div>
        </div>
        {t?.description ? <div style={{ fontSize: 34, color: "#2b1d1a", lineHeight: 1.35 }}>{t.description}</div> : <div />}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontWeight: 700, fontSize: 36 }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: "linear-gradient(135deg,#FF7C49,#F5184C,#B20D8F)" }} />
            Liffio
          </div>
          <div style={{ color: "#625551" }}>{t ? `liffio.com/t/${t.id}` : "liffio.com/templates"}</div>
        </div>
      </div>
    ),
    { ...size, emoji: "twemoji" },
  );
}
