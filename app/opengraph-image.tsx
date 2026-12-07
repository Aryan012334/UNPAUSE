import { ImageResponse } from "next/og";

// The preview image for links to the app (sign-in, templates).
export const alt = "UNPAUSE — Never lose your flow.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// UNPAUSE brand mark SVG (inline, no external asset needed)
const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs><rect width="32" height="32" rx="8" fill="url(#g)"/><rect x="9" y="8" width="4.5" height="16" rx="1.5" fill="#fff"/><rect x="18.5" y="8" width="4.5" height="16" rx="1.5" fill="#fff" opacity=".75"/></svg>`;

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: "#0d0d14",
          color: "#f4f3ff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/svg+xml;base64,${Buffer.from(mark).toString("base64")}`} width={72} height={72} alt="" />
          <span style={{ fontSize: 42, fontWeight: 700, letterSpacing: 4, color: "#f4f3ff" }}>UNPAUSE</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 72, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05, color: "#f4f3ff" }}>
            Your work deserves a way back.
          </div>
          <div style={{ fontSize: 32, color: "#a5b4fc", lineHeight: 1.3 }}>
            Save your working context. Synchronize it. Resume your workflow across devices.
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ height: 4, width: 120, background: "#6366f1", borderRadius: 2 }} />
          <span style={{ fontSize: 18, color: "#6366f1" }}>Made by Aryan</span>
        </div>
      </div>
    ),
    size,
  );
}
