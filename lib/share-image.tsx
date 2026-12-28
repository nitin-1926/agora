import { ImageResponse } from "next/og";

export const shareImageSize = { width: 1200, height: 630 };

/** The card shown when a page is shared: a title over the prompt's own words cut in stone. */
export function shareImage({ title, footer, inscription }: { title: string; footer: string; inscription: string }) {
  const letters = inscription.toUpperCase().replace(/[^\x20-\x7e]/g, " ").replace(/\s+/g, " ").slice(0, 160).split("");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#f6f8f8", color: "#181e21" }}>
        <div style={{ height: 268, display: "flex", flexWrap: "wrap", overflow: "hidden", background: "#dde1e4", color: "#6d7980", padding: "26px 60px" }}>
          {letters.map((letter, i) => (
            <div key={i} style={{ width: 36, height: 54, display: "flex", justifyContent: "center", fontSize: 28 }}>
              {letter}
            </div>
          ))}
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "44px 60px 48px" }}>
          <div style={{ fontSize: title.length > 60 ? 48 : 64, lineHeight: 1.12, letterSpacing: "-0.02em" }}>{title.slice(0, 110)}</div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 30, color: "#596369" }}>
            <div>{footer}</div>
            <div style={{ color: "#ba3d17" }}>Agora</div>
          </div>
        </div>
      </div>
    ),
    // The default is a year; an edited or unpublished prompt would keep its old card.
    { ...shareImageSize, headers: { "Cache-Control": "public, max-age=0, must-revalidate" } }
  );
}
