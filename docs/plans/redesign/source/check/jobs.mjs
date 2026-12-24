// Does every listed job by real taps, in 4 settings, counts taps, and checks layout on every step.
/* eslint-disable */
// Run from the repository root: node docs/plans/redesign/source/check/jobs.mjs all en   (or '&lang=hi&big=1', '&data=heavy'; first word = part of a job's name)
import { chromium } from '@playwright/test';
const U = new URL('../../prototype.html', import.meta.url).href + '#';
const J = { // name: [persona hash, steps, final check regex(en), reachIndex(steps needed to get to the screen), finish]
  'mark attendance (1 absent)': ['class', ['go|att|b1', 'mark|b1|s5', 'rest|b1'], /11 present · 1 absent/],
  'mark attendance, all present': ['class', ['go|att|b1', 'rest|b1'], /12 present|11 present/],
  'undo a mark': ['class', ['go|att|b1', 'rest|b1', 'undo'], /Mark all 12|Mark the other/],
  'fee paid by UPI': ['class', ['go|fees', 'payask|s1', 'paid|s1|UPI'], /Paid/],
  'confirm "says paid"': ['class', ['~payask|', '~|UPI'], /./],
  'remind all who owe': ['class', ['go|fees', 'remind', '~nx|', '~nx|', '~nx|', '~nx|', '~nx|', 'close'], /./],
  'own words to a batch': ['class', ['go|msg', 'type:own=Please bring white dupattas', 'send'], /Saved|WhatsApp/],
  'no class on a day': ['class', ['go|msg', 'mk|no', 'send'], /got an alert/],
  'accept a trial': ['class', ['sheet|trial|0', 'accept|0'], /Accepted/],
  'find a student': ['class', ['tab|people', 'type:find=a', '~kid|'], /December fee|This month/],
  'change time, one day': ['class', ['sheet|batch|b1', 'go|time|b1|day', 'set|tt|5:30 PM', '~tsave|'], /got an alert/],
  'change time, every week': ['class', ['sheet|batch|b1', 'go|time|b1|day', '~week', 'set|tt|5:30 PM', '~tsave|'], /got an alert/],
  'extra class': ['class', ['sheet|batch|b1', 'go|extra|b1', '~xsave|'], /./],
  'turn on a tool': ['class', ['tab|more', 'go|tools', '~|1'], /./],
  'share my page': ['class', ['tab|page', '~sharepage'], /./],
  'food: order from a regular': ['food', ['go|addorder', 'reg|0', 'osave'], /./],
  'food: order from a new person': ['food', ['go|addorder', 'type:who=Zara B9', '~qty|', 'osave'], /./],
  'food: collected': ['food', ['~coll|'], /./],
  'food: paid': ['food', ['go|fees', '~opay|'], /./],
  'food: item off today': ['food', ['tab|page', '~menu|0'], /./],
  'food: send menu': ['food', ['go|msg', '~wa'], /./],
  'parent: absent today': ['parent', ['sheet|cant', 'cant|abs'], /Absent today · sent/],
  'parent: running late': ['parent', ['sheet|cant', 'cant|late'], /Running late · sent/],
  'parent: leave for days': ['parent', ['sheet|cant', 'sheet|leave', 'cant|leave'], /On leave/],
  'parent: pay the host': ['parent', ['sheet|pay', 'sheet|upi', 'sheet|pay|1', 'ipaid'], /Told Meera/],
  'parent: see attendance': ['parent', ['go|cls|riya'], /Came to 6 of 7/],
  'parent: order food': ['parent', ['cat|food', 'go|p|anita', 'sheet|ord', 'oq|0|1', 'ogo'], /WhatsApp/],
  'parent: trial, known child': ['parent', ['go|p|meera', 'trial|meera', 'set|ch|Kabir', 'tog|tick', 'trgo'], /Request sent/],
  'new neighbour: book a trial': ['link', ['trial|meera', 'type:cname=Tara', 'set|cage|5–7', 'tog|tick', 'trgo', 'type:mobile=9800000001', 'smsgo', 'type:code=123456', 'type:nm=Asha Verma', 'tog|c1', 'tog|c2', 'agree'], /Request sent/],
  'new neighbour: look around': ['link', ['tohome'], /Search|Meera/],
  'host to resident and back': ['class', ['flip', 'flip'], /Next up/],
  'change language': ['class', ['sheet|lang', 'opt|lang|hi'], /आज|भाषा/],
  'two pages: food payment': ['two', ['go|fees', '~opay|'], /./],
  'host set-up, class': ['', ['fresh', 'kind|class', 'type:pn=Asha Dance', '~set|what', 'sun', 'dday|Mon', 'dday|Wed', 'set|tt0|5 PM', 'set|ages|5–7', 'type:fee=1800', 'sun', 'ph', 'sun', 'STA', 'sun', 'type:mobile=9800000001', 'smsgo', 'type:code=123456', 'type:nm=Asha Verma', 'tog|c1', 'tog|c2', 'agree', 'set|twr|B2', 'type:flat=102', 'tog|doc', 'sun', 'tog|hag', 'sendpage'], /Sent for checking/],
};
const only = process.argv[2]; const modes = process.argv[3] ? [process.argv[3].replace('en','')] : ['', '&lang=hi', '&lang=hi&big=1', '&big=1'];
const b = await chromium.launch(); let bad = 0; const issues = new Map();
const check = p => p.evaluate(() => { const o = [], vis = e => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden'; };
  if (document.documentElement.scrollWidth > innerWidth) o.push('page scrolls sideways'); const s = document.getElementById('scr'); if (s.scrollWidth > s.clientWidth + 1) o.push('screen scrolls sideways ' + s.scrollWidth); const sh = document.getElementById('sheet'); if (sh.scrollWidth > sh.clientWidth + 1) o.push('sheet scrolls sideways ' + sh.scrollWidth);
  for (const e of document.querySelectorAll('#mid button, #sheet.on button, #mid input, #sheet.on input')) { if (!vis(e) || e.closest('.demo')) continue; const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) o.push(`small target ${Math.round(r.width)}x${Math.round(r.height)} ${e.dataset.a || e.dataset.k}`); if (e.scrollWidth > e.clientWidth + 1 && !/INPUT/.test(e.tagName) && !e.classList.contains('lst')) o.push(`text wider than button ${e.dataset.a}`); if (!(e.textContent.trim() || e.getAttribute('aria-label') || e.tagName === 'INPUT')) o.push('button without a name ' + e.dataset.a); }
  for (const e of document.querySelectorAll('#mid *, #sheet.on *')) { if (!e.children.length && e.textContent.trim() && vis(e) && !e.closest('.demo,svg')) { const f = parseFloat(getComputedStyle(e).fontSize); if (f < 13) o.push('tiny text ' + f + ' ' + e.textContent.slice(0, 20)); } if (/undefined|NaN|\[object|\$\{/.test(e.childNodes.length === 1 && e.firstChild.nodeType === 3 ? e.textContent : '')) o.push('raw value: ' + e.textContent.slice(0, 40)); } return [...new Set(o)]; });
for (const m of modes) { const rows = [];
  for (const [name, [per, steps, re]] of Object.entries(J)) { if (only && only !== 'all' && !name.includes(only)) continue;
    const p = await b.newPage({ viewport: { width: 320, height: 640 } }); const er = []; p.on('pageerror', e => er.push(e.message)); await p.goto(U + (per ? 'p=' + per : 'x=1') + '&star=0' + m); await p.waitForTimeout(120);
    let words = 0, scr = 0; const n0 = await p.evaluate(() => window.__taps || 0);
    for (const s of steps) { try {
      if (s.startsWith('type:')) { const [k, v] = s.slice(5).split('='); const l = p.locator(`[data-k="${k}"]`).first(); if (k !== 'code' && !(await l.evaluate(e => e === document.activeElement))) { await l.click({ timeout: 1500 }); await p.evaluate(() => window.__taps = (window.__taps || 0) + 1); } await l.fill(v, { timeout: 1500 }); if (!/^[\d ]+$/.test(v)) words += v.split(' ').length; }
      else if (s === 'STA') { for (const e of await p.locator('[data-a^="sta|"][data-a$="|y"]').all()) await e.click({ timeout: 1500 }); }
      else { const sel = s === 'close' ? '#sheet [data-a="close"]' : s[0] === '~' ? `[data-a*="${s.slice(1)}"]` : `[data-a="${s}"]`; const l = p.locator((s === 'undo' ? '#toast ' : '') + sel).locator('visible=true').first(); const below = await l.evaluate(e => { const r = e.getBoundingClientRect(), f0 = document.getElementById('foot').getBoundingClientRect(), f = f0.height ? f0 : document.getElementById('bar').getBoundingClientRect(); return e.closest('#scr') && r.bottom > f.top ? (r.bottom - f.top) / 500 : 0; }, null, { timeout: 1500 }); scr = Math.max(scr, below); await l.click({ timeout: 1500 }); } } catch (e) { er.push(`STEP ${s}: ${e.message.split('\n')[0]}`); break; }
      await p.waitForTimeout(60); for (const i of await check(p)) issues.set(i, (issues.get(i) || new Set()).add(name + m)); }
    await p.waitForTimeout(350); for (const i of await check(p)) issues.set(i, (issues.get(i) || new Set()).add(name + m));
    const t = await p.evaluate(() => document.getElementById('app').innerText); if (!m && !re.test(t)) er.push('END TEXT not found: ' + t.replace(/\s+/g, ' ').slice(0, 160)); const n = await p.evaluate(() => window.__taps || 0) - n0; rows.push([name, n, words, scr.toFixed(1)]); if (er.length) { bad++; console.log('✗', m, name, er.join(' | ')); } await p.close(); }
  console.log('mode', m || 'en', rows.map(r => `\n  ${r[0]}: taps ${r[1]}, words ${r[2]}, scroll ${r[3]}`).join('')); }
console.log('failed', bad); for (const [k, v] of issues) console.log('•', k, '←', [...v].slice(0, 2).join('; '), v.size); await b.close();
