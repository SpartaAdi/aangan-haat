// Turns the logo files in docs/brand/*.svg into the app's PNG icons, the favicon and the share picture.
// Usage: pnpm icons   (docs/brand/build.py draws the SVG files; docs/brand/BRAND.md says what each one is for)
import { chromium } from "@playwright/test";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const VIOLET = "#5B2EE0", PAGE = "#FFF9F1", INK = "#1E1A2B", GREY = "#55506A";
const file = (name) => readFileSync(`docs/brand/${name}.svg`, "utf8").trim();
/** The drawing without its <svg> frame, so it can stand inside another one. */
const inner = (name) => file(name).replace(/^<svg[^>]*><title>[^<]*<\/title>/, "").replace(/<\/svg>$/, "");
const letterAndFloor = inner("mark-tile").replace(/^<path[^>]*>/, ""); // the tile's own square is the first path

const frame = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 100 100">${body}</svg>`;
// Sized from the middle (50, 51.5), where the letter with its line is optically centred.
const sized = (k, body) => `<g transform="translate(50 50) scale(${k}) translate(-50 -51.5)">${body}</g>`;
const full = (k) => frame(`<rect width="100" height="100" fill="${VIOLET}"/>${sized(k, letterAndFloor)}`);
const tile = frame(inner("mark-tile"));
const white = (k) => frame(sized(k, inner("mark-white")));

const targets = [
  { file: "public/icons/icon-192.png", size: 192, svg: tile },
  { file: "public/icons/icon-512.png", size: 512, svg: tile },
  // Android cuts its own shape: everything that matters stays inside the middle 80 %.
  { file: "public/icons/icon-maskable-512.png", size: 512, svg: full(0.76) },
  // One colour: Android 13 paints it in the phone's own colours. Only the shape counts.
  { file: "public/icons/icon-monochrome-512.png", size: 512, svg: white(0.76) },
  // The small sign in Android's top bar when an alert comes in.
  { file: "public/icons/badge-96.png", size: 96, svg: white(1.05) },
  // iPhone rounds the corners itself.
  { file: "src/app/apple-icon.png", size: 180, svg: full(0.9), copy: "apple-touch-180.png" },
  { file: "src/app/icon.png", size: 64, svg: tile, copy: "icon-64.png" },
  { file: "docs/brand/icons/favicon-48.png", size: 48, svg: tile },
];

const font = (pkg, subset, weight) => {
  const [name, dir] = pkg;
  const path = require.resolve(`@fontsource/${dir}/files/${dir}-${subset}-${weight}-normal.woff2`);
  return `@font-face{font-family:${name};src:url(data:font/woff2;base64,${readFileSync(path).toString("base64")}) format('woff2');font-weight:${weight}}`;
};
const share = `<style>${font(["Mukta", "mukta"], "latin", 500)}
  body{margin:0;width:1200px;height:630px;background:${PAGE};display:flex;align-items:center;gap:64px;padding:0 88px;box-sizing:border-box;font-family:Mukta;color:${INK}}
  .t{width:300px;height:300px;flex:none}.w{height:96px;display:block}.h{height:78px;display:block;margin-top:26px;opacity:.92}
  p{margin:36px 0 0;font-size:40px;line-height:1.3;font-weight:500;color:${GREY}} svg{width:auto;height:100%}</style>
  <div class="t">${file("mark-tile")}</div>
  <div><div class="w">${file("wordmark-en")}</div><div class="h">${file("wordmark-hi")}</div>
  <p>Classes, food and services from<br>neighbours in Tulip Violet</p></div>`;

mkdirSync("docs/brand/icons", { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
const shoot = async (html, width, height) => {
  await page.setViewportSize({ width, height });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width, height } });
};
for (const t of targets) {
  const png = await shoot(`<body style="margin:0;height:100vh;background:transparent">${t.svg}</body>`, t.size, t.size);
  writeFileSync(t.file, png);
  if (!t.file.startsWith("docs/")) writeFileSync(`docs/brand/icons/${t.copy ?? t.file.split("/").pop()}`, png);
  console.log("wrote", t.file);
}
const picture = await shoot(share, 1200, 630);
writeFileSync("src/app/opengraph-image.png", picture);
copyFileSync("src/app/opengraph-image.png", "docs/brand/share-1200x630.png");
await browser.close();

// favicon.ico for browsers that ask for it by that name: one 48 px PNG in an ICO frame.
const png = readFileSync("docs/brand/icons/favicon-48.png");
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2); // an icon
head.writeUInt16LE(1, 4); // one picture
head.writeUInt8(48, 6);
head.writeUInt8(48, 7);
head.writeUInt16LE(1, 10);
head.writeUInt16LE(32, 12);
head.writeUInt32LE(png.length, 14);
head.writeUInt32LE(22, 18);
writeFileSync("src/app/favicon.ico", Buffer.concat([head, png]));
console.log("wrote the share picture and favicon.ico");
