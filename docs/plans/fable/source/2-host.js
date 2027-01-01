/* F1 prototype · a host's screens */
const DAY = "Fri, 1 Jan", MON = "Mon, 4 Jan";
const inB = (b) => D.st.filter((s) => s.b === b);
const unpaid = () => D.st.filter((s) => !s.paid);
const counts = (b = 0) => { const k = inB(b); const a = k.filter((s) => D.mark[s.n] === "a").length, p = k.filter((s) => D.mark[s.n] === "p").length; return { a, p, n: k.length - a - p, all: k.length }; };
const kidCard = (lead) => {
  const k = D.kid, cls = lead ? "kid lead2" : "kid";
  const body = k.st ? `<div class="row" style="margin-top:.6rem;font-weight:700">${ic("check")}<span>${L(k.st === "late" ? "Running late" : k.st === "leave" ? "On leave" : "Absent today")}${dot}${L("Sent to {h}", { h: "Asha" })}</span></div><button class="link" style="${lead ? "color:#fff" : ""}" data-a="kidback">${L("I'm coming after all")}</button>`
    : btn(lead ? "bk" : "bt", "cant", L("Can't come?"));
  return `<div class="${cls}"><div class="row">${lead ? "" : mini(PAGES.rang, "s")}<div class="grow"><div class="quiet">${lead ? L("Today") + dot + "4–5 PM" : L("Your child") + dot + L("Today") + " 4–5 PM"}</div><div class="nm">Tara</div><div class="quiet clip">${L("Art")}${dot}Rang Art Class${dot}Asha</div></div></div><div style="margin-top:.7rem">${body}</div></div>`;
};

SCREENS.today = () => {
  if (S.role === "food") return foodToday();
  const c = counts(0), b = D.batches[0], up = unpaid().length, none = !D.st.length;
  let lead;
  if (none) lead = `<div class="lead"><div class="when">${L("Your page is live")}</div><div class="what" style="white-space:normal">${L("Add your first students")}</div><div class="sub">${L("Paste a list of names or numbers. It takes a minute.")}</div>${btn("bk", "noop", L("Add students"), { ic: "plus" })}</div>`;
  else if (D.allMarked) lead = `<div class="lead done"><div class="when">${esc(b.n)}${dot}${b.time}</div><div class="row" style="gap:.6rem;margin:.35rem 0">${`<span class="stamp" style="width:2.6rem;height:2.6rem;margin:0;box-shadow:none;animation:none">${ic("check")}</span>`}<div><div class="num" style="font-size:1.35rem;line-height:1.2">${L("All marked")}</div><div class="sub">${L("{p} present · {a} absent", c)}</div></div></div><button class="link" data-a="go" data-v="attend">${L("Change a mark")}</button></div>`;
  else lead = `<div class="lead"><div class="when">${L("Next")}${dot}${b.time}</div><div class="what">${esc(b.n)}</div><div class="sub">${L("{n} students", { n: c.all })}${dot}${c.n === c.all || (c.a && !c.p && c.a === (D.note ? 1 : 0)) ? L("Not marked") : L("{n} not marked", { n: c.n })}</div>
    ${D.note ? `<div class="note">${ic("away", "sm")}<span>${D.note.n}${dot}${L("Absent today")}${dot}${L(D.note.why)}</span></div>` : ""}${btn("bk", "go", L("Mark attendance"), { arg: "attend", ic: "today" })}</div>`;
  const html = `${topBar(L("Today"), { right: pill("parent", L("Resident")) })}
    <p class="quiet">${L("Namaste, {n}", { n: "Meera" })}${dot}${DAY}</p>${lead}
    <div class="tiles"><button class="tile press" data-a="go" data-v="fees"><b>${ic("rupee")}${L("Fees")}</b><span>${none ? L("No students yet") : up ? `<em>${up}</em> ${L("not paid yet")}` : L("Everybody has paid")}</span></button>
      <button class="tile press" data-a="go" data-v="message"><b>${ic("chat")}${L("Message")}</b><span>${D.cancelled ? L("No class on {d}", { d: D.cancelled }) : L("Parents of a batch")}</span></button></div>
    ${none ? "" : `<button class="waitc press" data-a="go" data-v="trials">${ic("gift")}<span class="grow">${L("1 trial request waits for you")}</span><span class="link">${L("Answer")}</span></button>`}
    ${S.data === "empty" ? "" : kidCard(false)}
    <h2>${L("Next days")}</h2><div class="lines"><div><div class="grow"><div class="t">${D.cancelled === MON ? `<s>${MON}</s> ` + `<span class="tag w">${L("No class")}</span>` : MON}</div><div class="s clip">${esc(b.n)}${dot}${b.time}</div></div></div></div>
    <button class="link" data-a="go" data-v="attend">${L("Mark another day")}</button>${helpRow()}`;
  return { html, tab: "today", cls: "w2" };
};

/* Mark attendance: tap who is absent, one button for the rest, one clear "done" */
SCREENS.attend = () => {
  const c = counts(0), kids = inB(0).slice().sort((x, y) => (D.why[y.n] && D.note && D.note.n === y.n ? 1 : 0) - (D.why[x.n] && D.note && D.note.n === x.n ? 1 : 0));
  const one = kids.some((k) => k.n.length > 14);
  const cell = (k) => { const m = D.mark[k.n], ask = !D.allMarked && S.undo && S.undo.kid === k.n && m === "a";
    const one1 = `<button class="kidb ${m || ""}" data-a="mark" data-v="${esc(k.n)}"><span class="dot">${m === "a" ? ic("x", "sm") : m === "p" ? ic("check", "sm") : esc(k.n[0])}</span><span class="nn">${esc(k.n)}${m ? `<span class="ss">${m === "a" ? L("Absent") + (D.why[k.n] ? dot + L(D.why[k.n]) : "") : L("Present")}</span>` : ""}</span></button>`;
    return ask && S.ideas ? `<div class="whyrow">${one1}<div class="chips"><span class="quiet">${L("Why?")}</span>${["Sick", "Travel", "Other"].map((w) => chip("why", w, L(w), D.why[k.n] === w)).join("")}</div></div>` : one1; };
  const foot = D.allMarked || !kids.length ? "" : `<div class="foot">${btn("b1", "markrest", L("Mark other {n} present", { n: c.n }), { ic: "check", dis: !c.n })}</div>`;
  const done = D.allMarked ? `${stamp(L("All marked"), L("{p} present · {a} absent", c))}${c.a ? btn("bw", "wa", L("Tell {n} absent parents", { n: c.a }), { ic: "chat" }) : ""}<div style="height:.5rem"></div>${btn("b2", "tab", L("Back to Today"), { arg: "today" })}<p class="quiet" style="text-align:center;margin:.9rem 0 .4rem">${L("Wrong mark? Tap the name.")}</p>` : "";
  const html = `${topBar(D.batches[0].n, { back: 1 })}${done}
    ${D.allMarked ? "" : `<div class="row"><b class="grow" style="font-size:1.15rem">${L("Tap who is absent.")}</b><button class="link" data-a="noop">${ic("cal", "sm")}${L("Other day")}</button></div><p class="quiet">${L("Today")}${dot}${DAY}${dot}${D.batches[0].time}</p>`}
    ${kids.length ? "" : "<!--"}<div class="count3"><div class="p"><b>${c.p}</b><span>${L("present")}</span></div><div class="a"><b>${c.a}</b><span>${L("absent")}</span></div><div><b>${c.n}</b><span>${L("not marked")}</span></div></div>${kids.length ? "" : "-->"}
    ${kids.length ? `<div class="grid2 ${one ? "one" : ""}">${kids.map(cell).join("")}</div><button class="link" data-a="noop">${ic("plus", "sm")}${L("Someone else came")}</button>` : `<div class="plain"><i>${ic("users")}</i><h2>${L("No students yet")}</h2>${btn("b1", "noop", L("Add students"))}</div>`}${foot}`;
  return { html, tab: "today" };
};
Object.assign(ACT, {
  mark(n) { const was = D.mark[n]; if (was === "a") { delete D.mark[n]; delete D.why[n]; S.undo = null; } else { D.mark[n] = "a"; S.undo = { text: n + " · " + L("absent"), kid: n, prev: was }; } if (D.allMarked && !D.mark[n]) D.mark[n] = "p"; render(); },
  why(w) { if (S.undo && S.undo.kid) { D.why[S.undo.kid] = w; render(); } },
  markrest() { const c = counts(0); inB(0).forEach((s) => { if (!D.mark[s.n]) D.mark[s.n] = "p"; }); D.allMarked = true; S.undo = null; render(true); },
  undo() { const u = S.undo; if (u && u.kid) { if (u.prev) D.mark[u.kid] = u.prev; else delete D.mark[u.kid]; delete D.why[u.kid]; } if (u && u.fn) u.fn(); S.undo = null; render(); },
});

/* Fees: grouped by batch, said once per group, paid in the row */
SCREENS.fees = () => {
  const tot = D.st.reduce((s, x) => s + x.fee, 0), got = D.st.filter((x) => x.paid).reduce((s, x) => s + x.fee, 0), paid = D.st.filter((x) => x.paid);
  const row = (s) => {
    if (D.receipt && D.receipt.n === s.n) return "";
    const open = S.arg === s.n;
    return `<div><div class="grow"><div class="t">${esc(s.n)}</div><div class="s"><b style="color:var(--ink)">${rs(s.fee)}</b>${dot}${open ? L("How did they pay?") : esc(s.parent)}</div></div>${open ? `<div class="pay2">${btn("b1", "paid", "UPI", { arg: "UPI" })}${btn("b1", "paid", L("Cash"), { arg: "Cash" })}</div>` : `<button class="btn bt mk" data-a="payopen" data-v="${esc(s.n)}"><span class="box"></span>${L("Mark paid")}</button>`}</div>`;
  };
  const groups = D.batches.map((b, i) => { const u = inB(i).filter((s) => !s.paid); if (!u.length) return ""; return `<div class="group"><div class="ghead"><b class="grow clip">${esc(b.n)}</b><span class="tag w">${L("{n} not paid yet", { n: u.length })}</span></div><button class="link" data-a="wa">${ic("chat", "sm")}${L("Remind all {n}", { n: u.length })}</button><div class="lines">${u.map(row).join("")}</div></div>`; }).join("");
  const r = D.receipt;
  const html = `${topBar(L("Fees"), { back: 1 })}
    <div class="row" style="justify-content:space-between"><button class="iconbtn" style="margin:0" data-a="noop" aria-label="${L("Month before")}">${ic("back")}</button><b class="num" style="font-size:1.2rem">${L("January 2027")}</b><span style="width:2.75rem"></span></div>
    <div class="row" style="align-items:baseline;gap:.4rem;flex-wrap:wrap"><span class="num" style="font-size:2rem;line-height:1.1">${rs(got)}</span><span class="quiet">${L("received")}</span><span class="spacer"></span><span class="num" style="color:var(--warn)">${rs(tot - got)}</span><span class="quiet">${L("to come")}</span></div>
    <div class="prog"><i style="transform:scaleX(${tot ? got / tot : 0})"></i></div>
    ${r ? `<div class="bandok" style="margin-top:.8rem">${ic("check")}<span class="grow">${esc(r.n)}${dot}${L("{amt} paid {how}", { amt: rs(r.fee), how: L(r.how === "Cash" ? "in cash" : "by UPI") })}</span><button class="tlink" style="color:var(--ok)" data-a="unpaid">${L("Undo")}</button></div>${S.ideas ? `<button class="link" data-a="receipt">${ic("chat", "sm")}${L("Send {p} a receipt on WhatsApp", { p: r.parent.split(" ")[0] })} <span class="tag v">${L("New idea")}</span></button>` : ""}` : ""}
    ${!D.st.length ? `<div class="plain"><i>${ic("rupee")}</i><h2>${L("No students yet")}</h2><p class="quiet">${L("Fees show here once a batch has students.")}</p></div>` : groups || `<div class="done"><div class="stamp">${ic("check")}</div><h2>${L("Everybody has paid")}</h2></div>`}
    ${paid.length ? `<details class="group"><summary class="ghead" style="cursor:pointer"><b class="grow">${L("Paid")}${dot}${paid.length}</b>${ic("down")}</summary><div class="lines">${paid.slice(0, 40).map((s) => `<div><div class="grow"><div class="t">${esc(s.n)}</div></div><span class="tag g">${rs(s.fee)}</span></div>`).join("")}</div></details>` : ""}
    <button class="waitc press" data-a="noop">${ic("bank")}<span class="grow">${L("Add your UPI ID, so parents can pay you from their UPI app")}</span>${ic("chev")}</button>
    <p style="margin-top:.8rem"><button class="link" data-a="noop">${ic("dl", "sm")}${L("Download this month (Excel)")}</button></p>`;
  return { html, tab: "today" };
};
Object.assign(ACT, {
  payopen(n) { S.arg = n; render(); },
  paid(how) { const s = D.st.find((x) => x.n === S.arg); if (!s) return; s.paid = true; D.receipt = { n: s.n, fee: s.fee, how, parent: s.parent }; S.arg = null; render(); },
  unpaid() { const s = D.st.find((x) => x.n === D.receipt.n); s.paid = false; D.receipt = null; render(); },
  receipt() { const r = D.receipt; sheet("wa", { text: L("Received {amt} for January for {n}. Thank you! {pg}", { amt: rs(r.fee), n: r.n, pg: D.page.name }) }); },
});

/* Message: choose what to say first; one button that says what happens */
SCREENS.message = () => {
  const m = S.arg || {}, b = D.batches[0], on = D.st.filter((s) => s.b === 0 && s.joined).length, off = inB(0).length - on, all = on + off;
  if (D.msg) {
    const names = inB(0).filter((s) => !s.joined);
    return { tab: "today", html: `${topBar(L("Message"), { back: 1 })}${stamp(L("No class on {d}", { d: D.msg.day }), L("Sent in the app to {n} parents", { n: on }))}<div class="msg">${esc(D.msg.text)}</div>
      ${off ? `<h2>${L("{n} parents aren't on Aangan", { n: off })}</h2><p class="quiet" style="margin-bottom:.6rem">${L("One message to your class group reaches them all.")}</p>${waCopy(L("Share to the class WhatsApp group"))}
      <details style="margin-top:.6rem"><summary class="link" style="cursor:pointer">${L("Or send to each one ({n})", { n: off })}</summary><div class="lines">${names.map((s) => `<div><div class="grow t">${esc(s.parent)}${dot}${esc(s.n)}</div><button class="btn bwo mk" data-a="wa">${ic("chat", "sm")}${L("Open WhatsApp")}</button></div>`).join("")}</div></details>` : ""}
      <div style="height:1rem"></div>${btn("b2", "tab", L("Done"), { arg: "today" })}<p style="text-align:center"><button class="link" data-a="msgundo">${L("Class is on after all")}</button></p>` };
  }
  const opt = (id, i, t, s) => `<button class="opt" data-a="msgkind" data-v="${id}"><i>${ic(i)}</i><span class="grow">${t}<small>${s}</small></span>${ic("chev")}</button>`;
  if (!m.kind) return { tab: "today", html: `${topBar(L("Message"), { back: 1 })}<p class="quiet">${L("To")}: <b style="color:var(--ink)">${esc(b.n)}</b>${dot}${L("{n} parents", { n: all })}</p><h2 style="margin-top:.6rem">${L("What do you want to say?")}</h2>
    ${opt("no", "calx", L("No class"), L("Cancel one day and tell the parents"))}${opt("time", "clock", L("New time"), L("For one day or every week"))}${opt("extra", "calp", L("Extra class"), L("Add a day"))}${opt("holiday", "sun", L("Holiday"), L("Several days off"))}${opt("own", "pen", L("Write my own"), L("Any other message"))}` };
  if (m.kind !== "no") return { tab: "today", html: `${topBar(L("Message"), { back: 1 })}<p class="quiet">${L("To")}: <b style="color:var(--ink)">${esc(b.n)}</b></p><label class="lab" for="own">${L("Your message")}</label><textarea id="own" class="field" placeholder="${L("Parents see it exactly like this.")}"></textarea><div class="chips" style="margin-top:.6rem">${chip("noop", "", L("Last time"), false)}${chip("noop", "", L("Practise 10 minutes every day"), false)}</div><div class="foot">${btn("b1", "noop", L("Send to {n} parents", { n: all }), { small: L("{a} on Aangan · {w} on WhatsApp", { a: on, w: off }) })}</div>` };
  const day = m.day || DAY, text = L("Hello! {b} on {d} is cancelled. See you at the next class! {pg}", { b: b.n, d: day, pg: D.page.name });
  return { tab: "today", html: `${topBar(L("No class"), { back: 1 })}<p class="quiet">${L("To")}: <b style="color:var(--ink)">${esc(b.n)}</b></p><h2 style="margin-top:.6rem">${L("Which day?")}</h2>
    <div class="chips">${[[DAY, L("Today") + dot + DAY], [MON, MON], ["Thu, 7 Jan", "Thu, 7 Jan"]].map(([v, l]) => chip("msgday", v, l, day === v)).join("")}${chip("noop", "", L("Another day"), false, ic("cal", "sm"))}</div>
    <p class="quiet" style="margin-top:.5rem">${L("Only that date is off. Seats and fees don't change.")}</p><h2>${L("Parents get this")}</h2><div class="msg">${esc(text)}</div>
    <div class="foot">${btn("b1 col", "msgsend", L("Cancel class and tell {n} parents", { n: all }), { small: L("{a} on Aangan · {w} on WhatsApp", { a: on, w: off }) })}</div>` };
};
Object.assign(ACT, {
  msgkind(k) { go("message", { kind: k }); }, msgday(d) { S.arg = { ...S.arg, day: d }; render(); },
  msgsend() { const d = (S.arg && S.arg.day) || DAY; D.cancelled = d; D.msg = { day: d, text: L("Hello! {b} on {d} is cancelled. See you at the next class! {pg}", { b: D.batches[0].n, d, pg: D.page.name }) }; render(true); },
  msgundo() { D.msg = null; D.cancelled = null; S.stack = []; go("today", null, false); },
});

/* Students: one find box, one group per batch, things said once */
SCREENS.people = () => {
  if (S.role === "food") return foodOrders();
  const q = S.q.trim().toLowerCase(), hit = (s) => !q || s.n.toLowerCase().includes(q) || s.parent.toLowerCase().includes(q);
  const groups = D.batches.map((b, i) => { const k = inB(i).filter(hit), nj = inB(i).filter((s) => !s.joined).length; if (!k.length) return "";
    return `<div class="group"><button class="ghead" style="width:100%" data-a="noop"><b class="grow clip" style="text-align:left">${esc(b.n)}</b><span class="quiet nowrap">${inB(i).length}${dot}${b.time}</span>${ic("chev", "sm")}</button>
      ${nj && !q ? `<button class="gnote press" data-a="wa">${ic("chat", "sm")}<span class="grow">${L("{n} parents haven't joined", { n: nj })}</span><span style="text-decoration:underline">${L("Send the link")}</span></button>` : ""}
      <div class="lines">${k.slice(0, 40).map((s) => `<button data-a="student" data-v="${esc(s.n)}"><span class="grow t" style="text-align:left;overflow-wrap:anywhere">${esc(s.n)}</span>${s.paid ? "" : `<span class="tag w">${L("Not paid yet")}</span>`}${ic("chev", "sm")}</button>`).join("")}</div></div>`; }).join("");
  const html = `${topBar(L("Students"), { right: pill("parent", L("Resident")) })}
    ${D.st.length ? `<label class="find">${ic("search")}<input id="find" data-i="find" value="${esc(S.q)}" placeholder="${L("Find a child or parent")}" autocomplete="off"></label>${groups || `<div class="plain"><i>${ic("search")}</i><h2>${L("Nobody called “{q}”", { q: esc(S.q) })}</h2><p class="quiet">${L("Check the spelling, or look through the list.")}</p></div>`}
    <p style="margin-top:1rem"><button class="link" data-a="noop">${ic("plus", "sm")}${L("Add students")}</button></p><p><button class="link" data-a="noop">${ic("dl", "sm")}${L("Download Excel")}</button></p>`
      : `<div class="plain"><i>${ic("users")}</i><h2>${L("Add your first students")}</h2><p class="quiet" style="margin-bottom:1rem">${L("Paste a list of names or numbers. It takes a minute.")}</p>${btn("b1", "noop", L("Add students"), { ic: "plus" })}</div>`}`;
  return { html, tab: "people" };
};
ACT["i:find"] = (v) => { S.q = v; render(); };
ACT.student = (n) => sheet("student", { n });
SHEETS.student = (o) => { const s = D.st.find((x) => x.n === o.n), b = D.batches[s.b];
  return `<h2>${esc(s.n)}</h2><p class="quiet">${esc(b.n)}${dot}${b.time}</p>
    <div class="card" style="margin-top:.8rem"><div class="row"><div class="grow"><div class="quiet">${L("January fee")}</div><div class="num" style="font-size:1.5rem">${rs(s.fee)}</div></div>${s.paid ? `<span class="tag g">${L("Paid")}</span>` : `<span class="tag w">${L("Not paid yet")}</span>`}</div></div>
    <div class="card" style="margin-top:.6rem"><div class="quiet">${L("This month")}</div><b>${L("Came to {a} of {b} classes", { a: s.n.length % 2 ? 7 : 8, b: 8 })}</b></div>
    <div class="card" style="margin-top:.6rem"><div class="row"><div class="grow"><div class="quiet">${L("Parent")}</div><b>${esc(s.parent)}</b>${s.joined ? "" : `<div class="quiet">${L("Hasn't joined yet")}</div>`}</div><button class="btn bwo mk" data-a="wa">${ic("chat", "sm")}WhatsApp</button></div></div>
    <div class="lines" style="margin-top:.4rem"><button data-a="noop"><span class="grow t">${L("Move to another batch")}</span>${ic("chev", "sm")}</button><button data-a="noop"><span class="grow t" style="color:var(--bad)">${L("{n} has left", { n: esc(s.n) })}</span>${ic("chev", "sm")}</button></div>${btn("bt", "close", L("Done"))}`; };

SCREENS.trials = () => ({ tab: "today", html: `${topBar(L("Trial requests"), { back: 1 })}${D.trialOk ? stamp(L("Accepted"), L("Neha got an alert. Riya comes on {d}.", { d: MON })) + btn("b2", "tab", L("Back to Today"), { arg: "today" })
  : `<div class="card"><div class="row">${mini(D.page, "s")}<div class="grow"><b style="font-size:1.15rem">Riya${dot}5–7 ${L("yrs")}</b><div class="quiet">${L("Parent")}: Neha</div><div class="quiet">${esc(D.batches[0].n)}${dot}${MON}${dot}5–6 PM</div></div></div><div class="row" style="margin-top:.8rem;gap:.5rem">${btn("b1", "trialok", L("Accept"))}${btn("b2", "noop", L("Another day"))}</div><p style="text-align:center"><button class="link" data-a="noop">${L("Decline")}</button></p></div><p class="quiet" style="margin-top:.8rem">${L("You never see the parent's phone or flat here. After you accept, you can write to each other.")}</p>`}` });
ACT.trialok = () => { D.trialOk = true; render(true); };

/* My page: the page itself, with a pencil where something can change */
SCREENS.mypage = () => {
  const p = S.role === "food" ? PAGES.sunita : D.page, pen = (l) => `<button class="pen" data-a="noop" aria-label="${L("Change")} ${l}">${ic("pen")}</button>`;
  const sec = (t, body, e = true) => `<div class="row" style="margin-top:1.2rem"><h2 class="grow" style="margin:0">${t}</h2>${e ? pen(t) : ""}</div>${body}`;
  const html = `${topBar(L("My page"), { right: pill("parent", L("Resident")) })}
    <div class="bandok">${ic("check")}<span class="grow">${L("Your page is live")}</span></div><div style="height:.6rem"></div>${waCopy(L("Share on WhatsApp"))}
    <p class="quiet" style="margin:.9rem 0 .5rem">${L("This is what neighbours see. Tap a pencil to change that part.")}</p>
    ${sign(p)}${sec(L("Photos of the space"), p.photos ? `<div class="photos" style="margin-top:.5rem">${"<div></div>".repeat(p.photos)}</div>` : `<button class="btn bt" style="margin-top:.5rem" data-a="noop">${ic("photo")}${L("Add 2 photos")}</button><p class="quiet" style="margin-top:.4rem">${L("No children in photos. Not even from the back.")}</p>`, !!p.photos)}
    ${p.kind === "food" ? sec(L("Menu"), menuRows(p)) : sec(L("Batches, times and fees"), batchRows(p))}
    ${sec(L("About"), `<p>${esc(L(p.about))}</p>`)}${sec(L("Host states"), statesRows())}
    <h2>${L("Only you see this")}</h2><div class="tiles"><div class="tile"><span><em>${p.kind === "food" ? 9 : D.st.length}</em> ${p.kind === "food" ? L("orders this week") : L("students")}</span></div><div class="tile"><span><em>14</em> ${L("times opened in 7 days")}</span></div></div>
    <div class="lines" style="margin-top:.6rem"><button data-a="go" data-v="tools"><span class="grow t">${L("Poster and QR")}</span>${ic("chev", "sm")}</button><button data-a="noop"><span class="grow t">${L("Your UPI ID")}</span><span class="s">${L("Not added")}</span>${ic("chev", "sm")}</button><button data-a="noop"><span class="grow t">${L("Hide or close this page")}</span>${ic("chev", "sm")}</button></div>`;
  return { html, tab: "mypage", cls: "w2" };
};
const batchRows = (p) => p.batches.map((b) => `<div class="batch"><div class="r1"><b>${esc(L(b.n))}${dot}${b.ages} ${L("yrs")}</b><span><b class="num" style="font-size:1.15rem">${rs(b.fee)}</b> <span class="quiet">${L("per month")}</span></span></div><div class="r1 quiet"><span>${esc(L(b.days))}${dot}${b.time}</span><b style="color:var(--ok)">${b.left ? L("{n} seats left", { n: b.left }) : L("Full")}</b></div></div>`).join("");
const menuRows = (p) => p.menu.map((m) => `<div class="batch"><div class="r1"><b>${esc(L(m.n))}</b><span><b class="num" style="font-size:1.15rem">${rs(m.p)}</b> <span class="quiet">${L(m.u)}</span></span></div><div class="quiet"><span class="veg"></span> ${L("Veg")}${dot}${L("Made fresh")}</div><div class="quiet">${m.al ? L("Host states: {s}", { s: L(m.al) }) : L("Host states: none of the 8 allergens listed below")}</div></div>`).join("");
const STATES = ["Smoke-free home", "Pets at home", "Air purifier at home", "Camera (CCTV) in the class area", "First-aid kit at hand", "Separate area for the class", "Parents may stay and watch"];
const statesRows = () => `<div class="hs">${STATES.slice(0, 2).concat(STATES[6]).map((s, i) => `<span>${L(s)}</span><b>${L(i === 1 ? "No" : "Yes")}</b>`).join("")}</div>`;

/* More and the extra tools */
SCREENS.more = () => { const r = (i, t, s, a = "noop", v = "") => `<button data-a="${a}" data-v="${v}"><span style="color:var(--brand)">${ic(i)}</span><span class="grow"><span class="t">${t}</span>${s ? `<br><span class="s">${s}</span>` : ""}</span>${ic("chev", "sm")}</button>`;
  return { tab: "more", html: `${topBar(L("More"), { right: pill("parent", L("Resident")) })}<div class="lines">${r("tools", L("Extra tools"), L("Waitlist, poster and more. Free, like everything here."), "go", "tools")}${r("bulb", L("Learn for hosts"), L("Short tips and ideas"))}${r("bank", L("Ask for the clubhouse"), L("A ready message for the society office"))}${r("plus", L("Add another page"), "")}</div>
    <h2>${L("You")}</h2><div class="lines">${r("user", "Meera Iyer", L("Tower {t}", { t: "B2" }) + dot + L("Name, flat, alerts"), "go", "profile")}${r("help", L("Need help?"), L("WhatsApp Aditya"), "still", "help")}${r("doc", L("Help, complaints & terms"), "")}${r("shield", L("Privacy & data"), L("Download, what you agreed to, delete"))}</div>
    <p style="margin-top:.6rem"><button class="link" style="color:var(--bad)" data-a="noop">${ic("out", "sm")}${L("Sign out")}</button></p>` }; };
const TOOLS = { class: [["waitlist", "wait", "Waitlist", "Keep names when a batch is full", "On the batch"], ["second", "calp", "Second class, or a few students", "Practise twice a day, or with some only", "In Extra class"], ["pause", "pause", "Pause a fee", "Ask for less when a child is away for long", "On the student"], ["discount", "pct", "Discounts", "Sibling, early or your own reason", "On the student"], ["perclass", "rupee", "Per-class and one-time fees", "For drop-ins and workshops", "On the batch"], ["poster", "qr", "Poster and QR", "Print it for the notice board", "On My page"]],
  food: [["tiffin", "list", "Tiffin list", "Monthly customers, pause days, dues", "In Orders"], ["special", "sun", "Special menu", "For Diwali or for the week", "On My page"], ["poster", "qr", "Poster and QR", "Print it for the notice board", "On My page"]] };
SCREENS.tools = () => { const list = TOOLS[S.role === "food" ? "food" : "class"];
  return { tab: "more", html: `${topBar(L("Extra tools"), { back: 1 })}<p class="quiet">${L("Free, like everything here. Turn on only what you need.")}</p>${S.undo ? `<div class="bandok" style="margin-top:.7rem">${ic("check")}<span class="grow">${esc(S.undo.text)}</span><button class="tlink" style="color:var(--ok)" data-a="undo">${L("Undo")}</button></div>` : ""}
    <div class="lines" style="margin-top:.4rem">${list.map(([id, i, t, s, w]) => { const on = !!D.tools[id]; return `<button role="switch" aria-checked="${on}" data-a="tool" data-v="${id}"><i class="mini s" style="background:var(--tint);color:var(--brand)">${ic(i)}</i><span class="grow"><span class="t">${L(t)}</span> ${on ? `<span class="tag v">${L("New")}</span>` : ""}<br><span class="s">${on ? L(w) : L(s)}</span></span><span class="switch" aria-checked="${on}"></span></button>`; }).join("")}</div>
    ${S.ideas && D.tools.poster ? `<h2>${L("Cards to share")} <span class="tag v">${L("New idea")}</span></h2><p class="quiet" style="margin-bottom:.6rem">${L("Made from your sign. Put one on your WhatsApp status.")}</p>${shareCard(S.role === "food" ? PAGES.sunita : D.page)}<div style="height:.6rem"></div>${waCopy(L("Share this card"))}` : ""}` }; };
const shareCard = (p) => `<div class="sign k-${p.kind} small" style="border-radius:16px;margin:0"><div class="motif">${motif(p.motif)}</div><div class="kind">${L(p.kind === "food" ? "Cooking this week" : "Admissions open")}</div><div class="name">${esc(p.name)}</div><div class="rule"></div><div class="by">${p.kind === "food" ? L("Order by {t} on WhatsApp", { t: p.by }) : `${p.batches[0].ages} ${L("yrs")}${dot}${L("First class free")}`}${dot}${L("Tower {t}", { t: p.tower })}</div></div>`;
ACT.tool = (id) => { const list = TOOLS[S.role === "food" ? "food" : "class"], t = list.find((x) => x[0] === id); D.tools[id] = !D.tools[id]; S.undo = { text: L(D.tools[id] ? "{t} is on" : "{t} is off. Nothing is deleted.", { t: L(t[2]) }), fn: () => { D.tools[id] = !D.tools[id]; } }; render(); };

/* A kitchen's day */
function foodToday() {
  const left = D.orders.filter((o) => !o.done), unp = D.orders.filter((o) => !o.paid).length;
  const html = `${topBar(L("Today"), { right: pill("guest", L("Resident")) })}<p class="quiet">${L("Namaste, {n}", { n: "Sunita" })}${dot}${DAY}</p>
    <div class="lead"><div class="when">${L("To make today")}</div>${D.orders.length ? `<div class="row" style="align-items:baseline;gap:.5rem;margin-top:.2rem"><span class="num" style="font-size:2rem;line-height:1.1">${D.orders.reduce((s, o) => s + (/× (\d+)/.exec(o.what.includes("Dal") ? o.what : "× 0")[1] | 0), 0)} ×</span><b>${L("Dal, sabzi and 4 rotis")}</b></div><div class="row" style="align-items:baseline;gap:.5rem"><span class="num" style="font-size:2rem;line-height:1.1">${D.orders.reduce((s, o) => s + (/× (\d+)/.exec(o.what.includes("Rajma") ? o.what : "× 0")[1] | 0), 0)} ×</span><b>${L("Rajma and rice")}</b></div>` : `<div class="what" style="white-space:normal">${L("No orders yet today")}</div>`}${btn("bk", "addorder", L("Add order"), { ic: "plus" })}</div>
    ${S.ideas ? `<button class="card row press" style="width:100%;margin-bottom:.75rem" role="switch" aria-checked="${D.cooking}" data-a="cooking"><span class="grow"><b>${L("Cooking today")}</b> <span class="tag v">${L("New idea")}</span><br><span class="quiet">${D.cooking ? L("Neighbours see: open today, order by {t}", { t: "6 PM" }) : L("Neighbours see: not cooking today")}</span></span><span class="switch" aria-checked="${D.cooking}"></span></button>` : ""}
    <div class="tiles"><button class="tile press" data-a="noop"><b>${ic("rupee")}${L("Payments")}</b><span>${unp ? `<em>${unp}</em> ${L("not paid yet")}` : L("Everybody has paid")}</span></button><button class="tile press" data-a="wa"><b>${ic("chat")}${L("Message")}</b><span>${L("Today's menu")}</span></button></div>
    <h2>${L("Today's orders")}${dot}${D.orders.length}</h2>${orderLines()}${helpRow()}`;
  return { html, tab: "today", cls: "w2" };
}
const orderLines = () => D.orders.length ? `<div class="lines">${D.orders.map((o, i) => `<div><div class="grow"><div class="t">${esc(o.who)}${dot}<span class="nowrap">${o.where}</span></div><div class="s">${esc(L(o.what.split(" × ")[0]))} × ${o.what.split(" × ")[1]}${dot}${rs(o.amt)}${o.paid ? "" : ` <span class="tag w">${L("Not paid yet")}</span>`}</div></div>${o.done ? `<span class="tag g">${ic("check", "sm")}</span>` : `<button class="btn bt mk" data-a="collected" data-v="${i}"><span class="box"></span>${L("Collected")}</button>`}</div>`).join("")}</div>` : `<p class="quiet">${L("Orders you add show here.")}</p>`;
function foodOrders() { return { tab: "people", html: `${topBar(L("Orders"), { right: pill("guest", L("Resident")) })}${btn("b1", "addorder", L("Add order"), { ic: "plus" })}<div class="group"><div class="ghead"><b class="grow">${L("Today")}${dot}${DAY}</b><span class="quiet">${D.orders.length}</span></div>${orderLines()}</div><div class="group"><div class="ghead"><b class="grow">${L("Tomorrow")}</b><span class="quiet">0</span></div><p class="quiet" style="padding:.7rem 0">${L("Nothing yet.")}</p></div><p><button class="link" data-a="noop">${ic("dl", "sm")}${L("Download Excel")}</button></p>` }; }
SHEETS.order = (o) => { const q = o.q || [1, 0], amt = q[0] * 140 + q[1] * 130;
  const st = (i, n, p) => `<div class="row" style="padding:.5rem 0;border-bottom:1px solid var(--line)"><div class="grow"><b>${L(n)}</b><div class="quiet">${rs(p)}</div></div><button class="btn b2 sq" style="min-height:2.9rem;width:2.9rem" data-a="oq" data-v="${i},-1" aria-label="${L("One less")}">−</button><b class="num" style="min-width:1.6rem;text-align:center;font-size:1.25rem">${q[i]}</b><button class="btn b2 sq" style="min-height:2.9rem;width:2.9rem" data-a="oq" data-v="${i},1" aria-label="${L("One more")}">+</button></div>`;
  return `<h2>${L("Add order")}</h2><p class="quiet">${L("Who is it for?")}</p><div class="chips" style="margin:.4rem 0 .6rem">${["Kapil", "Mrs Bhalla", "Joseph"].map((n) => chip("owho", n, n, (o.who || "Kapil") === n)).join("")}${chip("noop", "", L("Someone new"), false, ic("plus", "sm"))}</div>
    ${st(0, "Dal, sabzi and 4 rotis", 140)}${st(1, "Rajma and rice", 130)}<div style="height:.8rem"></div>${btn("b1", "osave", L("Save order · {amt}", { amt: rs(amt) }), { dis: !amt })}`; };
Object.assign(ACT, {
  addorder() { sheet("order", { q: [1, 0], who: "Kapil" }); }, owho(n) { S.sheet.who = n; render(); },
  oq(v) { const [i, d] = v.split(",").map(Number); S.sheet.q[i] = Math.max(0, S.sheet.q[i] + d); render(); },
  osave() { const s = S.sheet, who = s.who, parts = []; if (s.q[0]) D.orders.push({ who, where: who === "Kapil" ? "B14-302" : who === "Joseph" ? "A4-901" : "B12-104", what: "Dal, sabzi and 4 rotis × " + s.q[0], amt: s.q[0] * 140, done: false, paid: false }); if (s.q[1]) D.orders.push({ who, where: who === "Kapil" ? "B14-302" : who === "Joseph" ? "A4-901" : "B12-104", what: "Rajma and rice × " + s.q[1], amt: s.q[1] * 130, done: false, paid: false }); S.sheet = null; render(); },
  collected(i) { D.orders[+i].done = true; render(); }, cooking() { D.cooking = !D.cooking; render(); },
});
