/* F1 prototype · a neighbour's screens: Home, a page, a trial, my classes, profile */
ICONS.heart = '<path d="M12 20s-7-4.500-7-10a4 4 0 017-2.500A4 4 0 0119 10c0 5.500-7 10-7 10z"/>';
const EXTRA = [["class", "book", "Bright Minds Tuition", "Tuition", "Neha", "B11"], ["class", "yoga", "Morning Yoga", "Yoga", "Gita", "A4"], ["class", "art", "Little Picassos", "Art & craft", "Ruchi", "B17"], ["class", "music", "Guitar with Sam", "Music", "Sam", "B3"], ["class", "book", "Phonics Fun", "Tuition", "Alka", "B22"],
  ["food", "snack", "Chaat Junction", "Snacks", "Manju", "B8"], ["food", "sweet", "Mithai Ghar", "Sweets", "Pushpa", "A6"], ["food", "tiffin", "Annapurna Tiffin", "Tiffin", "Rekha", "B19"], ["service", "scissors", "Perfect Fit Tailors", "Tailoring & alterations", "Salma", "B1"], ["made", "gift", "Wrap It Up", "Gifts", "Tina", "B13"], ["made", "plant", "Terrace Farm", "Plants", "Om", "A3"]];
function pages() {
  if (S.data === "empty") return { kathak: PAGES.kathak, nritya: PAGES.nritya, sunita: PAGES.sunita };
  const o = { ...PAGES };
  if (S.data === "long") o.nritya = { ...o.nritya, name: LONG }, o.kathak = { ...o.kathak, name: LONG };
  if (S.data === "full") EXTRA.forEach(([kind, motif, name, sub, host, tower], i) => { o["x" + i] = { kind, motif, name, sub, host, tower, photos: i % 3, trial: 1, fssai: kind === "food" ? "1" : "", by: "6 PM", about: "An invented page, for trying the app.",
    batches: [{ n: "Batch 1", ages: ["5–7", "8–10", "11–13"][i % 3], days: "Mon, Wed", time: "5–6 PM", fee: 1000 + i * 100, left: i % 4 }], menu: [{ n: "Dal, sabzi and 4 rotis", p: 120 + i * 5, u: "plate", al: "" }], items: [{ n: "Alteration", p: 100 + i * 10, u: "per piece" }] }; });
  return o;
}
const me = () => S.role === "guest" ? { name: "Kapil", tower: "B14", kids: [] } : { name: "Meera", tower: "B2", kids: [{ n: "Tara", age: "5–7" }] };
const shown = () => S.data === "empty" ? [] : Object.entries(pages()).map(([id, p]) => ({ id, ...p }));
const fromP = (p) => L("from {p}", { p: `<b>${rs(Math.min(...(p.menu || p.items).map((i) => i.p)))}</b>` });
function lrow(p) {
  const b = p.batches && p.kind === "class" ? p.batches[0] : null, cook = S.ideas && p.kind === "food" && (p.host !== "Sunita" || D.cooking);
  const l2 = b ? `${L(p.sub)}${dot}${b.ages} ${L("yrs")}${dot}${b.time}` : L(p.sub);
  const l3 = b ? `<b>${rs(b.fee)}</b> ${L("per month")}${b.left ? dot + L("{n} seats left", { n: b.left }) : dot + L("Full")}` : fromP(p) + (p.kind === "food" ? dot + (cook ? `<span class="tag g">${L("Cooking today")}</span>` : L("Order by {t}", { t: L(p.by) })) : "");
  return `<button class="lst press" data-a="open" data-v="${p.id}">${mini(p)}<span class="grow"><span class="tag n tw">${p.tower}</span><span class="t">${esc(p.name)}</span><br><span class="s">${l2}</span><br><span class="p">${l3}</span></span>${ic("chev", "sm")}</button>`;
}
const SHELF = [["class", "Classes"], ["food", "Food"], ["service", "Services"], ["made", "Made at home"]];
function homeList() {
  const all = shown(), q = S.q.trim().toLowerCase(), k = S.kind || "all", age = S.age;
  if (!all.length) return `<div class="plain"><i>${ic("store")}</i><h2>${L("Nothing is listed yet")}</h2><p class="quiet" style="margin-bottom:1rem">${L("Be the first. Or tell us what you need, and neighbours who could run it will see it.")}</p>${btn("b1", "ask", L("Tell us what you need"))}</div>`;
  const hit = (p) => (!q || [p.name, p.sub, p.host, L(p.sub)].concat(S.ideas ? (p.menu || p.items || []).map((i) => i.n + " " + L(i.n)) : []).join(" ").toLowerCase().includes(q)) && (!age || (p.kind === "class" && p.batches[0].ages === age)) && (k !== "saved" || (D.saved || {})[p.id]);
  const own = (p) => (p.tower === me().tower ? 0 : 1), list = all.filter(hit).sort((a, b) => own(a) - own(b));
  if (!list.length) return `<div class="plain"><i>${ic(k === "saved" ? "heart" : "search")}</i><h2>${k === "saved" ? L("Nothing saved yet") : L("Nothing for “{q}” yet", { q: esc(S.q) })}</h2><p class="quiet" style="margin-bottom:1rem">${k === "saved" ? L("Tap the heart on a page to keep it here.") : L("Try one word, like dance or tiffin. Or tell us what you need.")}</p>${btn("b1", k === "saved" ? "kind" : "ask", k === "saved" ? L("Look around") : L("Tell us what you need"), { arg: "all" })}</div>`;
  if (q || age || k === "saved") return `<p class="quiet" style="margin-top:.8rem">${L("{n} found", { n: list.length })}</p>${list.map(lrow).join("")}`;
  return SHELF.filter(([id]) => k === "all" || k === id || (k === "service" && id === "made")).map(([id, t]) => { const l = list.filter((p) => p.kind === id); if (!l.length) return ""; const cut = k === "all" ? 3 : 99;
    return `<div class="shelf"><div class="sh">${mini({ kind: id, motif: kindIcon[id] }, "s")}<b>${L(t)}</b><span class="quiet">${l.length}</span></div>${l.slice(0, cut).map(lrow).join("")}${l.length > cut ? `<button class="link" data-a="kind" data-v="${id}">${L("See all {n}", { n: l.length })}${ic("chev", "sm")}</button>` : ""}</div>`; }).join("");
}
SCREENS.home = () => {
  const who = me(), k = S.kind || "all", parent = who.kids.length > 0, t = D.trials || {};
  const html = `<div class="top"><span class="logo" style="width:2.2rem;height:2.2rem;font-size:1.25rem" aria-hidden="true">अ</span>${S.role === "guest" ? "<h1>Aangan Haat</h1>" : `<span class="spacer"></span>` + pill("host", L("Host"))}${aplus()}</div><div class="toran" aria-hidden="true"></div>
    <p class="quiet" style="margin-top:.5rem">${L("Namaste, {n}", { n: who.name })}${dot}${L("Tower {t}", { t: who.tower })}, Tulip Violet</p>
    ${parent && S.data !== "empty" ? kidCard(true) : ""}${Object.keys(t).map((id) => `<button class="waitc press" data-a="open" data-v="${id}">${ic("gift")}<span class="grow">${L("Free trial asked")}${dot}${esc(pages()[id].name)}${dot}${t[id].day}</span>${ic("chev", "sm")}</button>`).join("")}
    <label class="find" style="margin-top:.9rem">${ic("search")}<input id="hq" data-i="hq" value="${esc(S.q)}" placeholder="${L("Search dance, tiffin, tuition, tailoring…")}" autocomplete="off" enterkeyhint="search"></label>
    <div class="chips slide" style="margin-top:.6rem" role="group" aria-label="${L("What kind")}">${[["all", "All"], ["class", "Classes"], ["food", "Food"], ["service", "Services & made at home"]].map(([id, l]) => chip("kind", id, L(l), k === id)).join("")}${chip("kind", "saved", L("Saved"), k === "saved", ic("heart", "sm"))}<button class="chip" data-a="filters">${ic("filter", "sm")}${S.age ? S.age + " " + L("yrs") : L("Filters")}</button></div>
    <div id="hlist">${homeList()}</div>
    ${shown().length ? `<p style="margin-top:1rem"><button class="link" data-a="ask">${L("Can't find it? Tell us what you need")}</button></p>` : ""}
    <button class="card row press" style="width:100%;margin-top:1rem" data-a="role" data-v="newhost">${mini({ kind: "made", motif: "gift" }, "s")}<span class="grow"><b>${L("Run something from home?")}</b><br><span class="quiet">${L("Make your page. Free.")}</span></span>${ic("chev", "sm")}</button>`;
  return { html, tab: "home" };
};
ACT["i:hq"] = (v) => { S.q = v; const h = $("#hlist"); if (h) h.innerHTML = homeList(); };
Object.assign(ACT, {
  kind(v) { S.kind = v; S.q = ""; render(); }, open(id) { go("page", id); }, filters() { sheet("filters"); }, age(v) { S.age = S.age === v ? null : v; render(); },
  ask() { sheet("ask"); }, asksend() { S.sheet = { id: "ask", sent: 1 }; render(); },
  save(id) { D.saved = D.saved || {}; D.saved[id] = !D.saved[id]; render(); },
});
SHEETS.filters = () => { const n = shown().filter((p) => p.kind === "class" && (!S.age || p.batches[0].ages === S.age)).length;
  return `<h2>${L("Filters")}</h2><p class="quiet">${L("Child's age")}</p><div class="chips" style="margin:.4rem 0 1rem">${["3–4", "5–7", "8–10", "11–13", "14–17"].filter((a) => shown().some((p) => p.kind === "class" && p.batches[0].ages === a)).map((a) => chip("age", a, a + " " + L("yrs"), S.age === a)).join("")}</div>${btn("b1", "close", S.age ? L("Show {n} classes", { n }) : L("Show everything"))}`; };
SHEETS.ask = (s) => s.sent ? `${stamp(L("Noted"), L("Neighbours who could run it will see that somebody asked. No name is shown."))}${btn("bt", "close", L("Done"))}`
  : `<h2>${L("What are you looking for?")}</h2><textarea class="field" placeholder="${L("For example: chess for a 9-year-old, on weekends")}"></textarea><div style="height:.8rem"></div>${btn("b1", "asksend", L("Send"))}`;

/* A page, as a neighbour sees it (also what a WhatsApp link opens) */
SCREENS.page = (id) => {
  const p = pages()[id] || PAGES.nritya, saved = (D.saved || {})[id], t = (D.trials || {})[id], own = id === "kathak" && S.role !== "guest";
  const bar = `<div class="bar"><button class="iconbtn press" style="margin-left:0" data-a="back" aria-label="${L("Back")}">${ic("back")}</button><span class="spacer"></span><button class="iconbtn press" style="margin:0" data-a="save" data-v="${id}" aria-pressed="${!!saved}" aria-label="${L("Save")}"><svg class="ic" viewBox="0 0 24 24" ${saved ? 'style="fill:#fff"' : ""}>${ICONS.heart}</svg></button><button class="iconbtn press" style="margin:0" data-a="wa" aria-label="${L("Share")}">${ic("share")}</button><button class="aplus press" style="color:#fff" data-a="lang">${S.lang === "hi" ? "En A+" : "हिं A+"}</button></div>`;
  const photos = p.photos ? `<div class="photos" aria-label="${L("Photos of the space")}">${"<div></div>".repeat(p.photos)}</div>` : "";
  let body, cta;
  if (p.kind === "class") {
    body = `${p.trial ? `<div class="openb">${ic("gift")}<span>${L("First class free")}</span></div>` : ""}<h2>${L("Batches")}</h2>${batchRows(p)}${photos}<h2>${L("About")}</h2><p>${esc(L(p.about))}</p>
      <h2>${L("Host states")}</h2>${statesRows()}<p class="quiet" style="margin-top:.3rem">${L("Aangan doesn't check these.")}</p>
      <h2>${L("Where")}</h2><p>${L("Tower {t}", { t: p.tower })}, Tulip Violet. <span class="quiet">${L("You see the flat number once your trial is confirmed.")}</span></p>`;
    cta = own ? btn("b2", "tab", L("This is your page. Change it in My page"), { arg: "mypage" }) : t ? `<div class="bandok">${ic("check")}<span class="grow">${L("Request sent")}${dot}${t.day}</span></div><div class="fine">${L("{h} answers in the app. You get an alert.", { h: p.host })}</div>`
      : `${btn("b1", "trial", L("Book free trial"), { arg: id })}<div class="fine">${L("Free trial · no payment now")}</div>`;
  } else if (p.kind === "food") {
    const cook = S.ideas && (p.host !== "Sunita" || D.cooking);
    body = `${S.ideas ? `<div class="openb" ${cook ? "" : 'style="background:var(--sand);color:var(--ink2)"'}>${ic(cook ? "check" : "clock")}<span>${cook ? L("Cooking today") + dot + L("Order by {t}", { t: L(p.by) }) : L("Not cooking today")}</span></div>` : ""}
      <p style="margin-top:1rem"><span class="tag n">${L("FSSAI reg. no. on file")}</span></p><h2>${L("Menu")}</h2>${menuRows(p)}${photos}<h2>${L("About")}</h2><p>${esc(L(p.about))}</p>
      <h2>${L("How to order")}</h2><p>${L("You order on WhatsApp. Pay {name} directly.", { name: p.host })} ${S.ideas ? "" : L("Order by {t}", { t: L(p.by) }) + "."}</p>`;
    cta = `${btn("bw", "wa", L("Order on WhatsApp"), { ic: "chat" })}<div class="fine">${L("You pay {name} directly.", { name: p.host })}</div>`;
  } else {
    body = `<h2>${L("Prices")}</h2>${p.items.map((m) => `<div class="batch"><div class="r1"><b>${esc(L(m.n))}</b><span><b class="num" style="font-size:1.15rem">${rs(m.p)}</b> <span class="quiet">${L(m.u)}</span></span></div></div>`).join("")}${photos}<h2>${L("About")}</h2><p>${esc(L(p.about))}</p>`;
    cta = `${btn("bw", "wa", L("Ask on WhatsApp"), { ic: "chat" })}<div class="fine">${L("You pay {name} directly.", { name: p.host })}</div>`;
  }
  const tail = `<p class="quiet" style="margin-top:1.4rem">${L("On Aangan since {m}", { m: "Dec 2026" })}${p.kind === "class" ? dot + L("{n} classes held", { n: 60 }) : ""}</p>
    ${p.kind === "class" && !own ? `<button class="link" data-a="wa">${ic("chat")}${L("Ask {h} on WhatsApp", { h: p.host })}</button>` : ""}
    <p class="quiet" style="margin:.4rem 0 1rem">${["Report this page", "Terms", "Privacy", "Complaints"].map((x) => `<span style="text-decoration:underline;text-underline-offset:3px">${L(x)}</span>`).join(dot)}</p>`;
  return { html: `${sign(p, { cls: "bleed" + (S.fromLink ? " hang" : ""), bar })}${body}${tail}<div class="cta">${cta}</div>`, tab: S.role === "link" ? null : "home" };
};
const CONSENT = "I'm {child}'s parent or guardian. I agree that Aangan keeps {child}'s first name and age group, and shares them with {host} for this trial. Attendance is kept only if we join. I can remove us any time.";
const CONSENT_CLASS = "I'm {child}'s parent or guardian. I agree that Aangan keeps {child}'s first name and age group, and shares them with {host} for this class. Attendance is deleted 90 days after {child} leaves the class. I can remove us any time.";
const TDAYS = ["Mon, 4 Jan", "Tue, 5 Jan", "Wed, 6 Jan"];
SHEETS.trial = (s) => {
  const p = pages()[s.pid], b = p.batches[0], who = me(), has = who.kids.length > 0, kid = has ? who.kids[0].n : (s.name || "").trim(), ok = s.agree && kid && (has || s.age);
  return `<h2>${L("Free trial")}${dot}${esc(L(b.n))}</h2><p class="quiet">${b.time}${dot}${L("Which day?")}</p><div class="chips slide" style="margin-top:.4rem;margin-bottom:.7rem">${TDAYS.map((d) => chip("tday", d, d, s.day === d)).join("")}</div>
    ${has ? `<div class="chips slide" style="align-items:center"><span class="quiet">${L("For")}</span>${chip("noop", "", `${who.kids[0].n}${dot}${who.kids[0].age} ${L("yrs")}`, true)}${chip("noop", "", L("Another child"), false, ic("plus", "sm"))}</div>`
      : `<label class="lab" for="tname" style="margin-top:0">${L("Child's first name")}</label><input id="tname" class="field" data-i="tname" value="${esc(s.name || "")}" autocomplete="off"><div class="chips" style="margin-top:.6rem">${["3–4", "5–7", "8–10", "11–13"].map((a) => chip("tage", a, a + " " + L("yrs"), s.age === a)).join("")}</div>`}
    <button class="consent" role="checkbox" aria-checked="${!!s.agree}" data-a="tagree"><span class="bx">${s.agree ? ic("check", "sm") : ""}</span><span id="tcons">${esc(L(CONSENT, { child: kid || L("my child"), host: p.host }))}</span></button>
    <p style="margin:-.6rem 0 .4rem"><button class="link" style="font-size:.95rem" data-a="noop">${L("How we keep it (Privacy)")}</button></p>
    ${btn("b1", "trialsend", L("Request trial") + dot + s.day, { dis: !ok })}<p class="quiet" style="text-align:center;margin-top:.4rem">${L("Free trial · no payment now")}</p>`;
};
ACT["i:tname"] = (v) => { S.sheet.name = v; const c = $("#tcons"), p = pages()[S.sheet.pid]; if (c) c.textContent = L(CONSENT, { child: v.trim() || L("my child"), host: p.host }); const b = $(".sheet .btn.b1"); if (b) b.disabled = !(S.sheet.agree && v.trim() && S.sheet.age); };
Object.assign(ACT, {
  trial(pid) { sheet("trial", { pid, day: TDAYS[0], agree: false }); }, tday(d) { S.sheet.day = d; render(); }, tage(a) { S.sheet.age = a; render(); }, tagree() { S.sheet.agree = !S.sheet.agree; render(); },
  trialsend() { const s = S.sheet; D.trials = D.trials || {}; D.trials[s.pid] = { day: s.day }; S.fromLink = false; go("trialdone", s.pid); },
  trialcancel(pid) { delete D.trials[pid]; back(); },
});
SCREENS.trialdone = (pid) => { const p = pages()[pid], t = D.trials[pid], b = p.batches[0];
  const step = (on, t1, t2) => `<button class="${on ? "ok" : ""}" data-a="noop"><span class="n">${on ? ic("check", "sm") : ""}</span><span class="grow" style="text-align:left"><b>${t1}</b>${t2 ? `<br><span class="quiet">${t2}</span>` : ""}</span></button>`;
  return { tab: S.role === "link" ? null : "home", html: `${topBar(p.name, { back: 1 })}${stamp(L("Request sent"), L("{h} answers in the app. You get an alert.", { h: p.host }))}
    <div class="todo">${step(1, L("You asked for a free trial"), t.day + dot + b.time)}${step(0, L("{h} says yes, or offers another day", { h: p.host }), "")}${step(0, L("Come to the class"), L("You see the flat number once your trial is confirmed."))}</div>
    <div style="height:1rem"></div>${btn("b1", S.role === "link" ? "tolook" : "tab", S.role === "link" ? L("See what else neighbours run") : L("Done"), { arg: "home" })}<p style="text-align:center"><button class="link" data-a="trialcancel" data-v="${pid}">${L("Cancel this request")}</button></p>` }; };
ACT.tolook = () => { S.role = "parent"; S.stack = []; go("home", null, false); };

/* Can't come? One tap. */
SHEETS.cant = () => `<h2>${L("Tara can't come?")}</h2><p class="quiet">${L("Today")} 4–5 PM${dot}${L("Art")}${dot}Asha</p>
  ${[["absent", "away", "Absent today", "Asha sees it on her register"], ["late", "late", "Running late", "Coming, but after 4 PM"], ["leave", "cal", "On leave", "Away for some days"]].map(([id, i, t, s]) => `<button class="opt" data-a="cantset" data-v="${id}"><i>${ic(i)}</i><span class="grow">${L(t)}<small>${L(s)}</small></span></button>`).join("")}`;
Object.assign(ACT, { cant() { sheet("cant"); }, cantset(v) { D.kid.st = v; S.sheet = null; render(); }, kidback() { D.kid.st = null; render(); } });

/* My classes, updates, profile */
SCREENS.classes = () => {
  const who = me(), t = D.trials || {};
  if (!who.kids.length || S.data === "empty") return { tab: "classes", html: `${topBar(L("My classes"))}${Object.keys(t).length ? Object.keys(t).map((id) => `<button class="waitc press" data-a="open" data-v="${id}">${ic("gift")}<span class="grow">${L("Free trial asked")}${dot}${esc(pages()[id].name)}${dot}${t[id].day}</span>${ic("chev", "sm")}</button>`).join("") : `<div class="plain"><i>${ic("list")}</i><h2>${L("Nothing here yet")}</h2><p class="quiet" style="margin-bottom:1rem">${L("Classes you join and trials you ask for show here.")}</p>${btn("b1", "tab", L("Look around"), { arg: "home" })}</div>`}` };
  return { tab: "classes", html: `${topBar(L("My classes"), { right: `<button class="iconbtn press" style="margin:0" data-a="go" data-v="updates" aria-label="${L("Updates")}">${ic("bell")}</button>` })}
    ${D.confirmed ? "" : `<button class="waitc press" style="margin:0 0 .75rem" data-a="confirm">${ic("shield")}<span class="grow">${L("Asha added Tara to Art. Please confirm.")}</span><span class="link">${L("Confirm")}</span></button>`}
    ${kidCard(true)}<div class="card" style="margin-top:.75rem"><div class="row"><div class="grow"><div class="quiet">${L("January fee")}${dot}Rang Art Class</div><div class="num" style="font-size:1.5rem">${rs(1200)}</div></div>${D.kidPaid ? `<span class="tag g">${L("You said: paid")}</span>` : `<span class="tag w">${L("Not paid yet")}</span>`}</div>
      ${D.kidPaid ? `<p class="quiet" style="margin-top:.4rem">${L("Asha confirms it on her side.")}</p>` : `<div class="row" style="margin-top:.7rem;gap:.5rem">${btn("b1", "wa", L("Pay Asha by UPI"))}${btn("b2", "kidpaid", L("I've paid"))}</div><p class="quiet" style="margin-top:.4rem">${L("Money goes directly to the host.")}</p>`}</div>
    <div class="card" style="margin-top:.75rem"><div class="quiet">${L("This month")}</div><b>${L("Came to {a} of {b} classes", { a: 7, b: 8 })}</b></div>
    ${Object.keys(t).map((id) => `<button class="waitc press" data-a="open" data-v="${id}">${ic("gift")}<span class="grow">${L("Free trial asked")}${dot}${esc(pages()[id].name)}${dot}${t[id].day}</span>${ic("chev", "sm")}</button>`).join("")}
    <p style="margin-top:.8rem"><button class="link" data-a="noop">${L("Tara is leaving this class")}</button></p>` };
};
SHEETS.confirm = (s) => `<h2>${L("Confirm Tara's place")}</h2><p class="quiet">${L("Art")}${dot}Rang Art Class${dot}Asha</p><button class="consent" role="checkbox" aria-checked="${!!s.agree}" data-a="cagree"><span class="bx">${s.agree ? ic("check", "sm") : ""}</span><span>${esc(L(CONSENT_CLASS, { child: "Tara", host: "Asha" }))}</span></button>${btn("b1", "cdone", L("Confirm"), { dis: !s.agree })}`;
Object.assign(ACT, { confirm() { sheet("confirm"); }, cagree() { S.sheet.agree = !S.sheet.agree; render(); }, cdone() { D.confirmed = true; S.sheet = null; render(); }, kidpaid() { D.kidPaid = true; render(); } });
SCREENS.updates = () => ({ tab: "classes", html: `${topBar(L("Updates"), { back: 1 })}${S.data === "empty" ? `<div class="plain"><i>${ic("bell")}</i><h2>${L("No updates yet")}</h2><p class="quiet">${L("Messages from your hosts show here.")}</p></div>` : `<div class="lines">${[["calx", "No class on {d}", "Art · Rang Art Class", "Today"], ["rupee", "January fee: ₹1,200", "Art · Rang Art Class", "Yesterday"], ["chat", "Practise 10 minutes every day", "Art · Rang Art Class", "28 Dec"]].map(([i, t, s, w]) => `<div><i class="mini s" style="background:var(--tint);color:var(--brand)">${ic(i)}</i><div class="grow"><div class="t">${L(t, { d: MON })}</div><div class="s">${L(s)}${dot}${L(w)}</div></div></div>`).join("")}</div>`}` });
SCREENS.profile = () => { const who = me(), host = S.role === "host" || S.role === "food", nm = host && S.role === "food" ? "Sunita Verma" : who.name === "Kapil" ? "Kapil Mehta" : "Meera Iyer";
  const r = (i, t, s) => `<button data-a="${i === "aa" ? "lang" : "noop"}"><span style="color:var(--brand)">${ic(i === "aa" ? "pen" : i)}</span><span class="grow"><span class="t">${t}</span>${s ? `<br><span class="s">${s}</span>` : ""}</span>${ic("chev", "sm")}</button>`;
  return { tab: host ? "more" : "profile", html: `${topBar(host ? L("You") : L("Profile"), { back: host, right: host ? "" : (S.role === "guest" ? "" : pill("host", L("Host"))) })}
    <div class="row" style="margin:.3rem 0 .6rem"><span class="mini s" style="background:var(--tint);color:var(--brand);border-radius:999px;font:800 1.2rem var(--display)">${nm[0]}</span><div class="grow"><b style="font-size:1.2rem">${nm}</b><div class="quiet">${L("Tower {t}", { t: host && S.role === "food" ? "B14" : who.tower })}, Tulip Violet</div></div></div>
    <button class="waitc press" data-a="noop">${ic("home")}<span class="grow">${L("Confirm your flat")}</span>${ic("chev", "sm")}</button>
    <div class="lines" style="margin-top:.4rem">${who.kids.length ? r("users", L("Children"), "Tara" + dot + "5–7 " + L("yrs")) : r("users", L("Children"), L("Add a child to book a class"))}${r("bell", L("Alerts"), L("On this phone"))}${r("aa", L("Language and text size"), (S.lang === "hi" ? "हिंदी" : "English") + dot + (S.big ? L("Bigger text") : L("Normal text")))}${r("help", L("Need help?"), L("WhatsApp Aditya"))}${r("doc", L("Help, complaints & terms"), "")}${r("shield", L("Privacy & data"), L("Download, what you agreed to, delete"))}</div>
    <p style="margin-top:.6rem"><button class="link" style="color:var(--bad)" data-a="noop">${ic("out", "sm")}${L("Sign out")}</button></p>` }; };

/* Where it begins: a neighbour's WhatsApp chat */
SCREENS.walink = () => { const p = pages().nritya;
  return { html: `<div class="top" style="background:#075e54;color:#fff"><span class="mini s" style="background:#ffffff33;border-radius:999px;font:700 1.1rem var(--ui)">P</span><h1 style="font-family:var(--ui);font-size:1.1rem">Priya${dot}A3</h1></div>
    <div class="wa"><div class="bub"><p>${L("Hi! I've started Kathak for small children at home. The first class is free. Have a look:")}</p></div>
    <div class="bub"><button class="pv press" data-a="fromlink">${sign(p, { cls: "small" })}<span class="meta" style="display:block;text-align:left"><b>${esc(p.name)}</b>${L("Kathak for 5–7 yrs · First class free · Tower A3")}<br>aanganhaat.in</span></button><p><a data-a="fromlink" href="#" onclick="return false">aanganhaat.in/p/dance2</a></p></div>
    <p class="quiet" style="text-align:center;margin-top:1rem">${L("Tap the link, as a neighbour would.")}</p></div>` }; };
ACT.fromlink = () => { S.fromLink = true; go("page", "nritya"); };

/* The first screen of this sample */
SCREENS.start = () => { const o = (v, m, k, t, s) => `<button class="kindb" data-a="role" data-v="${v}">${mini({ kind: k, motif: m })}<span class="grow"><b>${L(t)}</b><span>${L(s)}</span></span>${ic("chev", "sm")}</button>`;
  return { html: `<div class="top"><span class="logo" style="width:2.2rem;height:2.2rem;font-size:1.25rem" aria-hidden="true">अ</span><h1>Aangan Haat</h1>${aplus()}</div><div class="toran" aria-hidden="true"></div>
    <h2 style="font:800 1.5rem/1.2 var(--display);margin-top:1rem">${L("Who do you want to be?")}</h2><p class="quiet" style="margin-bottom:.8rem">${L("A sample of the new design. Nothing here is real.")}</p>
    <div class="kinds">${o("link", "dance", "class", "I tapped a link in WhatsApp", "A parent books a free class")}${o("host", "dance", "class", "Class host", "Meera teaches Kathak")}${o("food", "tiffin", "food", "Food host", "Sunita cooks dinner")}${o("parent", "art", "event", "Parent", "Tara goes to art class")}${o("guest", "scissors", "service", "Neighbour", "Kapil looks for food")}${o("newhost", "gift", "made", "New host", "Make a page from nothing")}</div>` }; };
