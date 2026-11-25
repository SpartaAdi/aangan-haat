// Renders the Aangan Haat app icons from one SVG using the pre-installed Chromium.
// Usage: pnpm icons   (writes public/icons/*.png, src/app/apple-icon.png, src/app/icon.png)
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const fontPath = require.resolve("@fontsource/baloo-2/files/baloo-2-devanagari-800-normal.woff2");
const font = readFileSync(fontPath).toString("base64");

// Violet tile, marigold toran along the top, white "आ" (Aangan) in Baloo 2.
const svg = (size, { maskable }) => {
  const pad = maskable ? size * 0.1 : 0; // keep artwork inside the maskable safe zone
  const radius = maskable ? 0 : size * 0.22;
  const inner = size - pad * 2;
  const flags = 7;
  const fw = inner / flags;
  const colours = ["#FFB020", "#FFFFFF", "#FFB020", "#FFFFFF", "#FFB020", "#FFFFFF", "#FFB020"];
  const toranY = pad + inner * 0.16;
  const tri = colours
    .map((c, i) => {
      const x = pad + i * fw;
      return `<path d="M${x + fw * 0.12} ${toranY} L${x + fw * 0.88} ${toranY} L${x + fw / 2} ${toranY + fw * 0.8} Z" fill="${c}" opacity="${c === "#FFFFFF" ? 0.85 : 1}"/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs><style>@font-face{font-family:B;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:800}</style></defs>
    <rect width="${size}" height="${size}" rx="${radius}" fill="#5B2EE0"/>
    <line x1="${pad}" y1="${toranY}" x2="${size - pad}" y2="${toranY}" stroke="#FFB020" stroke-width="${size * 0.012}"/>
    ${tri}
    <text x="50%" y="${pad + inner * 0.86}" text-anchor="middle" font-family="B" font-weight="800" font-size="${inner * 0.62}" fill="#FFFFFF">आ</text>
  </svg>`;
};

const targets = [
  { file: "public/icons/icon-192.png", size: 192, maskable: false },
  { file: "public/icons/icon-512.png", size: 512, maskable: false },
  { file: "public/icons/icon-maskable-512.png", size: 512, maskable: true },
  // iOS ignores transparency and rounds corners itself, so the Apple icon is full-bleed.
  { file: "src/app/apple-icon.png", size: 180, maskable: true },
  { file: "src/app/icon.png", size: 64, maskable: false },
];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg(t.size, t)}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  const buf = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: t.size, height: t.size } });
  writeFileSync(t.file, buf);
  console.log("wrote", t.file);
}
await browser.close();
