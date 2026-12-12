/**
 * S9c Part 0 · Vercel Speed Insights: real-phone speed numbers (LCP, INP, CLS, FCP, TTFB) per route pattern.
 *
 * How it loads: the root layout prints two plain <script> tags (SpeedInsightsTags) — no npm package and no client
 * component, so no app JS chunk grows anywhere. The browser then fetches Vercel's own script, async, after the page
 * is parsed (`defer`), so it never blocks the first paint. (The @vercel/speed-insights React component was tried
 * first: webpack put it in the root layout's shared chunk, +1.4 KB on every screen including Today.)
 *
 * Off on the four host daily screens (Today, Mark attendance, Fees, Message): they have a +0 KB rule (Aditya,
 * 12 Dec 2026: "S9d turns it on there if the bundle diet frees the room"). The layout reads the path from
 * PATH_HEADER (set by src/proxy.ts) and prints nothing there. If someone taps into them from another screen (the
 * script is then already loaded), `beforeSend` drops their data points.
 *
 * Privacy: no custom events. Every data point's URL is rewritten to its route pattern (e.g. /p/[code]/[[...slug]],
 * /join/[token]) with no query string or hash, so search words, invite tokens and ids never leave the phone.
 */
export const PATH_HEADER = "x-aangan-path";

/** Vercel's script, served by Vercel itself once Speed Insights is enabled for the project. */
export const SPEED_INSIGHTS_SRC = "/_vercel/speed-insights/script.js";

const OFF = /^\/host\/(today|attendance|fees|message)(\/|$)/;

/** True on the host daily screens (and anything under them). */
export function speedInsightsOff(path: string): boolean {
  return OFF.test(path);
}

/** Only on Vercel (Production and previews): locally the script doesn't exist. SPEED_INSIGHTS=1 forces it (KB checks). */
export function speedInsightsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (env.SPEED_INSIGHTS === "0") return false;
  return env.SPEED_INSIGHTS === "1" || !!env.VERCEL_ENV;
}

/**
 * Runs in the browser before Vercel's script (plain ES5, no imports). It sets up Vercel's queue (window.si / siq, as
 * @vercel/speed-insights does) and registers beforeSend: drop the host daily screens; send the route pattern only.
 * Every dynamic route of src/app is listed; a new one must be added here (speed.test.ts checks the list).
 */
export const SPEED_INSIGHTS_INLINE = `(function(){
var OFF=${OFF.toString()};
var R=[
[/^\\/p\\/[^/]+(\\/.*)?$/,"/p/[code]/[[...slug]]"],
[/^\\/join\\/[^/]+$/,"/join/[token]"],
[/^\\/claim\\/[^/]+$/,"/claim/[token]"],
[/^\\/activities\\/[^/]+$/,"/activities/[enrollment]"],
[/^\\/ideas\\/[^/]+$/,"/ideas/[slug]"],
[/^\\/admin\\/ideas\\/[^/]+$/,"/admin/ideas/[slug]"],
[/^\\/admin\\/drafts\\/(?!new$)[^/]+$/,"/admin/drafts/[id]"],
[/^\\/host\\/batches\\/(?!new$)[^/]+$/,"/host/batches/[id]"],
[/^\\/host\\/batches\\/(?!new\\/)[^/]+\\/(add|edit|time)$/,"/host/batches/[id]/$1"]
];
function route(p){for(var i=0;i<R.length;i++){if(R[i][0].test(p))return p.replace(R[i][0],R[i][1]);}return p;}
window.si=window.si||function(){(window.siq=window.siq||[]).push([].slice.call(arguments));};
window.si("beforeSend",function(e){var u;try{u=new URL(e.url);}catch(x){return null;}
if(OFF.test(u.pathname))return null;var p=route(u.pathname);
var o={};for(var k in e)o[k]=e[k];o.url=u.origin+p;o.route=p;return o;});
})();`;
