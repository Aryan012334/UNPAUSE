// Rasterize the canonical UNPAUSE SVG mark for PWA and Apple touch icons.
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const svg = await readFile(new URL("../public/icon.svg", import.meta.url));
const assets = [
  ["../public/icons/icon-192.png", 192],
  ["../public/icons/icon-512.png", 512],
  ["../public/icons/apple-touch-icon.png", 180],
];

await Promise.all(assets.map(async ([path, size]) => {
  await sharp(svg).resize(Number(size), Number(size)).png().toFile(fileURLToPath(new URL(path, import.meta.url)));
}));
