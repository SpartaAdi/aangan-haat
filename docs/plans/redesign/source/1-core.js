/* eslint-disable */ // one inline script split in four parts; build.py joins them
// Prototype only. Not app code. Built into ../prototype.html by build.py.
const S = { lang: "en", big: false, look: "a", logo: 1, data: "normal", star: true, bare: false, persona: null, side: "host", stack: [], sheet: null, panel: false, f: {}, fee: null, bf: "all", q: "", cat: "all" };
let D = {};
const T = (e, h) => (S.lang === "hi" ? h : e);
const M = (p) => p.split(".").reduce((o, k) => o[k], MSG[S.lang]);
/* today's words with their blanks filled in: {name}, {n, number}, {n, plural, one {…} other {…}} */
const fill = (s, v, n) => { let o = ""; for (let i = 0; i < s.length; i++) { if (s[i] === "#" && n !== undefined) { o += n; continue; } if (s[i] !== "{") { o += s[i]; continue; } let d = 1, j = i + 1; while (d) { d += s[j] === "{" ? 1 : s[j] === "}" ? -1 : 0; j++; } const [, k, t, r] = s.slice(i + 1, j - 1).match(/^\s*(\w+)\s*(?:,\s*(\w+)\s*(?:,([\s\S]*))?)?$/), x = v[k]; if (t === "plural" || t === "select") { const c = {}; let q = r; while (q.trim()) { const m = q.match(/^\s*(=?\w+)\s*\{/); let e = m[0].length, z = 1; while (z) { z += q[e] === "{" ? 1 : q[e] === "}" ? -1 : 0; e++; } c[m[1]] = q.slice(m[0].length, e - 1); q = q.slice(e); } o += fill(c["=" + x] ?? (t === "select" ? c[x] ?? c.other : x === 1 && c.one !== undefined ? c.one : c.other), v, t === "select" ? n : x); } else o += t === "number" ? x.toLocaleString("en-IN") : x; i = j - 1; } return o; };
const MF = (k, v = {}) => fill(M(k), v);
const desk = () => matchMedia("(min-width:1024px)").matches;
const E = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ic = (n, z = 22, w = 2) => `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
const rs = (n) => "₹" + n.toLocaleString("en-IN");
const WD = [["Thu", "गुरु"], ["Fri", "शुक्र"], ["Sat", "शनि"], ["Sun", "रवि"], ["Mon", "सोम"], ["Tue", "मंगल"], ["Wed", "बुध"]];
// day(o): o days after today, Thu 24 Dec 2026
const day = (o, short) => { const w = WD[((o % 7) + 7) % 7], n = 24 + o, d = n > 31 ? n - 31 : n < 1 ? n + 30 : n, m = n > 31 ? T("Jan", "जन") : n < 1 ? T("Nov", "नव") : T("Dec", "दिस"); return short ? `${T(...w)} ${d}` : `${T(...w)}, ${d} ${m}`; };
const btn = (t, a, c = "", i = "") => `<button class="btn ${c}" data-a="${a}">${i ? ic(i, 20) : ""}<span>${t}</span></button>`;
const link = (t, a, i = "") => `<button class="lk" data-a="${a}">${i ? ic(i, 18) : ""}<span>${t}</span></button>`;
const chip = (t, a, on, i = "") => `<button class="chip ${on ? "on" : ""}" aria-pressed="${!!on}" data-a="${a}">${i ? ic(i, 18) : ""}<span>${t}</span></button>`;
const h2 = (t, n = "", r = "") => `<h2><span>${t}</span>${n !== "" ? `<span class="n">${n}</span>` : ""}${r ? `<span class="r">${r}</span>` : ""}</h2>`;
const star = (n) => `<button class="star" data-a="star|${n}" aria-label="${T("New idea", "नया आइडिया")} ${n}">★ ${T("idea", "आइडिया")}</button>`;
const li = (g, r = "", a = "") => `<li class="li">${a ? `<button class="g" data-a="${a}">${g}</button>` : `<div class="g">${g}</div>`}${r}</li>`;
const nav = (i, t, s, a, r = "") => `<li><button class="li" data-a="${a}">${ic(i)}<span class="g"><span class="nm">${t}</span>${s ? `<span class="xs">${s}</span>` : ""}</span>${r || `<span class="ch">${ic("chevron-right", 20)}</span>`}</button></li>`;
const inp = (k, ph, x = "") => `<input type="text" data-k="${k}" value="${E(S.f[k] || "")}" placeholder="${E(ph)}" ${x}>`;
const plural = (n, a, b) => (n === 1 ? a : b);
/* between two sentences: a full stop, or the Hindi one */
const dot = () => T(". ", "। ");
/* a menu item's facts, on every item: the veg mark with its word, then the allergens as the host ticked them. Names of the 8 come from today's app */
const ALK = { Milk: "milk", Wheat: "gluten", Nuts: "tree_nuts", Sesame: "sesame", Mustard: "mustard", Egg: "egg", Peanuts: "peanuts", Soy: "soy" };
const algs = (ks) => ks.map((k) => M("food.allergen." + k)).join(", ").toLowerCase();
const AL8 = () => Object.keys(MSG.en.food.allergen);
const veg = (m) => { const ks = m.al.split(", ").map((x) => ALK[x]).filter(Boolean), eg = ks.includes("egg"); return `<span class="xs"><span class="nw b"><i class="vm${eg ? " eg" : ""}" aria-hidden="true"></i>${M(eg ? "food.markEgg" : "food.markVeg")}</span> · ${M("states.title")}: ${ks.length ? `${T(`contains ${algs(ks)}`, `इसमें ${algs(ks)} है`)}` : T(`none of the ${AL8().length} allergens listed below`, `नीचे लिखी ${AL8().length} चीज़ों में से कोई नहीं`)}</span>`; };
const al8 = (ms) => (ms.some((m) => !ALK[m.al.split(", ")[0]]) ? `<p class="xs">${T(`The ${AL8().length} allergens`, `एलर्जी वाली ${AL8().length} चीज़ें`)}: ${algs(AL8())}${T(".", "।")}</p>` : "");

/* a menu line's other facts: how long it keeps, or made fresh; how many are left today */
const keeps = (m) => `<span class="xs">${m.sh ? MF("food.keepsFor", { note: T(...m.sh) }) : M("food.fresh")}${m.left !== undefined ? ` · <b>${m.left ? MF("food.left", { n: m.left }) : M("food.soldOut")}</b>` : ""}</span>`;
const DISH = [["Dal, sabzi, 4 rotis, rice", "दाल, सब्ज़ी, 4 रोटी, चावल", 120, "", "Milk, Wheat"], ["Rajma chawal", "राजमा चावल", 110, "", "None of these"], ["Besan ladoo", "बेसन लड्डू", 250, "500 g", "Milk, Nuts", ["15 days in a tin", "डिब्बे में 15 दिन"]], ["Egg curry, 2 rotis", "अंडा करी, 2 रोटी", 140, "", "Egg, Wheat"]];
const mkM = (n) => DISH.slice(0, n).map(([en, hi, pr, u, al, sh], i) => ({ en, hi, pr, u, al, sh, on: true, left: i === 1 && n === 4 ? 6 : undefined }));

/* ---------- sample data ---------- */
const PAR = "Neha Rao,Sonal Mehta,Asha Pillai,Ritu Bansal,Farah Khan,Kiran Joshi,Latika Sen,Pallavi Nair,Gauri Das,Mona Gill,Ruchi Arora,Simran Kaur,Jaya Iyer,Nandita Roy,Swati Kulkarni,Deepa Shah,Leela Menon,Preeti Suri,Anu Thomas,Vidya Hegde,Hema Patil,Isha Malik,Pooja Jain,Rekha Saini,Neha Rao,Tripti Goel,Gauri Das,Shalu Vohra,Bina Dutta,Zara Sheikh,Kavya Reddy,Mitali Bose,Seema Lal,Uma Shetty,Divya Kapoor,Namrata Ojha".split(",");
const NM = ["Riya,Aarav,Diya,Ishaan,Kiara,Vihaan,Anaya,Reyansh,Myra,Advik,Sara,Zoya".split(","), "Tara,Arjun,Pihu,Dev,Navya,Yug,Ira,Rohan,Mahi,Yash,Aditi,Om".split(","), "Kabir,Nisha,Veer,Avni,Siya,Ayaan,Jiya,Krish,Rhea,Shaurya,Tanvi,Neel".split(",")];
const LONG = "Venkatasubramaniam,Om,Anushka-Priyadarshini,Aleksandra,Yug,Mohammed Rayyan,Shivanya,आराध्या,Ira,Lakshmi Narayani,Zoravar,Ed,Gurmehar,Sai Praneeth,Jo,Harshvardhan,Meenakshi,Kritika,Abdulrahman,Tejaswini,Nia,Raghunandan,Ayushmaan,Oviya,Bartholomew".split(",");
let sid = 0;
const BANDS = ["2–4", "5–7", "8–10", "11–13"];
const inAge = (x, r) => { const [a, b] = x.split("–").map(Number), [c, d] = r.split("–").map(Number); return !d || (a <= d && b >= c); };
const ageT = (k) => (k.age ? MF("attendance.ages", { band: k.age }) : M("attendance.adults"));
function mkBatch(id, name, days, time, fee, ages, seats, names, unpaid, parents, today, next) {
  return { id, name, days, time, fee, ages, seats, today, next, kids: names.map((n, i) => ({ id: "s" + ++sid, n, age: /–/.test(ages) ? BANDS.filter((x) => inAge(x, ages))[i % BANDS.filter((x) => inAge(x, ages)).length] : "", tel: "98••• ••" + (100 + sid), since: [[2, "Jun", "जून"], [6, "Jul", "जुल"], [3, "Aug", "अग"], [1, "Sep", "सित"]][i % 4], par: parents[i % parents.length], paid: !unpaid.includes(n), how: "UPI", says: false, joined: ![4, 7, 10].includes(i), b: id, note: "" })) };
}
const DY = { mwt: ["Mon, Wed, Thu", "सोम, बुध, गुरु"], tt: ["Tue, Thu", "मंगल, गुरु"], ss: ["Sat, Sun", "शनि, रवि"], all: ["Mon, Tue, Wed, Thu, Fri", "सोम, मंगल, बुध, गुरु, शुक्र"], sa: ["Sat", "शनि"] };
function seed(p) {
  sid = 0; const dm = S.data;
  D = { p, today: [], batches: [], orders: [], menu: [], wait: [], att: {}, marks: {}, told: {}, tools: { wait: false, second: false, pause: false, disc: false, perc: false, poster: false, tiffin: false, special: false }, fresh: {}, status: "live", child: null, trialsOK: 0, reg: [], pages: [], slots: [], waitl: false, note: { Riya: null }, pfee: "due", nfee: "due", sts: {}, hids: {}, sent: {}, left: [], trials: [], tif: [], upi2: "", upi3: "", removed: 0, mytr: null, kleft: 0, saved: p === "link" ? [] : ["anita"], tw: {}, away: {}, reos: {}, alerts: "ask", prompt: true };
  if (p === "class" || p === "parent" || p === "link") {
    D.me = ["Meera", "Meera Sethi", "B2"]; D.pages = [["Meera's Kathak", "class"]]; D.upi = "meera.kathak@okaxis";
    if (dm === "heavy") {
      const L = (i, k) => LONG.slice(i, i + k).concat(LONG.slice(0, Math.max(0, i + k - 25)));
      D.batches = [mkBatch("b1", "Bharatanatyam and semi-classical, Level 2 (weekday evening)", DY.mwt, "4:30–5:30 PM", 12500, "5–7", 25, L(0, 25), L(0, 9), PAR, 1, 0), mkBatch("b2", "बच्चों की कथक और लोक नृत्य क्लास, शाम का बैच", DY.tt, "6:15–7:15 PM", 2000, "8–10", 25, L(3, 25), L(5, 8), PAR, 1, 0), mkBatch("b3", "Weekend batch", DY.ss, "10–11:30 AM", 2200, "8–13", 30, L(6, 25), L(8, 4), PAR, 0, 2), mkBatch("b4", "Adults", DY.all, "7–8:30 AM", 2500, "18+", 30, L(9, 25), [], PAR, 1, 0), mkBatch("b5", "Show practice for the Diwali evening, seniors only", DY.sa, "5–7 PM", 900, "11–13", 25, L(12, 25), L(12, 3), PAR, 0, 2), mkBatch("b6", "Toddlers", DY.tt, "3–3:45 PM", 1500, "2–4", 25, L(15, 25), [], PAR, 1, 0)];
      D.batches[0].kids[2].note = "absent"; D.batches[0].kids[5].note = "late";
      /* the parent's own child is in this batch */
      if (p !== "class") D.batches.push(mkBatch("b7", "Beginners", DY.mwt, "5–6 PM", 1800, "5–7", 14, NM[0], [], PAR, 1, 0));
    } else if (dm !== "empty") {
      D.batches = [mkBatch("b1", "Beginners", DY.mwt, "5–6 PM", 1800, "5–7", 14, NM[0], ["Riya", "Myra", "Zoya"], PAR, 1, 0), mkBatch("b2", "Juniors", DY.tt, "6:15–7:15 PM", 2000, "8–10", 12, NM[1], ["Dev", "Aditi"], PAR.slice(12), 1, 0), mkBatch("b3", "Weekend batch", DY.ss, "10–11:30 AM", 2200, "8–13", 15, NM[2], ["Veer"], PAR.slice(24), 0, 2)];
      D.batches[0].kids[2].note = "absent"; D.batches[0].kids[8].says = true; D.batches[2].chg = [{ o: 10, k: "off" }];
    } else D.status = "new";
    if (dm !== "empty") { D.wait = [{ t: "trial", n: "Aisha", age: "5–7", by: "Tara", tw: "B9", b: "b1", o: 4 }, { t: "paid" }]; if (dm === "heavy") D.batches[0].kids[4].says = true, D.wait.push({ t: "trial", n: "Aleksandra-Krishnaveni", age: "8–10", by: "Bhuvaneshwari", tw: "A4", b: "b2", o: 5 }, { t: "trial", n: "Om", age: "2–4", by: "Jo", tw: "B24", b: "b3", o: 2 }, { t: "trial", n: "Prabha", adult: 1, by: "Prabha", tw: "B3", b: "b4", o: 1 }); }
  }
  const O = (who, tw, it, at, paid, o = 0) => ({ id: "o" + ++sid, who, tw, fl: who === "Kapil" ? "102" : "", it, at, paid, done: false, o, amt: it.reduce((a, [d, q]) => a + D.menu[d].pr * q, 0) });
  if (p === "food") {
    D.me = ["Anita", "Anita Joshi", "A3"]; D.pages = [["Anita's Kitchen", "food"]]; D.upi = "anita.kitchen@okaxis"; D.menu = dm === "empty" ? [] : mkM(4);
    if (dm === "heavy") { D.menu.unshift({ en: "Undhiyu, puri, kadhi, jeera rice, kachumber and two sweets (festival thali)", hi: "उंधियू, पूरी, कढ़ी, जीरा राइस, कचूमर और दो मिठाई (त्योहार की थाली)", pr: 12500, u: "10 plates", al: "Milk, Wheat, Nuts, Sesame, Mustard", on: true }); D.orders = PAR.slice(0, 18).map((w, i) => O(i % 5 ? w : "Bhuvaneshwari Krishnamurthy-Subramaniam", "B" + (i + 1), i % 3 ? [[1, 2], [2, 1]] : [[0, 1], [1, 3], [3, 2]], i < 10 ? "1 PM" : "7 PM", i % 2 === 0)); }
    else if (dm !== "empty") D.orders = [O("Kapil", "B4", [[0, 2]], "1 PM", false), O("Shalini", "A2", [[0, 1], [2, 1]], "1 PM", true), O("Farhan", "B12", [[1, 2]], "1 PM", false), O("Mrs Bhalla", "B7", [[0, 3], [1, 1]], "7 PM", false), O("Joy", "A5", [[2, 1]], "7 PM", true), O("Kapil", "B4", [[0, 2]], "1 PM", false, 1), O("Farhan", "B12", [[2, 1]], "7 PM", false, -3)];
    else D.status = "new";
    if (dm !== "empty") D.reg = [["Kapil", "B4", [[dm === "heavy" ? 1 : 0, 2]]], ["Mrs Bhalla", "B7", [[0, 3], [1, 1]]], ["Shalini", "A2", dm === "heavy" ? [[0, 1]] : [[0, 1], [2, 1]]]];
  }
  if (p === "two") {
    D.me = ["Kavita", "Kavita Menon", "B11"]; D.pages = [["Colour Corner", "class"], ["Kavita's Tiffin", "food"]]; D.upi = "kavita.b11@okaxis"; D.upi2 = "kavita.tiffin@okaxis"; D.menu = mkM(2);
    D.batches = [mkBatch("b1", "Little Artists", DY.tt, "5:30–6:30 PM", 1500, "5–8", 12, ["Myra", "Yug", "Sara", "Om", "Navya", "Ayaan", "Jiya", "Neel"], ["Yug", "Om", "Jiya"], PAR.slice(8), 1, 0), mkBatch("b2", "Sketch club", DY.sa, "11 AM–12:30 PM", 1800, "9–13", 10, ["Rohan", "Avni", "Dev", "Tanvi", "Krish", "Ira"], ["Avni"], PAR.slice(16), 0, 2)];
    D.orders = [O("Kapil", "B4", [[0, 2]], "7:30 PM", false), O("Uma", "B10", [[0, 1]], "7:30 PM", false), O("Joy", "A5", [[1, 2]], "7:30 PM", true), O("Ritu", "B12", [[0, 1], [1, 1]], "8 PM", false), O("Mrs Bhalla", "B7", [[0, 2]], "8 PM", false)];
    D.reg = [["Kapil", "B4", [[0, 2]]], ["Uma", "B10", [[0, 1]]]];
    D.child = ["Aarav", T("Chess", "चेस"), "6 PM"];
    D.batches[0].kids[1].note = "late";
  }
  /* nov: last month's tiffin money still to come */
  if (hasF() && dm === "all") D.tif = [{ n: "Uma", w: "B10", paid: true, off: 0 }, { n: "Ritu", w: "B12", paid: false, off: 1 }, { n: "Meenal", w: "A1", paid: true, off: 0, nov: 1 }];
  if (dm === "all") {
    for (const k in D.tools) D.tools[k] = true; D.fresh = {}; D.waitl = true;
    const [x, , y] = D.batches; if (x && x.kids[0]) { x.kids[0].disc = x.fee * 0.9; const z = x.kids.filter((k) => !k.paid).pop(); if (z !== x.kids[0]) Object.assign(z, { due: pausedF(z, -16, -8), pz: [-16, -8], lv: [-16, -8] }); }
    if (y) { y.cyc = "per_session"; y.fee = 200; y.kids.forEach((k, i) => (k.cls = i ? 4 + (i % 3) : 5)); }
    /* a second class today: four chosen students on Meera's page, the whole batch on Kavita's */
    if (D.batches[1]) { const s = D.batches[1].today ? D.batches[1] : D.batches[0]; D.slots = [{ id: "slot", b: s.id, time: "7:30–8:30 PM", ids: p === "class" ? s.kids.slice(0, 4).map((k) => k.id) : null }]; if (p === "class") { D.batches[1].chg = [{ o: 4, k: "extra", t: "5–6 PM" }]; D.batches[1].kids[3].note = "late"; } }
  }
  /* "Unusual days": sample data only, so that the lines for rarer moments can be seen */
  if (dm === "odd" && D.batches.length > 2) {
    const [x, y, z] = D.batches, ex = (i, o) => Object.assign(x.kids[i], o);
    x.now = "5:30–6:30 PM"; x.moved = 1; x.chg = [{ o: 0, k: "time", t: x.now }]; ex(3, { only: ["Mon, Wed", "सोम, बुध"] }); ex(5, { note: "leave", lv: [0, 3] }); ex(1, { mk: 1 }); ex(9, { tr: 1, since: [21, "Dec", "दिस"] }); ex(11, { waived: 1 }); ex(4, { nt: 1 }); ex(6, { only: ["Thu", "गुरु"] }); x.seats = 11;
    y.off = 1; y.chg = [{ o: 0, k: "off" }]; y.plan = [[1, 1200], [2, 2000]];
    z.today = 1; z.extra = 1; z.now = "3–4:30 PM"; z.next = 0; z.chg = [{ o: 0, k: "extra", t: z.now }, { o: 10, k: "off" }]; D.marks.b3 = Object.fromEntries(z.kids.slice(0, 3).map((k) => [k.id, "p"])); z.kids[5].lv = [2, 9]; Object.assign(z.kids[0], { waived: 1, paid: false, mk: 1 });
    /* the same week as the parent sees it: no class today, an extra one on Sunday, no Weekend batch on Saturday */
    if (p !== "class") { Object.assign(x, { off: 1, now: "", moved: 0, chg: [{ o: 0, k: "off" }, { o: 3, k: "extra", t: "10–11 AM" }, { o: 4, k: "time", t: "5:30–6:30 PM" }] }); Object.assign(z, { today: 0, extra: 0, now: "", chg: [{ o: 2, k: "off" }, { o: 10, k: "off" }] }); D.marks = {}; }
    D.batches.push(mkBatch("b4", "Toddlers", DY.tt, "6:30–7:15 PM", 0, "2–4", 8, [], [], PAR, 1, 0)); D.batches[3].split = [["Tue 5:30–6:15 PM", "मंगल 5:30–6:15 PM"], ["Thu 6:30–7:15 PM", "गुरु 6:30–7:15 PM"]];
    D.left = [{ id: "sL", n: "Rohit", age: "8–10", par: "Tripti Goel", tel: "98••• ••190", since: [3, "Aug", "अग"], paid: false, joined: true, b: "b2", lo: -6 }]; D.removed = 1;
    D.trials = [{ n: "Ved", age: "5–7", by: "Zara", b: "b1", o: 0 }, { n: "Ishita", age: "8–10", by: "Kiran", b: "b2", o: 0 }];
    D.wait = [{ t: "after", n: "Ira", age: "8–10", by: "Bela", b: "b2", o: -2 }, { t: "trial", n: "Om", age: "2–4", by: "Jo", b: "b3", o: 2 }, { t: "paid" }];
  }
  if (dm === "odd" && D.batches.length > 2 && p === "class") { const k = D.batches[2].kids.filter((x) => !x.joined)[0] || D.batches[2].kids[5]; Object.assign(k, { n: MF("attendance.noName", { tail: "4298" }), anon: 1, joined: false, old: 1, par: "", tel: "98••• •4298" }); D.batches[0].kids[5].nr = "travel"; }
  if (dm === "odd" && p === "parent") D.lv = { kabir: { k: "leave", lv: [16, 17], r: "travel", seen: 1 } };
  if (dm === "heavy" && p === "two") { D.pages.push(["Kavita's Craft Club", "class"]); D.batches[1].pg = 2; D.upi3 = "kavita.craft@okaxis"; }
  if (dm === "heavy" && D.batches[4]) D.batches[4].cyc = "one_time";
  /* two students joined in December, after a trial */
  D.batches.slice(0, 2).forEach((b, i) => { const k = b.kids[10] || b.kids[i ? 4 : 7]; if (k) k.since = [7 + i, "Dec", "दिस"]; });
  if (dm === "odd" && p === "food") { D.menu[1].left = 2; D.menu[2].left = 0; }
  /* the month so far is six times the orders shown; a new order adds one */
  D.o0 = D.orders.map((o) => o.it);
}
/* seats taken = the busiest day; a batch's days and time, also when some days run at another time */
const tk = (b) => (b.kids.length ? Math.max(...b.days[0].split(", ").map((w) => b.kids.filter((k) => !k.only || k.only[0].includes(w)).length)) : 0), bw = (b) => (b.old ? T("From next week: ", "अगले हफ़्ते से: ") : "") + (b.split ? b.split.map((x) => T(...x)).join(" · ") : `${T(...b.days)} · ${b.time}`);
/* the usual time on one day; a new weekly time starts on Monday (day 4), this week keeps the old one */
const usual = (b, o) => { const x = b.old && o < 4 ? b.old : b, w = WN[((o % 7) + 7) % 7], s = x.split && x.split.find((y) => y[0].startsWith(w)); return s ? s[0].slice(4) : x.time; };
const B = (id) => D.batches.find((b) => b.id === id);
const K = (id) => [...D.batches.flatMap((b) => b.kids), ...D.left].find((k) => k.id === id);
const kids = () => D.batches.flatMap((b) => b.kids);
/* a closed page no longer counts */
const openP = () => D.pages.filter((p, i) => stOf(i) !== "closed"), hasC = () => openP().some((p) => p[1] === "class"), hasF = () => openP().some((p) => p[1] === "food");
/* a host with only a service, or only things made at home */
const ownJ = () => (hasC() || hasF() ? "" : (openP().find((p) => /service|made/.test(p[1])) || [])[1] || "");
/* a child who left keeps this month's fee; "No fee this month" is not unpaid; food payments cover the last 30 days, what is still to come, and tiffin */
const feeK = () => [...kids(), ...D.left].filter((k) => !k.tr && (k.cls !== undefined || B(k.b).fee)), unpaidK = () => feeK().filter((k) => !k.paid && !k.waived), unpaidO = () => D.orders.filter((o) => !o.paid);
/* one row for each customer and month; the money stays even if the tool is turned off */
const unpaidT = () => D.tif.flatMap((t) => [t.nov && { t, nov: 1 }, !t.paid && { t, nov: 0 }]).filter(Boolean), tifM = (d) => (d.nov ? T("November", "नवंबर") : T("December", "दिसंबर"));
/* a trial child has no fee. A discount is kept apart from a pause, and a pause starts from the discounted fee, over the child's own class days */
const feeU = (k) => k.disc ?? B(k.b).fee, amt = (k) => (k.waived || k.tr ? 0 : k.cls !== undefined ? k.cls * B(k.b).fee : k.due ?? feeU(k)), TIF = 2600;
const kDays = (k, f, t) => { const b = B(k.b); let n = 0; for (let o = f; o <= t; o++) if (onDay(b, o) && (!k.only || k.only[0].includes(WN[((o % 7) + 7) % 7]))) n++; return n; };
const pausedF = (k, a, z) => { const tot = kDays(k, -23, 7); return Math.round((feeU(k) * (tot - kDays(k, a, z))) / tot); };
const pzT = (k) => { const [a, z] = k.pz; return a === z ? T(`${24 + a} Dec`, `${24 + a} दिस`) : T(`${24 + a}–${24 + z} Dec`, `${24 + a}–${24 + z} दिस`); };
const why = (k) => (k.tr ? "" : k.cls !== undefined ? MF("fees.sessions", { n: k.cls, fee: rs(B(k.b).fee) }) : k.disc || k.pz ? MF("roster.feeLineReason", { fee: rs(B(k.b).fee), final: rs(amt(k)), reason: [k.disc && "10% " + M("roster.reasons.sibling"), k.pz && MF("feePause.paused", { dates: pzT(k) })].filter(Boolean).join(" · ") }) : "");
const per = (b) => M("roster.perCycle." + (b.cyc || "monthly")), feeT = (b) => (b.fee ? `${rs(b.fee)} ${per(b)}` : M("roster.free"));
/* who is due today: not the ones who come on other days; plus who was added for today */
const here = (b) => b.kids.filter((k) => k.add || (b.xids ? b.xids.includes(k.id) : !k.only || b.extra || k.only[0].includes("Thu"))), bt = (b) => b.now || usual(b, 0), pageOf = (b) => (D.pages.filter((p) => p[1] === "class").length > 1 ? D.pages[b.pg || 0][0] : "");
/* each page keeps its own batches, UPI ID and state */
const bsOf = (i) => D.batches.filter((b) => (b.pg || 0) === +i), clsP = () => D.pages.map((p, i) => [p[0], i, p[1]]).filter((p) => p[2] === "class" && stOf(p[1]) !== "closed"), upiOf = (i) => [D.upi, D.upi2, D.upi3][+i || 0] ?? D.upi, stOf = (i) => D.sts[i] || D.status, foodI = () => D.pages.findIndex((p) => p[1] === "food"), pgB = (b) => D.pages[b.pg || 0][0];
/* an adult student has no parent line. A tower, or the clubhouse */
const adK = (k) => { const b = B(k.b); return !!b && !/–/.test(b.ages); }, twT = (t) => (t === "club" ? M("listing.clubhouse") : `${T("Tower", "टावर")} ${t}`), pgTw = (i) => D.tw[i] ?? D.me[2];
const twF = (o) => o.tw + (o.fl ? "-" + o.fl : ""), giveB = (o, s) => o.it.forEach(([d, q]) => { const m = D.menu[d]; if (m && m.left !== undefined) m.left = Math.max(0, m.left + s * q); });
/* second and third classes of today, each with its own time, students and marks */
const slotsB = (b) => D.slots.filter((x) => x.b === b.id), slotI = (id) => D.slots.find((x) => x.id === (id || "slot")) || D.slots[0], slotN = (x) => M("slot.n" + (slotsB(B(x.b)).indexOf(x) + 2)), slotW = (x) => `${slotN(x)}${x.ids ? ` · ${M("slot.picked")}` : ""}`, slotA = (a, x) => (x.id === "slot" ? a : `${a}|${x.id}`), slotM = (x) => D.marks[x.id] || {};
const slotK = (x) => (x.ids ? B(x.b).kids.filter((k) => x.ids.includes(k.id)) : B(x.b).kids);
const upiF = () => D.upi2 || D.upi, foodP = () => D.pages.find((p) => p[1] === "food")[0];
const dish = (i) => T(D.menu[i].en, D.menu[i].hi);
const items = (o) => o.it.map(([d, q]) => `${q} × ${dish(d)}`).join(", ");
const joined = (b) => b.kids.filter((k) => k.joined).length;

/* ---------- moving around ---------- */
const cur = () => S.stack[S.stack.length - 1];
function go(n, ...a) { const c = cur(); if (c) c.y = scr.scrollTop; S.stack.push({ n, a, y: 0 }); S.sheet = null; draw(true); }
function tab(n) { S.stack = [{ n, a: [], y: 0 }]; S.sheet = null; draw(true); }
function back() { if (S.stack.length > 1) S.stack.pop(); else S.stack = [{ n: "start", a: [], y: 0 }]; S.sheet = null; draw(true); }
function sheet(n, ...a) { S.sheet = { n, a }; draw(); const h = $("sheet").querySelector("h2"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); h.style.outline = "none"; } $("sheet").scrollTop = 0; }
let tt; function toast(m, u) { S.undo = u; const t = $("toast"); t.innerHTML = `<span>${m}</span>${u ? `<button data-a="undo">${T("Undo", "वापस लें")}</button>` : ""}`; t.classList.toggle("hi", !!S.sheet); t.style.setProperty("--up", $("foot").offsetHeight + $("bar").offsetHeight + 8 + "px"); t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), u ? 6000 : 3500); }
const $ = (i) => document.getElementById(i);
const PATHS = {}; // screens
const SH = {}; // sheets
const A = { go, tab, back, sheet, undo() { if (S.undo) S.undo(); S.undo = null; $("toast").classList.remove("on"); draw(); }, close() { S.sheet = null; draw(); }, star(n) { sheet("star", n); }, set(k, ...v) { S.f[k] = v.join("|"); draw(); }, tog(k) { S.f[k] = !S.f[k]; draw(); } };

function bar() {
  const c = S.stack[0]; if (!c || ["start", "setup", "p"].includes(c.n) && S.persona === "link" && !S.signed || c.n === "start" || cur().n === "setup" || cur().n === "signin") return "";
  const smp = ["jtoday", "jpay"].includes(cur().n) && !D.pages.some((p) => p[1] === cur().a[0]) ? cur().a[0] : "", jk = smp || ownJ();
  const t2 = jk ? ["people", "clipboard-list", MF("catalog.logTitle", { kind: jk })] : hasC() && hasF() ? ["people", "users", T("People", "लोग")] : hasF() ? ["people", "clipboard-list", T("Orders", "ऑर्डर")] : ["people", "users", T("Students", "स्टूडेंट")];
  const L = S.side === "host" ? [["today", "calendar-check", T("Today", "आज")], t2, ["page", "store", T("My page", "मेरा पेज")], ["more", "menu", T("More", "और")]] : [["home", "house", T("Home", "होम")], ["classes", "calendar-check", T("My classes", "मेरी क्लास")], ["profile", "user", T("Profile", "प्रोफ़ाइल")]];
  return L.map(([n, i, t]) => { const on = smp ? n === "today" : c.n === n; return `<button class="${on ? "on" : ""}" ${on ? 'aria-current="page"' : ""} data-a="${smp ? (on ? `go|jtoday|${smp}` : "note|sketch") : `tab|${n}`}"><i>${ic(i, 23, on ? 2.4 : 2)}</i><span>${t}</span></button>`; }).join("");
}
const lt = () => `<button class="lt" data-a="sheet|lang" aria-label="${T("Language and text size", "भाषा और अक्षरों का साइज़")}">${S.lang === "hi" ? "En" : "हिं"}<b>&nbsp;A+</b></button>`;
const HOST = ["class", "food", "two"];
function top(s) {
  if (!s.t && !s.sub) return "";
  if (s.sub) return `<button class="ib" data-a="back" aria-label="${T("Back", "वापस")}">${ic("arrow-left", 24)}</button><h1>${s.t || ""}</h1>${lt()}`;
  const pill = HOST.includes(S.persona) ? `<button class="pill" data-a="flip">${ic("arrow-left-right", 17)}${S.side === "host" ? T("Resident", "निवासी") : T("Host", "होस्ट")}</button>` : "";
  const si = !S.signed && cur().n === "home" ? `<button class="pill" data-a="signin">${M("home.signIn")}</button>` : "";
  const bell = S.side === "res" && S.signed ? `<button class="ib" data-a="go|alerts" aria-label="${T("Alerts, 1 new", "अलर्ट, 1 नया")}">${ic("bell", 23)}<span class="dot"></span></button>` : "";
  return `<h1>${s.t}</h1>${pill}${si}${bell}${lt()}`;
}
A.flip = () => { S.side = S.side === "host" ? "res" : "host"; tab(S.side === "host" ? "today" : "home"); };
let lastSheet = "";
/* changes only what is different, so the box someone is typing in (and its keyboard) stays alive */
function morph(a, b) {
  const x = [...a.childNodes], y = [...b.childNodes];
  y.forEach((n, i) => {
    const o = x[i];
    if (!o) return a.append(n);
    if (o.nodeName !== n.nodeName) return o.replaceWith(n);
    if (n.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; return; }
    for (const t of [...o.attributes]) if (!n.hasAttribute(t.name)) o.removeAttribute(t.name);
    for (const t of [...n.attributes]) if (o.getAttribute(t.name) !== t.value) o.setAttribute(t.name, t.value);
    if (/^(INPUT|TEXTAREA)$/.test(n.nodeName)) { if (o !== document.activeElement) o.value = n.nodeName === "INPUT" ? n.getAttribute("value") || "" : n.textContent; return; }
    morph(o, n);
  });
  x.slice(y.length).forEach((o) => o.remove());
}
const put = (el, html, fresh) => { if (fresh) { el.innerHTML = html; return; } const t = document.createElement("template"); t.innerHTML = html; morph(el, t.content); };
function draw(fresh) {
  const r = document.documentElement; r.classList.toggle("big", S.big); r.lang = S.lang; r.dataset.look = S.look;
  const w = document.body.classList; w.toggle("bare", S.bare); w.toggle("nostar", !S.star); w.toggle("desk", desk());
  const act = document.activeElement, key = act && act.dataset ? act.dataset.k : null, pos = key ? act.selectionStart : 0;
  const c = cur(), s = PATHS[c.n](...c.a), keep = scr.scrollTop;
  put($("top"), top(s), fresh); $("top").className = s.sub ? "sub" : "";
  put(scr, s.b, fresh); put($("foot"), s.f || "", fresh); put($("bar"), bar()); $("bar").setAttribute("aria-label", T("Main", "मुख्य"));
  scr.scrollTop = fresh ? c.y : keep;
  if (fresh) { scr.classList.remove("fade"); void scr.offsetWidth; if (!s.still) scr.classList.add("fade"); }
  const sh = $("sheet"), on = !!S.sheet;
  if (on) { const id = S.sheet.n + S.sheet.a[0]; put(sh, SH[S.sheet.n](...S.sheet.a), id !== lastSheet); if (id !== lastSheet) sh.scrollTop = 0; lastSheet = id; } else lastSheet = "";
  sh.classList.toggle("on", on); $("scrim").classList.toggle("on", on); sh.setAttribute("aria-hidden", !on);
  $("demo").innerHTML = `<span>${T("Sample data. Not the real app.", "नमूना डेटा। असली ऐप नहीं।")}</span><button data-a="sheet|panel">${T("Look", "रूप")}</button><button data-a="restart">${T("Restart", "फिर से")}</button>`;
  if (key) { const el = document.querySelector(`[data-k="${key}"]`); if (el && el !== document.activeElement) { el.focus({ preventScroll: true }); try { el.setSelectionRange(pos, pos); } catch { /* number boxes have no caret */ } } }
}
let scr;
function start() {
  scr = $("scr");
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]"); if (!b) return;
    window.__taps = (window.__taps || 0) + 1;
    const [f, ...a] = b.dataset.a.split("|"); if (A[f]) A[f](...a); else console.error("no action", f);
  });
  document.addEventListener("input", (e) => { const k = e.target.dataset.k; if (!k) return; S.f[k] = e.target.value; if (e.target.dataset.live !== undefined) draw(); if (k === "code" && e.target.value.replace(/\D/g, "").length === 6) A.codeOK(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && S.sheet) A.close(); });
  matchMedia("(min-width:1024px)").addEventListener("change", () => draw());
  const h = new URLSearchParams(location.hash.slice(1));
  for (const k of ["lang", "look", "data"]) if (h.get(k)) S[k] = h.get(k);
  if (h.get("logo")) S.logo = +h.get("logo"); S.big = h.get("big") === "1"; if (h.get("star") === "0") S.star = false; S.bare = h.get("bare") === "1";
  if (h.get("p")) A.as(h.get("p")); else tab("start");
  if (h.get("s")) { const [n, ...a] = h.get("s").split("|"); if (["today", "people", "page", "more", "home", "classes", "profile"].includes(n)) tab(n); else go(n, ...a); }
  if (h.get("sh")) sheet(...h.get("sh").split("|"));
}
A.restart = () => { S.persona = null; S.signed = false; S.f = {}; tab("start"); };
A.as = (p) => { S.persona = p; S.f = {}; S.fee = null; S.bf = "all"; S.q = ""; S.cat = "all"; S.signed = p !== "link"; seed(p); S.side = HOST.includes(p) ? "host" : "res"; if (p === "link") { S.stack = [{ n: "p", a: ["meera"], y: 0 }]; S.sheet = null; draw(true); } else tab(S.side === "host" ? "today" : "home"); };

/* a single long name shrinks instead of breaking in the middle */
const fit = (t) => (Math.max(...String(t).replace(/<[^>]*>/g, "").split(/[\s-]+/).map((w) => w.length)) > 13 || String(t).length > 40 ? ' style="font-size:1.1875rem"' : "");
