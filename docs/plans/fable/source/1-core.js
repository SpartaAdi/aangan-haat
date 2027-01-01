/* F1 prototype · core: words, sample data, signs, small parts, the shell. Invented names only. */
const S = { role: "host", lang: "en", big: false, ideas: false, data: "normal", wide: false, w320: false, old: false,
  scr: "start", arg: null, stack: [], sheet: null, q: "", undo: null };
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const MISS = new Set();
function L(en, v) { let s = en; if (S.lang === "hi") { if (HI[en] == null) MISS.add(en); else s = HI[en]; } if (v) for (const k in v) s = s.split("{" + k + "}").join(v[k]); return s; }
/* dates: the sample's few day and month names, in Hindi where Hindi is on (text only, never attributes) */
const DAYRE = /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun|Jan|Dec)\b/g, DAYHI = { Mon: "सोम", Tue: "मंगल", Wed: "बुध", Thu: "गुरु", Fri: "शुक्र", Sat: "शनि", Sun: "रवि", Jan: "जन॰", Dec: "दिस॰" }, TIMERE = /(\d+(?::\d+)?(?:–\d+(?::\d+)?)?) (PM|AM)\b/g;
const hiDates = (h) => S.lang === "hi" ? h.replace(/>([^<]+)</g, (m, t) => ">" + t.replace(TIMERE, (x, a, b) => (b === "PM" ? "शाम " : "सुबह ") + a + " बजे").replace(DAYRE, (d) => DAYHI[d]) + "<") : h;
const rs = (n) => "₹" + Number(n).toLocaleString("en-IN");
const dot = "\u00a0· ";

const ICONS = {
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  chev: '<path d="M9 6l6 6-6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  today: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M9 13l2.2 2.2L15.5 11"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6M16 4.8a3.5 3.5 0 010 6.4M18 14.5c2 .8 3.2 2.6 3.5 5.5"/>',
  store: '<path d="M4 10v9h16v-9M3 10l2-6h14l2 6M3 10c0 2 3 2.500 4.500 0 1.500 2.500 4.500 2.500 6 0 1.500 2.500 4.500 2.500 6 0M10 19v-5h4v5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', home: '<path d="M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6h-6v6H5a1 1 0 01-1-1z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.6-4.500 3.600-7 8-7s7.400 2.500 8 7"/>', list: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.500 4.500"/>', rupee: '<path d="M7 5h10M7 9.500h10M7 5h3c5 0 5 9 0 9H7l7 6"/>',
  chat: '<path d="M20 12a8 8 0 01-11.800 7L4 20l1-4.200A8 8 0 1120 12z"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>', bell: '<path d="M6 17V11a6 6 0 0112 0v6l1.500 2h-15zM10 21h4"/>',
  swap: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>', pen: '<path d="M4 20l1-4L16.500 4.500a2.100 2.100 0 013 3L8 19z"/>', share: '<path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 002 2h10a2 2 0 002-2v-5"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/>', calx: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M10 12.500l4 4M14 12.500l-4 4"/>',
  calp: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M12 11.500v5M9.500 14h5"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400"/>',
  away: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.5-4 3-6 6.500-6 1.500 0 2.800.4 3.800 1M16 14l5 5M21 14l-5 5"/>', late: '<circle cx="12" cy="13" r="7.500"/><path d="M12 9v4l2.500 1.500M9 3h6"/>',
  tools: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.500 10.900c.5.400.5 1.100.5 2.100h6c0-1 0-1.700.5-2.100A6 6 0 0012 3z"/>', help: '<circle cx="12" cy="12" r="8.500"/><path d="M9.500 9.500a2.500 2.500 0 114 2c-1 .700-1.500 1.200-1.500 2.500M12 17.500v.01"/>',
  shield: '<path d="M12 3l7 3v5.500c0 4.500-3 7.800-7 9.500-4-1.700-7-5-7-9.500V6z"/>', out: '<path d="M14 5h4a1 1 0 011 1v12a1 1 0 01-1 1h-4M10 8l-4 4 4 4M6 12h9"/>',
  doc: '<path d="M7 3h7l4 4v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1zM9 12h6M9 16h6"/>', bank: '<path d="M4 9l8-5 8 5M5 9v9M9.500 9v9M14.500 9v9M19 9v9M3 20h18"/>',
  photo: '<rect x="3.500" y="6" width="17" height="13" rx="2.500"/><circle cx="12" cy="12.500" r="3"/><path d="M8 6l1.500-2h5L16 6"/>', gift: '<rect x="4" y="10" width="16" height="10" rx="1.500"/><path d="M3 7h18v3H3zM12 7v13"/>',
  filter: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>', wifi: '<path d="M3 9c5-5 13-5 18 0M6.500 12.500c3-3 8-3 11 0M10 16c1.200-1.200 2.800-1.200 4 0M3 3l18 18"/>',
  alert: '<path d="M12 4l9 15.500H3zM12 10v4.500M12 17.500v.01"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0012 0M12 17v4"/>', dl: '<path d="M12 4v11M8 11l4 4 4-4M5 20h14"/>',
  qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2.500v2.500H14zM18 18h2v2h-2zM18 14h2M14 19h1.500"/>',
  wait: '<path d="M7 4h10M7 20h10M8 4c0 4 8 4 8 8s-8 4-8 8M16 4c0 4-8 4-8 8s8 4 8 8"/>', pause: '<circle cx="12" cy="12" r="8.500"/><path d="M10 9v6M14 9v6"/>', pct: '<path d="M6 18L18 6"/><circle cx="7.500" cy="7.500" r="2.500"/><circle cx="16.500" cy="16.500" r="2.500"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M11 18h2"/>', pin: '<path d="M12 21c4.500-4.500 7-8 7-11a7 7 0 10-14 0c0 3 2.500 6.500 7 11z"/><circle cx="12" cy="10" r="2.500"/>',
};
const ic = (n, c = "") => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ""}</svg>`;
const MOTIFS = {
  dance: '<path d="M8 17c8 8 24 8 32 0"/><circle cx="12" cy="27" r="4"/><circle cx="20" cy="31" r="4"/><circle cx="28" cy="31" r="4"/><circle cx="36" cy="27" r="4"/>',
  art: '<path d="M30 8l10 10-14 14-10-10z"/><path d="M16 22c-6 2-8 8-8 16 8 0 14-2 16-8"/>',
  music: '<path d="M18 34V12l20-4v22"/><circle cx="13" cy="34" r="5"/><circle cx="33" cy="30" r="5"/>',
  book: '<path d="M24 14c-4-3-9-4-16-4v24c7 0 12 1 16 4 4-3 9-4 16-4V10c-7 0-12 1-16 4zM24 14v24"/>',
  chess: '<circle cx="24" cy="13" r="6"/><path d="M18 22h12M20 22c0 8-4 10-6 16h20c-2-6-6-8-6-16M12 42h24"/>',
  yoga: '<path d="M24 38c-6-4-8-12 0-26 8 14 6 22 0 26zM24 38c-8 2-16-2-18-12 8 0 14 4 18 12zM24 38c8 2 16-2 18-12-8 0-14 4-18 12z"/>',
  tiffin: '<rect x="13" y="15" width="22" height="8.500" rx="2"/><rect x="13" y="23.500" width="22" height="8.500" rx="2"/><rect x="13" y="32" width="22" height="8.500" rx="2"/><path d="M9 40.500V13c0-4 6-7 15-7s15 3 15 7v27.500"/>',
  cake: '<path d="M10 39V27h28v12zM10 33c4 3 6 3 9 0s6-3 9 0 6 3 10 0M24 27v-8M24 11c-3 3-3 6 0 8 3-2 3-5 0-8z"/>',
  snack: '<path d="M8 39l16-24 16 24zM18 31c3 2 9 2 12 0M20 6c-2 2 2 3 0 5M28 6c-2 2 2 3 0 5"/>',
  sweet: '<circle cx="16" cy="32" r="7.500"/><circle cx="32" cy="32" r="7.500"/><circle cx="24" cy="18" r="7.500"/>',
  scissors: '<circle cx="13" cy="35" r="5"/><circle cx="35" cy="35" r="5"/><path d="M16 31L34 8M32 31L14 8"/>',
  mehendi: '<path d="M30 7c10 6 10 23-2 29-8 4-18-1-18-9 0-6 5-10 10-9 5 1 6 7 2 9"/><path d="M36 38c2 2 4 2 6 1"/>',
  candle: '<rect x="17" y="22" width="14" height="19" rx="2"/><path d="M24 22v-4M24 5c-4 4-4 9 0 11 4-2 4-7 0-11z"/>',
  plant: '<path d="M15 30h18l-2 11H17zM24 30V16M24 23c-6 0-10-4-10-10 6 0 10 4 10 10zM24 19c0-5 4-9 10-9 0 6-4 10-10 9z"/>',
  gift: '<rect x="10" y="20" width="28" height="20" rx="2"/><path d="M7 13h34v7H7zM24 13v27M24 13c-6 0-10-2-10-5s6-4 10 5c4-9 10-8 10-5s-4 5-10 5z"/>',
  pot: '<path d="M10 20h28v8c0 7-6 12-14 12s-14-5-14-12zM6 20h36M18 14c-2-2 2-4 0-6M26 14c-2-2 2-4 0-6"/>',
};
const motif = (m) => `<svg viewBox="0 0 48 48" aria-hidden="true">${MOTIFS[m] || MOTIFS.pot}</svg>`;
const KIND = { class: "Classes", food: "Food", service: "Services", made: "Made at home" };
const kindIcon = { class: "dance", food: "tiffin", service: "scissors", made: "candle" };

/* ---------- sample society ---------- */
const PAGES = {
  kathak: { kind: "class", motif: "dance", name: "Meera's Kathak", sub: "Dance", host: "Meera", tower: "B2", photos: 3, trial: 1,
    batches: [{ n: "Beginners", ages: "5–7", days: "Mon, Thu, Fri", time: "5–6 PM", fee: 1500, left: 2 }], about: "Kathak for small children, in a small group at my home." },
  nritya: { kind: "class", motif: "dance", name: "Nritya Dance Class", sub: "Dance", host: "Priya", tower: "A3", photos: 0, trial: 1,
    batches: [{ n: "Little dancers", ages: "5–7", days: "Every day", time: "5–6 PM", fee: 1500, left: 10 }], about: "Kathak for beginners in a small group. An invented page, for trying the app." },
  rang: { kind: "class", motif: "art", name: "Rang Art Class", sub: "Art & craft", host: "Asha", tower: "B9", photos: 2, trial: 1,
    batches: [{ n: "Art", ages: "5–7", days: "Every day", time: "4–5 PM", fee: 1200, left: 9 }], about: "Drawing, colour and clay for small hands." },
  chess: { kind: "class", motif: "chess", name: "Chess Corner", sub: "Chess", host: "Rohan", tower: "B2", photos: 0, trial: 1,
    batches: [{ n: "Saturday club", ages: "8–10", days: "Sat", time: "10–11 AM", fee: 1200, left: 10 }], about: "Saturday chess for children who know the moves." },
  tabla: { kind: "class", motif: "music", name: "Sur Taal Music", sub: "Music", host: "Vikram", tower: "A6", photos: 0, trial: 0,
    batches: [{ n: "Tabla", ages: "8–10", days: "Tue, Thu", time: "6–7 PM", fee: 1800, left: 3 }], about: "Tabla and singing, two evenings a week." },
  sunita: { kind: "food", motif: "tiffin", name: "Sunita's Kitchen", sub: "Healthy meals", host: "Sunita", tower: "B14", photos: 0, fssai: "10000000000000", by: "6 PM",
    menu: [{ n: "Dal, sabzi and 4 rotis", p: 140, u: "plate", al: "contains milk, wheat (gluten)" }, { n: "Rajma and rice", p: 130, u: "plate", al: "" }], about: "Simple home food, cooked fresh every evening." },
  bakes: { kind: "food", motif: "cake", name: "Oven Story", sub: "Cakes & bakes", host: "Farah", tower: "A5", photos: 2, fssai: "10000000000001", by: "a day before",
    menu: [{ n: "Banana walnut loaf", p: 320, u: "500 g", al: "contains wheat (gluten), egg, nuts" }], about: "Cakes to order, a day ahead." },
  stitch: { kind: "service", motif: "scissors", name: "Stitch & Fit", sub: "Tailoring & alterations", host: "Lata", tower: "B6", photos: 0,
    items: [{ n: "Blouse stitching", p: 450, u: "per blouse" }, { n: "Alteration", p: 100, u: "per piece" }], about: "Blouses, alterations and falls. At my home." },
  henna: { kind: "service", motif: "mehendi", name: "Henna by Shabnam", sub: "Mehendi", host: "Shabnam", tower: "A2", photos: 0,
    items: [{ n: "Both hands, simple", p: 500, u: "per person" }], about: "Mehendi for festivals and small functions. I come to your home." },
  glow: { kind: "made", motif: "candle", name: "Glow Candles", sub: "Candles", host: "Isha", tower: "A1", photos: 2,
    items: [{ n: "Soy candle, jasmine", p: 350, u: "each" }, { n: "Tea lights, set of 6", p: 180, u: "set" }], about: "Hand-poured soy candles." },
  greens: { kind: "made", motif: "plant", name: "Balcony Greens", sub: "Plants", host: "Ravi", tower: "B20", photos: 0,
    items: [{ n: "Money plant in a pot", p: 220, u: "each" }], about: "Plants that live on a Gurugram balcony." },
};
const LONG = "Venkatalakshmi's Bharatanatyam & Carnatic Music Academy";
const KIDS = ["Diya", "Aarav", "Advik", "Anaya", "Ishaan", "Kabir", "Kiara", "Myra", "Riya", "Saanvi", "Vihaan", "Zoya"];
const PARENT = { Kabir: "Pooja Sethi", Riya: "Anita Das", Zoya: "Nazia Ali", Advik: "Divya", Anaya: "Ritu", Diya: "Kavya", Kiara: "Sneha" };
const MORE_KIDS = ["Aadhya", "Arjun", "Ira", "Kian", "Meher", "Nikhil", "Pari", "Reyansh", "Samaira", "Tanvi", "Veer", "Yash", "Anvi", "Dhruv", "Eesha", "Gauri", "Hridaan", "Jiya"];
let D; // the class host's own records
function resetData() {
  const long = S.data === "long", full = S.data === "full", empty = S.data === "empty";
  const mk = (n, i, b) => ({ n, b, paid: !["Kabir", "Riya", "Zoya"].includes(n) && !(full && i % 3 === 0), joined: !["Advik", "Zoya", "Anaya"].includes(n) && !(full && i % 4 === 1), parent: PARENT[n] || "Parent", fee: 1500 });
  const b1 = long ? "Beginners (Monday, Thursday and Friday evening)" : "Beginners";
  let st = empty ? [] : KIDS.map((n, i) => mk(long && i === 1 ? "Venkatalakshmi Subramanian" : n, i, 0));
  const batches = [{ n: b1, time: "5–6 PM", days: "Mon, Thu, Fri", seats: 14 }];
  if (full) { batches.push({ n: "Seniors", time: "6–7 PM", days: "Tue, Thu", seats: 20 }, { n: "Adults", time: "7–8 AM", days: "Sat, Sun", seats: 12 });
    MORE_KIDS.forEach((n, i) => st.push(mk(n, i, i < 12 ? 1 : 2))); MORE_KIDS.slice(0, 10).forEach((n, i) => st.push(mk(n + " " + "KRSM"[i % 4] + ".", i + 2, 0))); }
  D = { page: long ? { ...PAGES.kathak, name: LONG } : PAGES.kathak, batches, st, mark: {}, why: {}, allMarked: false, note: empty ? null : { n: "Diya", why: "Sick" },
    cancelled: null, msg: null, trialAsked: false, kid: { st: null }, tools: {}, receipt: null,
    orders: [{ who: "Kapil", where: "B14-302", what: "Dal, sabzi and 4 rotis × 2", amt: 280, done: false, paid: true }, { who: "Mrs Bhalla", where: "B12-104", what: "Rajma and rice × 1", amt: 130, done: false, paid: false },
      { who: "Joseph", where: "A4-901", what: "Dal, sabzi and 4 rotis × 4", amt: 560, done: false, paid: false }], cooking: true,
    su: { kind: null, sub: null, name: "", tower: null, days: [], time: null, ages: null, fee: "", states: {}, about: "", agree: false, sent: false, flat: false } };
  if (D.note) D.mark[D.note.n] = "a", D.why[D.note.n] = D.note.why;
}
const LIST = () => S.data === "empty" ? [] : Object.entries(PAGES).filter(([id]) => !(S.role === "host" && id === "kathak" && false)).map(([id, p]) => ({ id, ...p }));

/* ---------- small parts ---------- */
function sign(p, o = {}) {
  const k = "k-" + p.kind;
  return `<div class="sign ${k} ${o.cls || ""}">${o.bar || ""}<div class="motif">${motif(p.motif)}</div>
    <div class="kind">${esc(L(p.sub || KIND[p.kind]))}</div><div class="name">${esc(p.name || L("Your page's name"))}</div><div class="rule"></div>
    <div class="by">${p.host ? esc(L("by {h}", { h: p.host })) + dot : ""}${p.tower ? esc(L("Tower {t}", { t: p.tower })) : esc(L("Tulip Violet"))}</div></div>`;
}
const mini = (p, c = "") => `<span class="mini k-${p.kind} ${c}">${motif(p.motif)}</span>`;
const btn = (cls, act, label, o = {}) => `<button class="btn ${cls}" data-a="${act}" ${o.arg != null ? `data-v="${esc(o.arg)}"` : ""} ${o.dis ? "disabled" : ""}>${o.ic ? ic(o.ic) : ""}<span>${label}${o.small ? `<small>${o.small}</small>` : ""}</span></button>`;
const chip = (act, v, label, on, extra = "") => `<button class="chip" data-a="${act}" data-v="${esc(v)}" aria-pressed="${on ? "true" : "false"}">${extra}${label}</button>`;
const aplus = () => `<button class="aplus press" data-a="lang" aria-label="${L("Language and text size")}">${S.lang === "hi" ? "En A+" : "हिं A+"}</button>`;
function topBar(title, o = {}) {
  return `<div class="top">${o.back ? `<button class="iconbtn press" data-a="back" aria-label="${L("Back")}">${ic("back")}</button>` : ""}<h1>${esc(title)}</h1>${o.right || ""}${aplus()}</div>`;
}
const pill = (to, label) => `<button class="pill press" data-a="role" data-v="${to}">${ic("swap", "sm")}${label}</button>`;
function tabs(cur) {
  const host = S.role === "host" || S.role === "food";
  const T = host ? [["today", "today", L("Today")], ["people", "users", S.role === "food" ? L("Orders") : L("Students")], ["mypage", "store", L("My page")], ["more", "menu", L("More")]]
    : [["home", "home", L("Home")], ["classes", "list", L("My classes")], ["profile", "user", L("Profile")]];
  return `<nav class="tabs">${T.map(([id, i, l]) => `<button data-a="tab" data-v="${id}" ${cur === id ? 'aria-current="page"' : ""}><i>${ic(i)}</i><span class="tl">${l}</span></button>`).join("")}</nav>`;
}
const stamp = (h, p = "") => `<div class="done"><div class="stamp">${ic("check")}</div><h2>${h}</h2>${p ? `<p>${p}</p>` : ""}</div>`;
const waCopy = (label, act = "wa") => `<div class="row" style="gap:.5rem">${btn("bw", act, label, { ic: "chat" })}<button class="btn b2 sq" data-a="copy" aria-label="${L("Copy")}">${ic("copy")}</button></div>`;
const helpRow = () => `<p style="margin-top:1.5rem"><button class="link" data-a="still" data-v="help">${ic("help", "sm")}${L("Need help? WhatsApp Aditya")}</button></p>`;

/* ---------- router ---------- */
const SCREENS = {}, SHEETS = {}, ACT = {};
const TABROOT = { today: 1, people: 1, mypage: 1, more: 1, home: 1, classes: 1, profile: 1 };
function go(scr, arg = null, push = true) { if (push && S.scr !== scr) S.stack.push([S.scr, S.arg]); S.scr = scr; S.arg = arg; S.sheet = null; S.undo = null; render(true); }
function back() { const p = S.stack.pop(); if (p) { S.scr = p[0]; S.arg = p[1]; } else S.scr = "start"; S.sheet = null; render(true); }
function render(resetScroll) {
  document.documentElement.lang = S.lang; document.documentElement.classList.toggle("big", S.big);
  const fn = SCREENS[S.scr] || SCREENS.start, out = fn(S.arg), v = $("#view"), y = v ? v.scrollTop : 0;
  const foc = document.activeElement && document.activeElement.id;
  $("#app").innerHTML = hiDates(`<button class="sample" data-a="gear"><span>${L("Sample data. Not the real app.")}</span><span class="sw">${L("Switches")}</span></button><div id="view"><div class="scr ${out.cls || ""}">${out.html}</div>${S.sheet ? `<div class="scrim" data-a="close"></div><div class="sheet" role="dialog" aria-modal="true">${SHEETS[S.sheet.id](S.sheet)}</div>` : ""}</div>${out.tab ? tabs(out.tab) : ""}`);
  if (!resetScroll) $("#view").scrollTop = y;
  if (foc && $("#" + foc)) { const e = $("#" + foc); e.focus(); if (e.setSelectionRange && e.value != null) try { e.setSelectionRange(e.value.length, e.value.length); } catch (_) {} }
  panel();
}
function sheet(id, o = {}) { S.sheet = { id, ...o }; render(); }
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-a]"); if (!t || t.disabled) return;
  const a = t.dataset.a, v = t.dataset.v;
  if (ACT[a]) ACT[a](v, t);
});
document.addEventListener("input", (e) => { const t = e.target; if (t.dataset && t.dataset.i && ACT["i:" + t.dataset.i]) ACT["i:" + t.dataset.i](t.value, t); });
Object.assign(ACT, {
  back, close() { S.sheet = null; render(); }, go(v) { go(v); }, tab(v) { S.stack = []; go(v, null, false); },
  lang() { sheet("lang"); }, setlang(v) { S.lang = v; render(); }, setbig(v) { S.big = v === "1"; render(); },
  role(v) { start(v); }, still(v) { go("still", v); }, copy(_, t) { flash(t, L("Copied")); }, wa() { sheet("wa"); },
  noop() {},
});
function flash(t, msg) { const o = t.innerHTML; t.innerHTML = `<span>${ic("check", "sm")}</span>`; t.setAttribute("aria-label", msg); setTimeout(() => { if (t.isConnected) t.innerHTML = o; }, 1100); }
SHEETS.lang = () => `<h2>${L("Language and text size")}</h2><div class="chips" style="margin-bottom:1rem">${chip("setlang", "en", "English", S.lang === "en")}${chip("setlang", "hi", "हिंदी", S.lang === "hi")}</div>
  <div class="chips" style="margin-bottom:1.2rem">${chip("setbig", "0", L("Normal text"), !S.big)}${chip("setbig", "1", L("Bigger text"), S.big)}</div>${btn("bt", "close", L("Done"))}`;
SHEETS.wa = (s) => `<h2>${L("WhatsApp would open now")}</h2><p class="quiet">${L("In the real app this opens WhatsApp with the message ready. Nothing is sent from this sample.")}</p>${s.text ? `<div class="msg">${esc(s.text)}</div>` : ""}${btn("bt", "close", L("Done"))}`;
function start(role) {
  closePanel(); S.role = role; S.stack = []; S.sheet = null; S.q = ""; S.kind = null; S.age = null; S.fromLink = false; resetData();
  const first = { host: "today", food: "today", parent: "home", guest: "home", link: "walink", newhost: "su1" }[role];
  if (role === "link" || role === "newhost") S.roleBase = role; S.scr = first; S.arg = null; render(true);
}

/* ---------- the shell: switches beside the phone ---------- */
const STILLS = [["signin", "Sign in"], ["signname", "Name and ticks"], ["empty", "Nothing here yet"], ["loading", "Loading"], ["error", "Something went wrong"], ["offline", "No internet"], ["alerts", "Phone alerts"], ["sharepic", "Share picture"], ["poster", "Poster"], ["certificate", "Certificate"], ["icon", "Install icon"], ["help", "Need help?"]];
const OLD = { today: "today", attend: "attend", fees: "fees", home: "home", page: "page" };
function panel() {
  const P = (on, a, v, l) => `<button class="pb" data-a="${a}" data-v="${v}" aria-pressed="${on ? "true" : "false"}">${l}</button>`;
  const r = S.role;
  $("#panel").innerHTML = `<button class="pb pclose" data-a="gear">Close</button><h1>Aangan Haat · F1</h1><p>The design Fable proposes, to hold in the hand. Sample data. Not the real app.</p>
  <h2>Start as</h2><div class="pbtns">${P(r === "host", "role", "host", "Class host")}${P(r === "food", "role", "food", "Food host")}${P(r === "parent", "role", "parent", "Parent")}${P(r === "guest", "role", "guest", "Neighbour")}${P(r === "link", "role", "link", "From a WhatsApp link")}${P(r === "newhost", "role", "newhost", "New host: set-up")}</div>
  <h2>Language and text</h2><div class="pbtns">${P(S.lang === "en", "setlang", "en", "English")}${P(S.lang === "hi", "setlang", "hi", "हिंदी")}${P(S.big, "p:big", "", "Bigger text")}</div>
  <h2>Show</h2><div class="pbtns">${P(S.ideas, "p:ideas", "", "With new ideas")}${P(S.old, "p:old", "", "Today's app beside it")}</div>
  <h2>How much is in it</h2><div class="pbtns">${["normal", "empty", "full", "long"].map((d) => P(S.data === d, "p:data", d, { normal: "Normal", empty: "Nothing", full: "Very full", long: "Long names" }[d])).join("")}</div>
  <h2>Screen size</h2><div class="pbtns">${P(!S.w320 && !S.wide, "p:size", "", "Phone")}${P(S.w320, "p:size", "w320", "Small phone, 320")}${P(S.wide, "p:size", "wide", "Computer")}</div>
  <h2>Other screens, still</h2><div class="plist">${STILLS.map(([id, l]) => `<button data-a="p:still" data-v="${id}">${l}</button>`).join("")}</div>
  <h2>Three things to try first</h2><p>1 · Start "From a WhatsApp link" and book the free class.<br>2 · As "Class host", mark attendance with Kiara absent.<br>3 · As "New host", make a sign in two screens.</p>`;
  $("#phone").className = S.wide ? "wide" : S.w320 ? "w320" : "";
  const o = $("#old"), key = OLD[S.scr];
  o.hidden = !(S.old);
  if (S.old) o.innerHTML = key && TODAY_SHOTS[key] ? `<b>Today's app, the same screen</b><img alt="Today's app" src="${TODAY_SHOTS[key]}"><p style="margin-top:8px"><button class="pb" data-a="p:old">Close</button></p>` : `<b>Today's app</b><p>Pictures of today's app are here for the five busiest screens: host Today, Mark attendance, Fees, Home, and a page opened from a link. Open one of them.</p><p style="margin-top:8px"><button class="pb" data-a="p:old">Close</button></p>`;
}
Object.assign(ACT, {
  "p:big"() { S.big = !S.big; render(); }, "p:ideas"() { S.ideas = !S.ideas; render(); }, "p:old"() { S.old = !S.old; closePanel(); render(); },
  "p:data"(v) { S.data = v; const keep = [S.scr, S.arg, S.stack]; resetData(); [S.scr, S.arg, S.stack] = keep; render(true); },
  "p:size"(v) { S.w320 = v === "w320"; S.wide = v === "wide"; render(); }, "p:still"(v) { closePanel(); go("still", v); },
  gear() { $("#panel").classList.toggle("open"); },
});
function closePanel() { $("#panel").classList.remove("open"); }
