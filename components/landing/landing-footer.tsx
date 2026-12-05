import type { CSSProperties } from "react";

export function LandingFooter() {
  return (
    <footer style={footerStyle} aria-label="Site footer">
      <div style={containerStyle}>
        <div style={topRow}>
          <div>
            <div style={brandRow}>
              <UnpauseLogoMark size={22} />
              <span style={brandName}>UNPAUSE</span>
            </div>
            <p style={tagline}>Never lose your flow.</p>
            <p style={credit}>Made by Aryan</p>
          </div>
          <nav aria-label="Footer navigation">
            <ul style={linkList}>
              <li><a href="/login" style={linkStyle}>Sign in</a></li>
              <li><a href="/register" style={linkStyle}>Register</a></li>
              <li>
                <a href="https://github.com/Aryan012334/UNPAUSE" style={linkStyle} target="_blank" rel="noopener noreferrer">
                  Source code
                </a>
              </li>
              <li>
                <a href="https://www.gnu.org/licenses/agpl-3.0.html" style={linkStyle} target="_blank" rel="noopener noreferrer">
                  AGPL-3.0 Licence
                </a>
              </li>
            </ul>
          </nav>
        </div>
        <div style={bottomRow}>
          <p style={provenance}>
            UNPAUSE is a modified version of the{" "}
            <a href="https://github.com/yannicschuller/flowplan" style={inlineLinkStyle} target="_blank" rel="noopener noreferrer">
              Flowplan
            </a>{" "}
            open-source workspace (AGPL-3.0, © Yannic Schuller). The source code for
            this instance is available at the{" "}
            <a href="https://github.com/Aryan012334/UNPAUSE" style={inlineLinkStyle} target="_blank" rel="noopener noreferrer">
              UNPAUSE repository
            </a>.
            Third-party notices are preserved in THIRD_PARTY_NOTICES.md.
          </p>
        </div>
      </div>
    </footer>
  );
}

function UnpauseLogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="lg-footer" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#lg-footer)" />
      <rect x="9" y="8" width="4.5" height="16" rx="1.5" fill="#ffffff" />
      <rect x="18.5" y="8" width="4.5" height="16" rx="1.5" fill="#ffffff" opacity=".75" />
      <path d="M9 26.5 L16 29 L23 26.5" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity=".5" />
    </svg>
  );
}

const footerStyle: CSSProperties = {
  borderTop: "1px solid rgba(99,102,241,0.12)",
  padding: "40px 0 24px",
  background: "rgba(13,13,20,0.9)",
};
const containerStyle: CSSProperties = { maxWidth: 1100, margin: "0 auto", padding: "0 24px" };
const topRow: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 32, marginBottom: 32 };
const brandRow: CSSProperties = { display: "flex", alignItems: "center", gap: 8, marginBottom: 6 };
const brandName: CSSProperties = { fontWeight: 800, fontSize: 14, letterSpacing: 3, color: "#f4f3ff" };
const tagline: CSSProperties = { fontSize: 12, color: "#6366f1", margin: "0 0 4px" };
const credit: CSSProperties = { fontSize: 12, color: "rgba(165,180,252,0.5)", margin: 0 };
const linkList: CSSProperties = { listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 };
const linkStyle: CSSProperties = { color: "#a5b4fc", textDecoration: "none", fontSize: 13 };
const bottomRow: CSSProperties = { borderTop: "1px solid rgba(99,102,241,0.08)", paddingTop: 20 };
const provenance: CSSProperties = { fontSize: 11, color: "rgba(165,180,252,0.4)", lineHeight: 1.7, margin: 0 };
const inlineLinkStyle: CSSProperties = { color: "rgba(165,180,252,0.6)", textDecoration: "underline" };
