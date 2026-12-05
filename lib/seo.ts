// The app is a private workspace: search engines and AI crawlers only see
// the doors (sign-in, sign-up) and the public template gallery.
import { catalogFor } from "./template-catalogs";
import { publicTemplates } from "./public-templates";

export const siteUrl = () => (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
export const GITHUB_URL = "https://github.com/Aryan012334/UNPAUSE";

// Indexed pages: always the same for every reader, so no language versions.
export async function publicPaths() {
  const builtIn = Object.keys(catalogFor("en")).map((key) => `/templates/starter-${key}`);
  const published = (await publicTemplates()).map((t) => `/templates/${t.id}`);
  return ["/login", "/register", "/templates", ...builtIn, ...published];
}

export function llmsText() {
  return [
    "# UNPAUSE (app)",
    "",
    "> This is an UNPAUSE instance: a cross-device workspace continuity platform built on an open-source workspace (AGPL-3.0). Save your working context, synchronize it, and resume your workflow on any device. Workspaces are private and need an account; only sign-in, sign-up and the template gallery are public.",
    "",
    "## Links",
    "",
    `- [Template gallery](${siteUrl()}/templates)`,
    `- [Source code](${GITHUB_URL})`,
    "",
  ].join("\n");
}
