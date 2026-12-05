import type { MetadataRoute } from "next";

// The web app manifest for UNPAUSE.
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const icon = [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }];
  return {
    name: "UNPAUSE",
    short_name: "UNPAUSE",
    description: "Save your working context. Synchronize it. Resume your workflow.",
    start_url: "/",
    display: "standalone",
    background_color: "#0d0d14",
    theme_color: "#6366f1",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
    id: "/",
    scope: "/",
    shortcuts: [
      { name: "Capture", short_name: "Capture", description: "Save a checkpoint of your current work", url: "/#capture", icons: icon },
      { name: "New page", short_name: "New page", url: "/#new", icons: icon },
      { name: "Search", short_name: "Search", url: "/#search", icons: icon },
    ],
    share_target: {
      action: "/share-target",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
  };
}
