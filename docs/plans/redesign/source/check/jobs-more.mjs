// Does every listed job by real taps, in 4 settings, counts taps, and checks layout on every step.
/* eslint-disable */
// Run from the repository root: node docs/plans/redesign/source/check/jobs-more.mjs all en   (or '&lang=hi&big=1', '&data=heavy'; first word = part of a job's name)
import { chromium } from '@playwright/test';
const U = new URL('../../prototype.html', import.meta.url).href + '#';
const J = {
  'host page keeps its facts, legal links and WhatsApp word': ['link', [], /On Aangan since Sep 2026 · 104 classes held[\s\S]*Terms[\s\S]*Privacy[\s\S]*Complaints[\s\S]*\nWhatsApp\n/],
  'food page keeps its month, no classes': ['parent', ['go|p|anita'], /On Aangan since Oct 2026\n(?![\s\S]*classes held)[\s\S]*Terms[\s\S]*Privacy[\s\S]*Complaints/],
 'two absent': ['class', ['go|att|b1','mark|b1|s5','mark|b1|s6','rest|b1'], /10 present · 2 absent/],
 'later class': ['class', ['go|att|b2','rest|b2'], /present/],
 'correct a mark': ['class', ['go|att|b1','rest|b1','mark|b1|s5'], /1 absent|2 absent/],
 'tell absent parent': ['class', ['go|att|b1','mark|b1|s5','rest|b1','wa|abs|s5'], /WhatsApp opens/],
 'remind one': ['class', ['go|fees','kid|s1','wa|fee|s1'], /WhatsApp opens/],
 'add a student': ['class', ['tab|people','~addkids','type:mob=9800000011','~addkid|'], /./],
 'student left': ['class', ['tab|people','type:find=Dev','~kid|','~left|'], /./],
 'holiday': ['class', ['go|msg','~mk|hol','send'], /./],
 'numbers': ['class', ['tab|page'], /This month/],
 'start hosting': ['parent', ['newhost'], /What do you run/],
 'find tiffin': ['parent', ['cat|food'], /Anita/],
 'order food from page': ['parent', ['go|p|anita','sheet|ord','oq|0|1','ogo'], /WhatsApp/],
 'save a page': ['parent', ['go|p|meera','save|meera'], /Saved/],
 'help host': ['class', ['tab|more','~stuck'], /./],
 'ask to pay (food)': ['food', ['go|fees','~sheet|order','~wa|opay'], /WhatsApp opens/],
 'all tools: waitlist': ['class', ['tab|people','bf|b2','~tool|wait|1'], /./],
 'bigger text': ['parent', ['sheet|lang','opt|big|true'], /./],
 'food tomorrow': ['food', ['tab|people'], /./],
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
      else { const sel = s[0] === '~' ? `[data-a*="${s.slice(1)}"]` : `[data-a="${s}"]`; const l = p.locator((s === 'undo' ? '#toast ' : '') + sel).locator('visible=true').first(); const below = await l.evaluate(e => { const r = e.getBoundingClientRect(), f0 = document.getElementById('foot').getBoundingClientRect(), f = f0.height ? f0 : document.getElementById('bar').getBoundingClientRect(); return e.closest('#scr') && r.bottom > f.top ? (r.bottom - f.top) / 500 : 0; }, null, { timeout: 1500 }); scr = Math.max(scr, below); await l.click({ timeout: 1500 }); } } catch (e) { er.push(`STEP ${s}: ${e.message.split('\n')[0]}`); break; }
      await p.waitForTimeout(60); for (const i of await check(p)) issues.set(i, (issues.get(i) || new Set()).add(name + m)); }
    await p.waitForTimeout(350); for (const i of await check(p)) issues.set(i, (issues.get(i) || new Set()).add(name + m));
    const t = await p.evaluate(() => document.getElementById('app').innerText); if (!m && !re.test(t)) er.push('END TEXT not found: ' + t.replace(/\s+/g, ' ').slice(0, 160)); const n = await p.evaluate(() => window.__taps || 0) - n0; rows.push([name, n, words, scr.toFixed(1)]); if (er.length) { bad++; console.log('✗', m, name, er.join(' | ')); } await p.close(); }
  console.log('mode', m || 'en', rows.map(r => `\n  ${r[0]}: taps ${r[1]}, words ${r[2]}, scroll ${r[3]}`).join('')); }
console.log('failed', bad); for (const [k, v] of issues) console.log('•', k, '←', [...v].slice(0, 2).join('; '), v.size); await b.close();
