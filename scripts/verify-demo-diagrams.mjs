import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import { Window } from "happy-dom";

// Mermaid's sanitizer expects the browser build of DOMPurify. Provide a DOM
// before importing Mermaid so this check follows the same parser path as the UI.
const browser = new Window();
globalThis.window = browser;
globalThis.document = browser.document;
globalThis.DOMParser = browser.DOMParser;
const { default: mermaid } = await import("mermaid");

const dataDirectory = resolve(process.env.UNPAUSE_DATA_DIR || "./data");
const db = new DatabaseSync(resolve(dataDirectory, "unpause.sqlite"), { readOnly: true });
const pages = db.prepare(`
  SELECT p.title,d.html FROM pages p
  JOIN documents d ON d.page_id=p.id
  JOIN workspaces w ON w.id=p.workspace_id
  WHERE p.deleted_at IS NULL AND d.html LIKE '%data-mermaid%'
    AND (w.name='My workspace' OR w.name LIKE 'UNPAUSE%')
  ORDER BY w.name,p.title
`).all();
db.close();

const decode = (s) => s
  .replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'")
  .replace(/&gt;/g, ">")
  .replace(/&lt;/g, "<")
  .replace(/&amp;/g, "&");
const diagrams = [];
for (const page of pages) {
  const matches = [...page.html.matchAll(/data-mermaid="([\s\S]*?)"/g)];
  for (let i = 0; i < matches.length; i++) diagrams.push({ title: page.title, chart: decode(matches[i][1]) });
}

mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });
const errors = [];
for (const diagram of diagrams) {
  try {
    await mermaid.parse(diagram.chart);
  } catch (error) {
    errors.push({ title: diagram.title, error: String(error?.message || error).slice(0, 1200) });
  }
}

console.log(JSON.stringify({ diagrams: diagrams.length, parsed: diagrams.length - errors.length, errors }, null, 2));
if (errors.length) process.exitCode = 1;
