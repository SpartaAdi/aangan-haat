import { createHmac, randomUUID } from "node:crypto";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import withSerwistInit from "@serwist/next";
import withBundleAnalyzerInit from "@next/bundle-analyzer";

// Locale lives in a cookie (no /en or /hi in URLs), see src/i18n/request.ts.
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// Serwist needs webpack, so production builds run `next build --webpack`.
// In `next dev` (Turbopack) the service worker is off.
const revision = process.env.VERCEL_GIT_COMMIT_SHA ?? randomUUID();
const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
  additionalPrecacheEntries: [{ url: "/~offline", revision }],
  // Never auto-reload when the network returns: it would wipe half-filled forms.
  reloadOnOnline: false,
});

// R5a: every button that saves has an id that Next.js makes from a key, and it makes a new key every 14 days, or when a
// build has no cache. A copy of the app that was open meanwhile then says "Not saved · Retry", and no Retry can help. So
// the key stays the same: made one way from the database secret (never stored or shown), new only when that one is new.
if (process.env.SUPABASE_SECRET_KEY) {
  process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY ??= createHmac("sha256", process.env.SUPABASE_SECRET_KEY).update("aangan server actions v1").digest("base64");
}

// S9d: module sizes per chunk. Off unless ANALYZE=true (never in CI or on Vercel).
// Writes .next/analyze/client.json (and .html); scripts/perf/bundle-report.mjs reads it.
const withBundleAnalyzer = withBundleAnalyzerInit({
  enabled: process.env.ANALYZE === "true",
  openAnalyzer: false,
  analyzerMode: "json",
});

const securityHeaders = [
  // Resident-only app: keep every page out of search engines.
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Never print server-action arguments (they include phone numbers and sign-in codes), even in dev.
  logging: { serverFunctions: false },
  // F2: the letter shaper (WebAssembly) runs as it is from node_modules; bundling it would lose its .wasm file.
  serverExternalPackages: ["harfbuzzjs"],
  // The WhatsApp preview picture reads its two fonts from disk at run time.
  // S7c: the legal pages read their text (content/legal/<version>/*.md) from disk at run time.
  outputFileTracingIncludes: {
    // F2: and the font with Devanagari, for a Hindi name on the picture.
    // F3: never a path through node_modules/<package>/ here. With pnpm that folder is a link, and Vercel refuses a
    // package that holds a link and files "inside" it (Production failed so on 1 Jan 2027: invalid_zip_file). Next.js
    // finds the shaper's real files (harfbuzz.js, harfbuzz.wasm, index.mjs under .pnpm) by itself.
    // scripts/check-traced-links.mjs holds this in CI.
    "/og/p/[code]": ["./src/app/og/fonts/*.woff", "./src/app/og/fonts/*.ttf", "./src/app/og/mark.svg"],
    "/terms": ["./content/legal/**/*.md"],
    "/privacy": ["./content/legal/**/*.md"],
    "/contact": ["./content/legal/**/*.md"],
    "/host-agreement": ["./content/legal/**/*.md"],
    "/ideas/disclaimer": ["./content/legal/**/*.md"],
    "/ideas/[slug]": ["./content/legal/**/*.md"],
  },
  // F3: the small loader file that EVERY page downloads first lists each on-tap file with its fingerprint. 16 letters of
  // fingerprint per file cost every page about 9 bytes each, for 58 files. 8 letters (4 billion values, and the file's
  // number stands in front) tell two releases of one file apart just as surely, and give Home and Mark attendance back
  // more than run 1 took (44 and 42 bytes). Only files loaded later get the shorter name; a page's first files keep theirs.
  webpack(config, { isServer, dev }) {
    if (!isServer && !dev) config.output.chunkFilename = "static/chunks/[name].[contenthash:8].js";
    return config;
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Claim links carry a one-time key in the address: never pass it on to another site.
      { source: "/claim/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "Cache-Control", value: "private, no-store" }] },
      // S5 parent invite links: same rules as claim links.
      { source: "/join/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "Cache-Control", value: "private, no-store" }] },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default withBundleAnalyzer(withSerwist(withNextIntl(nextConfig)));
