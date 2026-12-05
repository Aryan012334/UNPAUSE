import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy · UNPAUSE",
  description: "How UNPAUSE stores and synchronizes workspace recovery checkpoints.",
  robots: { index: true, follow: true },
};

const pageStyle = {
  minHeight: "100vh",
  background: "#080b16",
  color: "#eef1ff",
  padding: "72px 24px",
  fontFamily: "var(--font-ui, system-ui, sans-serif)",
} as const;

const contentStyle = { maxWidth: 760, margin: "0 auto", lineHeight: 1.7 } as const;

export default function PrivacyPage() {
  return (
    <main style={pageStyle}>
      <article style={contentStyle}>
        <a href="/" style={{ color: "#a5b4fc" }}>← UNPAUSE</a>
        <h1 style={{ fontSize: "clamp(2rem, 5vw, 3.25rem)", lineHeight: 1.1, marginTop: 32 }}>Privacy and recovery data</h1>
        <p style={{ color: "#b8c1d9" }}>
          This page describes the Recovery Engine. Workspace content and account data are handled by the application and its configured instance storage.
        </p>

        <h2>What a checkpoint contains</h2>
        <p>
          The current app capture includes the active workspace, page and route, scroll position, and editor position where available. The checkpoint schema can also represent record, view, filter and panel references, but these are not all wired into automatic capture. Draft text is not copied or stored.
        </p>
        <p>
          Checkpoints are validated before saving. Passwords, authentication tokens and secret-shaped fields are rejected. Do not put sensitive form contents in recovery context.
        </p>

        <h2>Where checkpoints are stored</h2>
        <p>
          The browser first stores checkpoints in IndexedDB on that device. When online, an authenticated request can synchronize them to the instance database. A checkpoint that has not synchronized remains on its originating browser; another device cannot retrieve it yet.
        </p>
        <p>
          The server associates a checkpoint with the signed-in account and verifies workspace membership when it is saved and retrieved. Workspace and page permissions are checked again before restoration. The server keeps up to 20 recent checkpoints per user; older server checkpoints are pruned. The browser keeps recent synchronized history and retains unsynchronized checkpoints until they can be synchronized.
        </p>

        <h2>Limits</h2>
        <p>
          Recovery restores supported interface context, not a copy of the workspace’s underlying content. Draft text restoration is not implemented or verified. If access to a workspace or page has changed, protected context is not restored.
        </p>

        <p style={{ marginTop: 40 }}>
          <a href="https://github.com/Aryan012334/UNPAUSE" style={{ color: "#a5b4fc" }}>Source code</a>
          {" · "}
          <a href="https://www.gnu.org/licenses/agpl-3.0.html" style={{ color: "#a5b4fc" }}>AGPL-3.0 licence</a>
        </p>
      </article>
    </main>
  );
}
