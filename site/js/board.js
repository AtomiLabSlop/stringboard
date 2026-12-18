/* Stringboard board page */
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const GAME = new URLSearchParams(location.search).get('game') || 'gta6';
const VW = 1100, VH = 1000;
const COL = { red: '#d1786b', yellow: '#b78932', green: '#779a67', blue: '#6c93c4', white: '#998e8c', black: '#59504f' };   // soft M3 tones (tone 60)
const COL_NAME = { red: 'Red', yellow: 'Amber', green: 'Green', blue: 'Blue', white: 'Grey', black: 'Dark', line: 'Clear line' };
const LINE = 'rgba(123,118,117,.55)'; // clear line: a faint see-through grey, strings only
const CARD_BG = { white: '#ffffff', cream: '#efe6e5', tan: '#ffdad6', sage: '#ffdea3', slate: '#d1e4ff', black: '#332f2f' };   // keys kept for saved boards
const CARD_BG_NAME = { default: 'Default', white: 'White', cream: 'Neutral', tan: 'Red tint', sage: 'Amber tint', slate: 'Blue tint', black: 'Dark' };
const DEF = { cardSize: 1, imgSize: 1, shape: 'rect', rounded: false, cardRounded: false, style: 'authentic', font: 'sans', fontSize: 1, tilt: 3, bg: 'cork', frame: 'white', strColor: 'red', tension: .25, pinColor: 'red', penColor: 'red', penSize: 'fine', cardBg: null, lamp: false, strW: 'normal', strSee: false, couples: true, kids: true, facts: 'back', grpShow: 'fill', strFocus: true, gv: 1 };
const STR_W = { thin: 1.3, normal: 2, thick: 3.2 };

let IMGS = {};
let S, st, view, scale = 1, mode = null, selNote = null, openCard = null, undoNow = null;
const board = $('#board'), stage = $('#stage'), cardsEl = $('#cards'), notesEl = $('#notes'), strSvg = $('#strings'), ink = $('#ink'), pinSvg = $('#pins');
const els = {};

let saveT;
/* where you are, kept as chapter + how far into it (or "the end of it"), so a mid-chapter spot stays mid-chapter */
function markNow() { const ch = S.steps[st.now].ch; st.nowCh = ch; st.nowEnd = st.now === SB.chapterEnd(S, ch); st.nowOff = st.now - SB.chapterStart(S, ch); }
function save() {
  if (S && S.steps[st.now]) markNow();   // progress also kept as a story position, so it survives added steps
  clearTimeout(saveT); saveT = setTimeout(() => { if (!SB.setState(GAME, st)) toast('Could not save – browser storage is full.'); }, 250);
  if (!hist.mute) { clearTimeout(hist.t); hist.t = setTimeout(commitHist, 600); }
}
/* ---------- undo / redo: snapshots of the board, last 10 actions. Rapid changes (sliders, typing) group into one step. ---------- */
const HIST_MAX = 100;
const hist = { u: [], r: [], last: null, t: null, mute: false };
const imgPool = new Map(), imgKey = new Map();
const snap = s => JSON.stringify(s, (k, v) => {
  if (typeof v === 'string' && v.length > 2000 && v.startsWith('data:')) {
    let key = imgKey.get(v); if (!key) { key = '\u0000img' + imgPool.size; imgPool.set(key, v); imgKey.set(v, key); } return key;
  } return v; });
const unsnap = j => JSON.parse(j, (k, v) => typeof v === 'string' && v.startsWith('\u0000img') ? imgPool.get(v) : v);
function commitHist() {
  const cur = snap(st);
  if (hist.last === null) { hist.last = cur; return; }
  if (cur === hist.last) return;
  hist.u.push(hist.last); if (hist.u.length > HIST_MAX) hist.u.shift();
  hist.r = []; hist.last = cur; updHistBtns();
}
function updHistBtns() { $('#undoBtn').disabled = !hist.u.length; $('#redoBtn').disabled = !hist.r.length; }
function restore(json) {
  hist.last = json; st = unsnap(json); view = Math.min(view, st.now);
  hist.mute = true; save(); hist.mute = false;
  hideNoteBar(); syncSettings(); applySettings(); renderTimeline(); nbSync(); hoverKey = null; modifyKey = null;
  if (openCard) { if (els[openCard] && !els[openCard].hidden) openCardPanel(openCard); else closePanel('cardPanel'); }
  updHistBtns();
}
function undo() { clearTimeout(hist.t); commitHist(); if (!hist.u.length) return; hist.r.push(hist.last); restore(hist.u.pop()); }
function redo() { clearTimeout(hist.t); commitHist(); if (!hist.r.length) return; hist.u.push(hist.last); restore(hist.r.pop()); }
function toast(msg, action, fn, action2, fn2) {
  const t = $('#toast'); t.innerHTML = ''; t.append(msg);
  [[action, fn], [action2, fn2]].forEach(([a, f], i) => { if (!a) return; const b = document.createElement('sl-button'); b.size = 'small'; b.variant = i ? 'default' : 'primary'; b.outline = true; b.textContent = a; b.onclick = () => { f(); t.classList.remove('on'); }; t.append(b); });
  t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), action ? 10000 : 3500);
}
const lum = hex => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const hash = s => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 2000) / 1000 - 1; };

/* ---------- silhouettes (generic, original) ---------- */
function sil(c) {
  const col = c.masked ? '#5f5953' : '#8f877c';
  if (c.grp) {
    const head = (x, r, f) => `<circle cx="${x}" cy="${46 - r}" r="${r}" fill="${f}"/><path d="M${x - r * 2} 80 Q${x - r * 2} 52 ${x} 52 Q${x + r * 2} 52 ${x + r * 2} 80Z" fill="${f}"/>`;
    return `<svg viewBox="0 0 110 80" preserveAspectRatio="xMidYMax meet">${head(30, 9, col)}${head(80, 9, col)}${head(55, 11, c.masked ? '#77706a' : '#a39b90')}${c.masked ? '<text x="55" y="34" text-anchor="middle" font-size="16" font-weight="700" fill="#f4efe4">?</text>' : ''}</svg>`;
  }
  return `<svg viewBox="0 0 110 80" preserveAspectRatio="xMidYMax meet"><circle cx="55" cy="30" r="14" fill="${col}"/><path d="M25 80 Q25 50 55 50 Q85 50 85 80Z" fill="${col}"/></svg>`;
}

/* ---------- build ---------- */
function buildCards() {
  S.chars.forEach(c => {
    const d = document.createElement('div');
    d.className = 'card' + (c.main ? ' main' : '') + (c.note ? ' note-card' : '');
    d.dataset.id = c.id; d.tabIndex = 0; d.setAttribute('role', 'button');
    d.innerHTML = `<div class="phw"><div class="pht">${sil(c)}<img alt="" referrerpolicy="no-referrer" draggable="false"></div>${XSVG}</div><div class="nm"></div><div class="rl"></div><div class="ex"></div><ul class="cf"></ul>` +
      `<div class="back"><div class="bn"></div><ul class="bf"></ul></div><svg class="cink" aria-hidden="true"></svg>` +
      `<i class="curl" aria-hidden="true"><i class="fshade"></i><i class="flap"></i></i>` +
      `<button class="corner" type="button" tabindex="-1" aria-label="Turn card over"></button>`;
    d.addEventListener('pointerenter', e => hotCard(d, e));
    d.querySelector('img').addEventListener('error', e => { e.target.dataset.failed = e.target.getAttribute('src') || ''; e.target.parentNode.classList.remove('has'); });
    d.querySelector('img').addEventListener('load', e => { delete e.target.dataset.failed; });
    cardsEl.append(d); els[c.id] = d;
    dragify(d, () => st.pos[c.id] || { x: c.x, y: c.y }, p => { moveGroup(c.id, p); st.pos[c.id] = p; }, () => openCardPanel(c.id));
    // double-click a card to open its settings (not on the corner, which turns it over)
    d.addEventListener('dblclick', e => { if (mode || performance.now() - cornerTap < 600 || e.target.closest('.cset,.txt')) return; openCardPanel(c.id); });
    d.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCardPanel(c.id); } });
  });
}
const byId = id => S.chars.find(c => c.id === id);
/* red cross for characters who died, a little wider than the photo */
const XSVG = `<svg class="xx" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#625d5c" stroke-width="3.5" stroke-linecap="round"><path d="M6 6 L94 94"/><path d="M94 6 L6 94"/></g></svg>`;
const flipped = new Set(), expanded = new Set();
/* turning a card over: the whole corner square counts, including the cut-out hole where the pointer would otherwise hit the board */
document.addEventListener('pointerdown', e => {
  if (e.button > 0 || mode === 'select') return;
  // the top-most card under the pointer whose corner square holds the point
  const d = [...document.querySelectorAll('#cards .card.hot')].sort((m, n) => n.style.zIndex - m.style.zIndex).find(d => {
    const k = d.querySelector('.corner'); if (!k || getComputedStyle(k).display === 'none') return false;
    const r = k.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
  if (!d) return;
  e.preventDefault(); e.stopPropagation();
  // pressing the corner can still drag the card; only a tap (no movement) turns it over
  const id = d.dataset.id, tap = () => { cornerTap = performance.now(); cornerClick(id); };
  if (mode) tap(); else d._drag(e, tap);
}, true);
let cornerTap = 0;
/* the corner lifts only while a mouse points at it (touch screens keep a small fold showing instead) */
document.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  $$('#cards .card.chot, #cards .card.hot').forEach(d => {
    const k = d.querySelector('.corner'), on = d.classList.contains('hot') && !!k && getComputedStyle(k).display !== 'none' && !mode && (() => {
      const r = k.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; })();
    d.classList.toggle('chot', on);
  });
}, { passive: true });
/* the lifted corner leaves a hole the pointer falls through; keep the card "hot" while the pointer is anywhere inside its box */
function hotCard(d, e) {
  if (d.classList.contains('hot')) return;
  if (e && e.clientX != null) { const top = document.elementFromPoint(e.clientX, e.clientY); if (top && !d.contains(top) && top.closest('.panel,.notebook,.top,.tray,sl-drawer,sl-dialog')) return; } d.classList.add('hot'); lightStrings(d.dataset.id);
  const off = e => { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { d.classList.remove('hot'); if (litId === d.dataset.id) lightStrings(null); document.removeEventListener('pointermove', off); } };
  document.addEventListener('pointermove', off);
}          // view-only: which cards are turned over / opened up
const factsMode = id => (st.cards[id] || {}).facts || st.set.facts;
/* any interaction anywhere else turns flipped cards face up again */
document.addEventListener('pointerdown', e => {
  if (!flipped.size && !expanded.size) return;
  const on = e.target.closest && e.target.closest('#cards .card');
  // the lifted corner is a hole the pointer falls through to the card below, so "on this card" means inside its box
  const inside = id => { if (on && on.dataset.id === id) return true; const r = els[id] && els[id].getBoundingClientRect();
    return !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
  [...flipped].forEach(id => { if (!inside(id)) cornerClick(id); });
  [...expanded].forEach(id => { if (!inside(id)) cornerClick(id); });
}, true);
function cornerClick(id) {
  const m = factsMode(id), d = els[id];
  if (m === 'peek') { expanded.has(id) ? expanded.delete(id) : expanded.add(id); renderCards(); return; }
  if (m !== 'back') return;
  d.classList.add('turning');                               // squeeze, swap side, open again
  setTimeout(() => { flipped.has(id) ? flipped.delete(id) : flipped.add(id); renderCards(); d.classList.remove('turning'); }, 140);
}
/* couples the story has confirmed by this point (data: [a, b, from]) */
/* couples: [a, b, from, until?]. A couple stays a couple after a death; a break-up (until) ends it, and the cards then say "Ex of …" */
const couplesAt = v => st.set.couples ? (S.couples || []).filter(([a, b, s, e]) => s <= v && (e == null || v < e) && byId(a).a <= v && byId(b).a <= v).sort((x, y) => y[2] - x[2]) : [];
const partnersOf = (id, v = view) => bondsAt(v).filter(({ a, b }) => a === id || b === id).map(({ a, b }) => a === id ? b : a);
const partnerOf = (id, v = view) => partnersOf(id, v)[0] || null;
const exesOf = (id, v = view) => (S.couples || []).filter(([a, b, s, e]) => e != null && e <= v && (a === id || b === id)).map(([a, b]) => a === id ? b : a);
/* the two cards of a couple always overlap by at least 5px somewhere along their edges; returns the partner's new spot or null */
function touch(aPos, A, bPos, B, ov = 5) {
  const al = aPos.x, ar = aPos.x + A.w, at = aPos.y, ab = aPos.y + A.h; let { x, y } = bPos;
  if (Math.min(ar, x + B.w) - Math.max(al, x) < ov) x = x + B.w / 2 > (al + ar) / 2 ? ar - ov : al + ov - B.w;
  if (Math.min(ab, y + B.h) - Math.max(at, y) < ov) y = y + B.h / 2 > (at + ab) / 2 ? ab - ov : at + ov - B.h;
  return x === bPos.x && y === bPos.y ? null : { x: Math.round(x), y: Math.round(y) };
}
/* a bonded card may tuck under its partner, but never so far that it disappears: at most about a third of it is covered */
function unbury(aPos, A, bPos, B) {
  const dx = bPos.x + B.w / 2 - aPos.x - A.w / 2, dy = bPos.y + B.h / 2 - aPos.y - A.h / 2, mw = (A.w + B.w) / 2 * .65, mh = (A.h + B.h) / 2 * .65;
  if (Math.abs(dx) >= mw || Math.abs(dy) >= mh) return null;
  return Math.abs(dx) / mw >= Math.abs(dy) / mh
    ? { x: Math.round(bPos.x + (dx < 0 ? -1 : 1) * mw - dx), y: bPos.y }
    : { x: bPos.x, y: Math.round(bPos.y + (dy < 0 ? -1 : 1) * mh - dy) };
}
function enforcePairs(v = view, only) {   // only: just the bonds of these (new) cards, so hand-placed pairs stay put
  bondsAt(v).forEach(({ a, b }) => { const A = els[a], B = els[b]; if (!A || !B || A.hidden || B.hidden) return;
    if (only && !only.includes(a) && !only.includes(b)) return;
    const pa = st.pos[a] || { x: byId(a).x, y: byId(a).y }, pb = st.pos[b] || { x: byId(b).x, y: byId(b).y };
    const sa = { w: A.offsetWidth, h: A.offsetHeight }, sb = { w: B.offsetWidth, h: B.offsetHeight };
    const u = unbury(pa, sa, pb, sb) || pb, n = touch(pa, sa, u, sb) || u; if (n !== pb) st.pos[b] = n; });
}
/* ---------- groups: overlapping cards the user has tied together (st.groups = [[id, id, …], …]).
   Families (couples, children) behave the same way: their cards keep their places relative to each other. ---------- */
const cardBox = id => { const d = els[id], c = byId(id), p = st.pos[id] || { x: c.x, y: c.y }; return { x: p.x, y: p.y, w: d.offsetWidth, h: d.offsetHeight }; };
const shown = id => els[id] && !els[id].hidden;
const boxesTouch = (A, B) => Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x) > 0 && Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y) > 0;
/* every card in the same overlapping pile as this one (cards touching cards touching …) */
function stackOf(id) {
  const all = S.chars.map(c => c.id).filter(shown), out = [id];
  for (let k = 0; k < out.length; k++) { const A = cardBox(out[k]); all.forEach(o => { if (!out.includes(o) && boxesTouch(A, cardBox(o))) out.push(o); }); }
  return out;
}
/* piles: groups of 2+ visible cards that overlap each other, even a little */
function piles() {
  const ids = S.chars.map(c => c.id).filter(shown), done = new Set(), out = [];
  ids.forEach(id => { if (done.has(id)) return; const s = stackOf(id); s.forEach(x => done.add(x)); if (s.length > 1) out.push(s); });
  return out;
}
const groupIdx = id => (st.groups || []).findIndex(g => g.includes(id));
/* groups as they show at this point of the story: only cards already on the board, and only if 2+ of them are */
const visGroups = (v = view) => (st.groups || []).map(g => g.filter(id => byId(id) && byId(id).a <= v)).filter(g => g.length > 1);
/* cards that move as one: user groups and families, merged where they share a card */
function rigidSets(v = view) {
  const root = {}, find = x => root[x] == null || root[x] === x ? x : (root[x] = find(root[x])), join = (a, b) => { root[find(a)] = find(b); };
  const vg = visGroups(v), loose = new Set(st.loose || []), bonds = bondsAt(v).filter(({ a, b }) => !loose.has(a) && !loose.has(b));   // ungrouped families move freely
  vg.forEach(g => g.slice(1).forEach(x => join(g[0], x))); bonds.forEach(({ a, b }) => join(a, b));
  const sets = {}; S.chars.forEach(c => { if (c.a > v) return; const r = find(c.id); (sets[r] = sets[r] || []).push(c.id); });
  return Object.values(sets).filter(ids => ids.length > 1).map(ids => ({ ids, key: ids.slice().sort().join(','),
    user: vg.some(g => g.some(x => ids.includes(x))), fam: bonds.some(({ a }) => ids.includes(a)) }));
}
var tapKey = null, modifyKey = null, hoverKey = null, grpLayer = null, grpFill = null, lookPreview = null;   // lookPreview: pointer spot after the look button was clicked   // var: used by renders that can run before this point
function moveGroup(id, np) {
  const set = rigidSets().find(g => g.ids.includes(id)); if (!set || set.key === modifyKey) return;   // in Modify, cards move one by one
  const c = byId(id), old = st.pos[id] || { x: c.x, y: c.y }, dx = np.x - old.x, dy = np.y - old.y; if (!dx && !dy) return;
  set.ids.forEach(o => { if (o === id || !shown(o)) return; const b = cardBox(o), n = { x: b.x + dx, y: b.y + dy };
    st.pos[o] = n; els[o].style.left = n.x + 'px'; els[o].style.top = n.y + 'px'; });
}
function setGroup(id, on) {
  st.groups = (st.groups || []).filter(g => !g.includes(id));
  if (on) { const s = stackOf(id); st.groups = st.groups.map(g => g.filter(x => !s.includes(x))).filter(g => g.length > 1); st.groups.push(s); }
  save(); renderStrings();
}
function groupRect(ids) {
  const bs = ids.filter(shown).map(cardBox), m = 10;
  const x = Math.min(...bs.map(b => b.x)) - m, y = Math.min(...bs.map(b => b.y)) - m;
  return { x, y, w: Math.max(...bs.map(b => b.x + b.w)) + m - x, h: Math.max(...bs.map(b => b.y + b.h)) + m - y };
}
const GRP_SHOW = ['hover', 'line', 'fill'], GRP_SHOW_NAME = { hover: 'Outline on hover', line: 'Dashed outline always', fill: 'Soft fill always' };
/* outlines for every group / family; buttons (Modify, Ungroup, look) appear on hover */
function drawGroups() {
  if (!grpLayer) { grpLayer = document.createElement('div'); grpLayer.className = 'grplayer'; stage.insertBefore(grpLayer, $('#notes'));
    grpFill = document.createElement('div'); grpFill.className = 'grpfills'; stage.insertBefore(grpFill, cardsEl); }   // fills sit under the cards
  const inG = new Set(rigidSets().filter(g => g.ids.filter(shown).length > 1).flatMap(g => g.ids));
  S.chars.forEach(c => els[c.id] && els[c.id].classList.toggle('ingrp', inG.has(c.id)));
  const sets = inkMode() ? [] : rigidSets().filter(g => g.ids.filter(shown).length > 1), phone = compact(), show = phone ? 'fill' : st.set.grpShow || 'hover', seen = new Set();   // phones: no hover, so groups always show as a soft grey area
  if (modifyKey && !sets.some(g => g.key === modifyKey)) modifyKey = null;
  grpLayer.style.setProperty('--inv', 1 / scale);
  sets.forEach(g => {
    seen.add(g.key);
    let el = grpLayer.querySelector(`[data-key="${g.key}"]`);
    if (!el) {
      el = document.createElement('div'); el.className = 'grpbox'; el.dataset.key = g.key;
      el.innerHTML = '<svg class="gline" aria-hidden="true"><rect class="d" width="100%" height="100%" rx="12"/><rect class="l" width="100%" height="100%" rx="12"/></svg><div class="gtools"><button type="button" class="gmore" aria-label="Group settings"><sl-icon name="settings"></sl-icon></button><button type="button" class="gmod"></button><button type="button" class="gun"><sl-icon name="x-lg"></sl-icon>Ungroup</button>'
        + '<button type="button" class="glook" aria-label="How groups show"><sl-icon name="eye"></sl-icon></button></div>';
      el.querySelector('.gmore').addEventListener('click', e => { e.stopPropagation(); el.classList.toggle('menu'); });
      el.querySelector('.gmod').addEventListener('click', e => { e.stopPropagation(); el.classList.remove('menu'); toggleModify(g.key); });
      el.querySelector('.gun').addEventListener('click', e => { e.stopPropagation(); ungroup(el.dataset.key); });
      el.querySelector('.glook').addEventListener('click', e => { e.stopPropagation();
        st.set.grpShow = GRP_SHOW[(GRP_SHOW.indexOf(st.set.grpShow || 'hover') + 1) % 3]; lookPreview = { x: e.clientX, y: e.clientY }; save(); syncSettings(); drawGroups(); toast(GRP_SHOW_NAME[st.set.grpShow] + '.'); });
      grpLayer.append(el);
    }
    // right after the look button is clicked the hovered group shows the chosen look as it is when not hovered, until the pointer moves
    const r = groupRect(g.ids), mod = g.key === modifyKey, near = phone ? g.key === tapKey || mod : g.key === hoverKey || mod, /* phones: the settings button comes with a tap */ hot = near && !(lookPreview && !mod);
    let f = grpFill.querySelector(`[data-key="${g.key}"]`); if (!f) { f = document.createElement('div'); f.className = 'grpfill'; f.dataset.key = g.key; grpFill.append(f); }
    Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); f.style.cssText = el.style.cssText;
    f.className = 'grpfill' + (mod ? ' mod' : hot ? ' hot' : show === 'fill' ? ' on' : '');
    el.classList.toggle('on', near || show !== 'hover'); el.classList.toggle('hot', hot); el.classList.toggle('mod', mod);
    el.classList.toggle('tools', near); el.classList.toggle('bare', near && !hot && show === 'hover');
    el.classList.toggle('fill', show === 'fill' && !hot); el.classList.toggle('fam', g.fam && !g.user);
    el.querySelector('.gmod').innerHTML = mod ? '<sl-icon name="check-lg"></sl-icon>Done' : '<sl-icon name="arrows-move"></sl-icon>Modify';
    el.querySelector('.gmod').title = mod ? 'Lock the cards in place again' : 'Move these cards one by one';
    el.querySelector('.glook').title = 'Showing: ' + GRP_SHOW_NAME[show].toLowerCase() + '. Click to change.';
  });
  // semi-automatic grouping: any pile of overlapping cards that isn't one group yet gets a Group button at its top-right corner
  if (!inkMode()) piles().forEach(ids => {
    if (sets.some(g => ids.every(id => g.ids.includes(id)))) return;
    const key = 'p:' + ids.slice().sort().join(','); seen.add(key);
    let b = grpLayer.querySelector(`[data-key="${key}"]`);
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'gsuggest'; b.dataset.key = key; b.title = 'Make these cards a group';
      b.innerHTML = '<sl-icon name="group_work"></sl-icon>Group';
      b.addEventListener('pointerdown', e => e.stopPropagation());
      b.addEventListener('click', e => { e.stopPropagation(); const ids = b.dataset.key.slice(2).split(',');
        // the pile becomes its own group; cards taken out of a family stay out of it (no family bond pulls them back into a bigger group)
        setGroup(ids[0], true); toast('Cards grouped. They move together now.', 'Undo', undo); });
      grpLayer.append(b); }
    const r = groupRect(ids); Object.assign(b.style, { left: (r.x + r.w) + 'px', top: r.y + 'px' });
  });
  [...grpLayer.children, ...grpFill.children].forEach(el => { if (!seen.has(el.dataset.key)) el.remove(); });
}
function toggleModify(key) {
  if (modifyKey === key) { modifyKey = null; renderCards(); save(); }   // Done: every card stays exactly where it was put
  else { modifyKey = key; toast('Move the cards one by one, then press Done.'); }
  drawGroups();
}
/* the "take out" button floats over the pointed-at card in its own layer, so the cards piled on top never hide it */
let coutEl = null;
function placeCout(e) {
  if (!coutEl) { coutEl = document.createElement('button'); coutEl.type = 'button'; coutEl.className = 'coutbtn'; coutEl.hidden = true;
    coutEl.title = 'Take out of the group'; coutEl.setAttribute('aria-label', 'Take out of the group'); coutEl.innerHTML = '<sl-icon name="logout"></sl-icon>';
    coutEl.addEventListener('pointerdown', ev => ev.stopPropagation());
    coutEl.addEventListener('click', ev => { ev.stopPropagation(); const id = coutEl.dataset.id; coutEl.hidden = true; if (id) leaveGroup(id); });
    stage.append(coutEl); }
  if (e && e.target === coutEl) return;
  const d = mode || compact() || board.classList.contains('grouping') ? null
    : [...document.querySelectorAll('#cards .card.hot.ingrp:not(.drag)')].sort((m, n) => n.style.zIndex - m.style.zIndex)[0];
  if (!d) { coutEl.hidden = true; return; }
  // the button's centre sits on one fixed point of the card (just inside its top-right corner, tilt included), in board units,
  // so it stays on that same spot of the card at every zoom
  const b = cardBox(d.dataset.id), k = 14, m = new DOMMatrix(getComputedStyle(d).transform === 'none' ? undefined : getComputedStyle(d).transform);
  const q = m.transformPoint(new DOMPoint(b.w / 2 - k, -b.h / 2 + k));
  coutEl.dataset.id = d.dataset.id; coutEl.hidden = false;
  coutEl.style.left = (b.x + b.w / 2 + q.x) + 'px'; coutEl.style.top = (b.y + b.h / 2 + q.y) + 'px';
}
board.addEventListener('pointermove', e => { if (!e.buttons) placeCout(e); else if (coutEl) coutEl.hidden = true; }, { passive: true });
board.addEventListener('pointerleave', () => { if (coutEl) coutEl.hidden = true; });
/* one card out of its group (or family pile): it stops moving with the others and steps just outside the outline */
const groupOf = id => rigidSets().find(g => g.ids.includes(id) && g.ids.filter(shown).length > 1);
function leaveGroup(id) {
  const g = groupOf(id); if (!g) return;
  st.groups = (st.groups || []).map(x => x.filter(y => y !== id)).filter(x => x.length > 1);
  if (partnersOf(id).length) st.loose = [...new Set([...(st.loose || []), id])];
  const rest = g.ids.filter(x => x !== id && shown(x)), r = groupRect(rest), b = cardBox(id);
  if (modifyKey === g.key) modifyKey = null;
  const y0 = Math.max(r.y, Math.min(b.y, r.y + r.h - b.h)), x0 = Math.max(r.x, Math.min(b.x, r.x + r.w - b.w)), gap = 24;
  const others = S.chars.map(c => c.id).filter(x => x !== id && shown(x)).map(cardBox);
  const free = p => !others.some(o => boxesTouch({ x: p.x - 8, y: p.y - 8, w: b.w + 16, h: b.h + 16 }, o));
  const tries = [{ x: r.x + r.w + gap, y: y0 }, { x: x0, y: r.y + r.h + gap }, { x: r.x - b.w - gap, y: y0 }, { x: x0, y: r.y - b.h - gap }];
  for (let k = 1; k < 6; k++) tries.push({ x: r.x + r.w + gap + k * (b.w + gap) / 2, y: y0 }, { x: x0, y: r.y + r.h + gap + k * (b.h + gap) / 2 });
  const p = tries.find(free) || tries[0], to = { x: Math.round(p.x), y: Math.round(p.y) };
  hoverKey = null; moveCards({ [id]: to }, 'Card taken out of the group.');
  if (openCard === id) openCardPanel(id);
}
function ungroup(key) {
  const ids = key.split(','); if (modifyKey === key) modifyKey = null;
  st.groups = (st.groups || []).filter(g => !g.some(x => ids.includes(x))); hoverKey = null;
  st.loose = [...new Set([...(st.loose || []), ...ids.filter(id => partnersOf(id).length)])];   // families too
  save(); renderStrings();
  toast('Cards ungrouped. They move one by one now.', 'Undo', undo);
}
board.addEventListener('pointermove', e => {
  if (e.buttons) return;                                               // dragging: renderStrings keeps the outlines in step
  if (lookPreview && Math.hypot(e.clientX - lookPreview.x, e.clientY - lookPreview.y) > 4) { lookPreview = null; drawGroups(); }
  const v = toVirtual(e), top = 34 / scale; let hit = null;
  rigidSets().forEach(g => { if (hit || g.ids.filter(shown).length < 2) return; const r = groupRect(g.ids);
    if (v.x >= r.x && v.x <= r.x + r.w && v.y >= r.y - top && v.y <= r.y + r.h) hit = g.key; });
  if (hit !== hoverKey) { hoverKey = hit; drawGroups(); }
  board.classList.toggle('ongroup', !!hit && !e.target.closest('.card,.note'));   // grab cursor inside an outline
});
board.addEventListener('pointerleave', () => { hoverKey = null; drawGroups(); });
board.addEventListener('wheel', () => requestAnimationFrame(drawGroups), { passive: true });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && modifyKey) toggleModify(modifyKey); });
const custom = id => (st.cards[id] = st.cards[id] || {});
/* main characters: the story marks some (red stripe, bigger card, centre of auto-arrange); you can turn it on or off per card */
const isMain = id => { const cu = st.cards[id]; return cu && cu.main != null ? !!cu.main : !!(byId(id) || {}).main; };
/* Stacking: cards under strings 10+, strings 500, cards over strings 600+, notes 900, pins 1000. Last moved card is highest in its layer. */
function cardZ(id) { const i = st.order.indexOf(id); return ((st.cards[id] || {}).over || flipped.has(id) ? 600 : 10) + (i < 0 ? 0 : i + 1); }
function bringToFront(id) { st.order = st.order.filter(x => x !== id).concat(id); S.chars.forEach(c => { els[c.id].style.zIndex = cardZ(c.id); }); }
function roleAt(c, v) { let r = c.r; (c.rs || []).forEach(([s, t]) => { if (s <= v) r = t; }); return r; }

/* ---------- render ---------- */
function applySettings() {
  const s = st.set;
  stage.className = 'stage st-' + s.style + ' font-' + s.font + (s.shape === 'circle' ? ' st-circle' : '') + (s.rounded && s.shape !== 'circle' ? ' st-rounded' : '') + (s.cardRounded ? ' st-cardround' : '');
  // the map background only exists for titles that have a map (GTA VI)
  const hasMap = GAME === 'gta6' || !!(S && S.map);
  if (s.bg === 'map' && !hasMap) s.bg = 'cork';
  if (s.bg === 'darkcork') s.bg = 'cork';   // the old pink 'Tinted' board is gone
  board.className = 'board bg-' + s.bg;
  $('#frame').className = 'frame f-' + s.frame;
  s.lamp = false; document.body.classList.toggle('lamp-on', false);
  $('#lampBtn').checked = s.lamp;
  $('#pen').style.setProperty('--pc', COL[s.penColor]);
  renderCards(); renderNotes(); renderInk();
}
function renderCards() {
  const s = st.set;
  // nothing pinned up yet (very start of a story): say so instead of an empty board
  let empty = $('#boardEmpty'); if (!empty) { empty = document.createElement('div'); empty.id = 'boardEmpty'; empty.className = 'boardempty';
    empty.innerHTML = '<b>Nothing pinned up yet</b>Move on in the story with the arrow next to the slider, or press Update progress.'; board.append(empty); }
  empty.hidden = S.chars.some(c => c.a <= view);
  S.chars.forEach(c => {
    const d = els[c.id], cu = st.cards[c.id] || {}, vis = c.a <= view;
    d.hidden = !vis; if (!vis) return;
    const p = st.pos[c.id] || { x: c.x, y: c.y };
    const mn = isMain(c.id), w = (mn ? 160 : 130) * s.cardSize; d.classList.toggle('main', mn);
    d.style.setProperty('--cw', w + 'px');
    d.style.setProperty('--phh', (mn ? 104 : 80) * s.imgSize * s.cardSize + 'px');
    d.style.setProperty('--fs', 13.5 * s.fontSize * s.cardSize + 'px');
    d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; d.style.zIndex = cardZ(c.id);
    d.style.rotate = (hash(c.id) * s.tilt).toFixed(2) + 'deg';
    const bgKey = cu.bg || (!c.note && s.cardBg), bg = bgKey ? CARD_BG[bgKey] : null;
    if (bg) { const dark = lum(bg) < .35; d.style.setProperty('--bgc', bg); d.style.setProperty('--fg', dark ? '#f7efee' : '#1e1b1a'); d.style.setProperty('--fg2', dark ? '#ccc5c4' : '#4a4645'); }
    else ['--bgc', '--fg', '--fg2'].forEach(k => d.style.removeProperty(k));
    d.classList.toggle('dead', !!c.dead && view >= c.dead);
    const facts = c.f.filter(([st0]) => st0 <= view).map(([, x]) => x), fm = factsMode(c.id);
    if (fm !== 'back') flipped.delete(c.id); if (fm !== 'peek') expanded.delete(c.id);
    const shown = fm === 'below' || expanded.has(c.id) ? facts : fm === 'peek' ? facts.slice(0, 3) : [];
    const li = x => { const l = document.createElement('li'); l.textContent = x; return l; };
    d.querySelector('.cf').replaceChildren(...shown.map(li));
    d.querySelector('.bf').replaceChildren(...(facts.length ? facts : ['Nothing yet.']).map(li));
    d.querySelector('.bn').textContent = cu.n || c.n;
    d.classList.toggle('flipped', flipped.has(c.id));
    d.classList.toggle('m-back', fm === 'back' && !c.note); d.classList.toggle('m-peek', fm === 'peek' && facts.length > 3); d.classList.toggle('open', expanded.has(c.id));
    d.querySelector('.corner').setAttribute('aria-label', fm === 'peek' ? (expanded.has(c.id) ? 'Show less' : 'Show everything') : flipped.has(c.id) ? 'Turn card face up' : 'Turn card over');
    d.querySelector('.nm').textContent = cu.n || c.n;
    d.querySelector('.rl').textContent = cu.r || roleAt(c, view);
    const ex = exesOf(c.id, view).filter(o => byId(o).a <= view).map(o => (st.cards[o] || {}).n || byId(o).n);
    d.querySelector('.ex').textContent = ex.length ? 'Ex of ' + ex.join(' and ') : '';
    const ph = d.querySelector('.pht'), img = ph.querySelector('img');
    const src = cu.img || (IMGS[c.id] && IMGS[c.id].url);
    if (src) { if (img.getAttribute('src') !== src) { delete img.dataset.failed; img.src = src; } ph.classList.toggle('has', img.dataset.failed !== src); }
    else { img.removeAttribute('src'); ph.classList.remove('has'); }
    d.setAttribute('aria-label', (cu.n || c.n) + ', ' + d.querySelector('.rl').textContent);
  });
  requestAnimationFrame(() => S.chars.forEach(c => renderCardInk(c.id)));
  requestAnimationFrame(renderStrings);
}
function pinOf(id) {
  const d = els[id], c = byId(id), p = st.pos[id] || { x: c.x, y: c.y };
  const w = d.offsetWidth, h = d.offsetHeight, a = hash(id) * st.set.tilt * Math.PI / 180, dd = h / 2 - 7;
  const cx = p.x + w / 2, cy = p.y + h / 2;
  return [cx + dd * Math.sin(a), cy - dd * Math.cos(a)];
}
function renderStrings() {
  const s = st.set, line = s.strColor === 'line', col = line ? LINE : COL[s.strColor], base = STR_W[s.strW] || 2;
  let out = '', pins = new Set();
  // grouped cards: one person gets one string to the group, to its nearest card
  const gOf = {}; visGroups(view).forEach((g, i) => g.forEach(id => { gOf[id] = 'g' + i; }));
  // every outlined group (your own and families that move together): no strings between its own cards
  const setOf = {}; rigidSets(view).filter(g => g.ids.filter(shown).length > 1).forEach((g, i) => g.ids.forEach(id => { setOf[id] = i; }));
  const same = (a, b) => setOf[a] != null && setOf[a] === setOf[b];
  // what can get a string: the story's links, plus family ties (parents, couples) once those cards are apart, e.g. taken out of the family
  const vis = id => byId(id).a <= view, L = [], has = new Set();
  S.links.forEach(([a, b, step]) => { if (step > view || !vis(a) || !vis(b)) return; L.push([a, b]); has.add([a, b].sort().join('|')); });
  bondsAt(view).forEach(({ a, b }) => { if (vis(a) && vis(b) && !has.has([a, b].sort().join('|'))) L.push([a, b]); });
  const drawn = L.filter(([a, b]) => { if (same(a, b)) { pins.add(a); pins.add(b); return false; } return true; });
  const unit = id => gOf[id] || id, best = {};
  drawn.forEach(([a, b], i) => { if (!gOf[a] && !gOf[b] || unit(a) === unit(b)) return; const k = [unit(a), unit(b)].sort().join('|');
    const [x1, y1] = pinOf(a), [x2, y2] = pinOf(b), d = Math.hypot(x2 - x1, y2 - y1); if (!best[k] || d < best[k].d) best[k] = { d, i }; });
  drawn.forEach(([a, b], i) => {
    if ((gOf[a] || gOf[b]) && unit(a) !== unit(b) && best[[unit(a), unit(b)].sort().join('|')].i !== i) return;
    const [x1, y1] = pinOf(a), [x2, y2] = pinOf(b), len = Math.hypot(x2 - x1, y2 - y1);
    const sag = s.tension * len * .28, d = `M${x1} ${y1} Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag} ${x2} ${y2}`;
    out += `<path class="str" data-a="${a}" data-b="${b}" d="${d}" fill="none" stroke="${col}" stroke-width="${base}" stroke-linecap="round" opacity="${line ? 1 : .94}"/>`;
    pins.add(a); pins.add(b);
  });
  // see-through: where a string crosses a card, it fades so the card shows through
  let mask = '';
  if (s.strSee) {
    let holes = '';
    S.chars.forEach(c => { const el = els[c.id]; if (!el || el.hidden) return;
      const p = st.pos[c.id] || { x: c.x, y: c.y }, w = el.offsetWidth, h = el.offsetHeight, a = (hash(c.id) * s.tilt).toFixed(2);
      holes += `<rect x="${p.x}" y="${p.y}" width="${w}" height="${h}" fill="#4a4a4a" transform="rotate(${a} ${p.x + w / 2} ${p.y + h / 2})"/>`; });
    mask = `<defs><mask id="strMask" maskUnits="userSpaceOnUse" x="-20000" y="-20000" width="40000" height="40000"><rect x="-20000" y="-20000" width="40000" height="40000" fill="#fff"/>${holes}</mask></defs>`;
    out = `${mask}<g mask="url(#strMask)">${out}</g>`;
  }
  S.chars.forEach(c => { if (c.a <= view) pins.add(c.id); });
  const pc = COL[s.pinColor]; let pout = '';
  pins.forEach(id => { const [x, y] = pinOf(id); pout += `<circle data-id="${id}" cx="${x}" cy="${y}" r="6" fill="${pc}"/>`; });   // flat pin
  strSvg.innerHTML = out; pinSvg.innerHTML = pout;
  // a crowded board gets quieter resting strings, so the web doesn't drown the cards (the lit ones stay full)
  const n = strSvg.querySelectorAll('path.str').length;
  strSvg.style.setProperty('--str-op', n <= 40 ? 1 : Math.max(.4, Math.sqrt(40 / n)).toFixed(2));
  strSvg.classList.toggle('focus', !!s.strFocus); pinSvg.classList.toggle('focus', !!s.strFocus); lightStrings(litId);
  drawGroups();
}
/* focus mode: strings and pins rest in a quiet grey; the card under the pointer lights up its own strings (colour + width) */
let litId = null;
function lightStrings(id) {
  litId = id; const s = st.set; if (!s.strFocus) return;
  const col = s.strColor === 'line' ? LINE : COL[s.strColor], w = (STR_W[s.strW] || 2) * 1.5, on = new Set(id ? [id] : []);
  strSvg.querySelectorAll('path.str').forEach(p => { const hit = id && (p.dataset.a === id || p.dataset.b === id);
    p.classList.toggle('lit', !!hit); p.style.stroke = hit ? col : ''; p.style.strokeWidth = hit ? w : ''; if (hit) { on.add(p.dataset.a); on.add(p.dataset.b); } });
}
function renderTimeline() {
  const tl = $('#tl'); tl.max = st.now; tl.value = view;
  setMPos();
  // the range clamps value to its old max until it has re-rendered: set it again once the new max is in
  tl.updateComplete && tl.updateComplete.then(() => { if (tl.value !== view) tl.value = view; setMPos(); });
  const s = S.steps[view];
  $('#capT').textContent = (view === st.now ? 'Now · ' : '') + SB.posLabel(S, s.ch, true) + ' · ' + s.title + '.';
  $('#capD').textContent = s.text;
  $('#tlPrev').disabled = view <= 0;
  const more = view >= st.now && st.now < S.steps.length - 1;   // at your progress, Next asks how far you've got
  $('#tlNext').disabled = view >= st.now && !more; $('#tlNext').label = more ? 'Move on in the story' : 'Next event';
  $('#tlNext').classList.toggle('ep', more);
}
/* Move on: the units that come next (chapters, episodes, books' chapters). Minutes and pages aren't units you can pick,
   so those titles only get the text field. Labels only, never titles, so nothing ahead is spoiled. */
function nextUnits(max = 8) {
  const ty = SB.typeOf(S), discrete = ty === 'game' || ty === 'series' || (SB.isSaga(S) && S.unit === 'Chapter');
  if (!discrete) return [];
  const cur = Math.max(S.steps[st.now].ch, st.atCh && SB.chapterEnd(S, st.atCh) === st.now ? st.atCh : 0), out = [];
  if (SB.isSaga(S) && S.parts.every(p => p.chapters)) {   // books with known chapter counts: every chapter, in order
    for (let b = Math.floor(cur / 1000), c = cur % 1000 + 1; b <= S.parts.length && out.length < max; c++) {
      if (c > S.parts[b - 1].chapters) { b++; c = 0; continue; }
      out.push(b * 1000 + c);
    }
    return out;
  }
  S.steps.forEach(x => { if (x.ch > cur && !out.includes(x.ch) && out.length < max) out.push(x.ch); });
  return out;
}
const MOVE = {
  game: { t: 'Moving on?', u: 'Chapter you have started', ph: 'A mission you finished, or someone you met' },
  series: { t: 'Watched more?', u: 'Last episode watched', ph: 'A scene you saw, or someone who showed up' },
  movie: { t: 'Watched more?', u: '', ph: 'A scene you saw, or someone who showed up' },
  book: { t: 'Read more?', u: 'Chapter you have finished', ph: 'Something that happened, or someone you met' }
};
async function openMoveOn() {
  const ty = SB.typeOf(S), M = MOVE[SB.isSaga(S) ? (S.unit === 'Chapter' ? 'book' : 'movie') : ty] || MOVE.game, units = nextUnits(400), sel = $('#nxPos');
  const uLbl = ty === 'game' && S.unit && !SB.isSaga(S) ? SB.unitsOf(S).label : M.u;
  $('#nxDlg').label = M.t; $('#nxTxt').placeholder = M.ph; $('#nxTxt').value = ''; $('#nxMsg').textContent = ''; $('#nxMsg').className = 'status';
  // partway through a chapter: carrying on inside it comes first (what happened last finds the spot, never past its end)
  const curCh = S.steps[st.now].ch, inCur = units.length && st.now < SB.chapterEnd(S, curCh);
  // one chapter at a time with arrows, never a list: a list would show the names of chapters still to come
  sel.hidden = !units.length; $('#nxPosLbl').textContent = uLbl;
  nxOpts = (inCur ? [{ v: 'in', t: 'Still in ' + SB.posLabel(S, curCh) }] : []).concat(units.map(ch => ({ v: String(ch), t: SB.posLabel(S, ch) })));
  nxAt(0);
  $('#nxHelp').textContent = units.length ? 'The board will show everything up to there. Add what happened last if you are partway through.'
    : 'Tell us what happened last or who you met, and we pin up everything up to that point.';
  $('#nxPsnBox').hidden = !psnTitle; try { $('#nxPsn').value = localStorage.getItem('stringboard:psn') || ''; } catch (e) {}
  $('#nxDlg').show();
  syncMoveBtn();
}
function syncMoveBtn() {
  const v = $('#nxPos').hidden ? '' : $('#nxPos').value, inCur = v === 'in';
  $('#nxGo').textContent = v && !inCur ? 'Move to ' + SB.posLabel(S, +v) : 'Update board';
  $('#nxTxt').label = inCur ? 'What happened last?' : 'What happened last? (optional)';
  $('#nxHelp').textContent = inCur ? 'Tell us the last thing that happened, or someone you just met, and the board catches up to there, never past the end of this chapter.'
    : $('#nxPos').hidden ? 'Tell us what happened last or who you met, and we pin up everything up to that point.' : 'The board will show everything up to there. Add what happened last if you are partway through.';
}
/* chapter box: pops up for 5 s when you move through the story; chevron opens the details, pin keeps it up */
let capT = null, capPinned = false, capOpen = false;
const capBox = $('#capBox');
// line the box up with the slider track: same left edge, same width
function setMPos() { const e = $('#mPos'); if (e) e.textContent = SB.posLabel(S, S.steps[view].ch, true); }
function placeCap() {   // at the slider's width, just under the header
  const t = $('#tl').getBoundingClientRect(), p = $('.tl').getBoundingClientRect(), h = $('.top').getBoundingClientRect();
  capBox.style.left = (t.left - p.left) + 'px'; capBox.style.width = t.width + 'px'; capBox.style.top = (h.bottom - p.top + 6) + 'px';
}
addEventListener('resize', placeCap);
function flashCap() {
  placeCap(); capBox.classList.add('on'); clearTimeout(capT);
  if (!capPinned) capT = setTimeout(() => { if (!capBox.matches(':hover')) capHide(); else flashCap(); }, 4000);
}
function capHide() { if (capPinned) return; capBox.classList.remove("on"); }
function setDetails() {   // the whole description always shows; only the pin decides whether the box stays
  capOpen = true; $('#capD').hidden = false; $('#capPin').hidden = false; capBox.classList.add('open');
}
function setPin(on) {
  capPinned = on; $('#capPin').name = on ? 'pin-fill' : 'pin-angle'; $('#capPin').label = on ? 'Let it hide again' : 'Keep this visible';
  capBox.classList.toggle('pinned', on); if (on) clearTimeout(capT); else flashCap();
}
setDetails();
// hovering the slider shows the box; it goes again shortly after the pointer leaves (unless it's over the box or pinned)
$('.tlrow').addEventListener('pointerenter', () => flashCap());
$('.tlrow').addEventListener('pointerleave', () => { if (capPinned) return; clearTimeout(capT); capT = setTimeout(() => { if (!capBox.matches(':hover') && !$('.tlrow').matches(':hover')) capHide(); }, 700); });
$('#capPin').addEventListener('click', () => setPin(!capPinned));
capBox.addEventListener('pointerleave', () => { if (capPinned) return; clearTimeout(capT); capT = setTimeout(() => { if (!capBox.matches(':hover') && !$('.tlrow').matches(':hover')) capHide(); }, 700); });
function stepTo(v) { v = Math.max(0, Math.min(st.now, v)); if (v === view) return; view = v; renderTimeline(); renderCards(); flashCap(); if (openCard) openCardPanel(openCard); }
$('#tlPrev').addEventListener('click', () => stepTo(view - 1));
$('#tlNext').addEventListener('click', () => { if (view < st.now) return stepTo(view + 1); openMoveOn(); });
let nxOpts = [], nxI = 0;
function nxAt(i) {
  nxI = Math.max(0, Math.min(nxOpts.length - 1, i)); const o = nxOpts[nxI];
  $('#nxPos').value = o ? o.v : ''; $('#nxPosTxt').textContent = o ? o.t : '';
  $('#nxPrev').disabled = nxI <= 0; $('#nxNext').disabled = nxI >= nxOpts.length - 1; syncMoveBtn();
}
$('#nxPrev').addEventListener('click', () => nxAt(nxI - 1));
$('#nxNext').addEventListener('click', () => nxAt(nxI + 1));
$('#nxCancel').addEventListener('click', () => $('#nxDlg').hide());
/* PlayStation trophies -> where you are: chapter trophies put you at that chapter's end, mission trophies at that mission */
function trophyPos(earned) {
  const norm = x => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const byTitle = new Map(S.steps.map((x, i) => [norm(x.title), i]));
  let best = -1;
  earned.forEach(({ detail }) => {
    const d = String(detail || ''); let p = -1, m;
    if ((m = d.match(/\bchapter\s+(\d+)\b/i)) && /complete|finish/i.test(d) && S.steps.some(x => x.ch === +m[1])) p = SB.chapterEnd(S, +m[1]);
    else if (/final mission|the story/i.test(d) && /complete|finish/i.test(d)) p = S.steps.length - 1;
    else if ((m = d.match(/^\s*(?:complete|finish)\s+(?:the\s+mission\s+)?["\u201c]?(.+?)["\u201d]?\.?\s*$/i))) {
      const k = norm(m[1]);   // a mission by its title, or else the first step that names it (the earliest, never later than it is)
      p = byTitle.has(k) ? byTitle.get(k) : S.steps.findIndex(x => (' ' + norm([x.title, x.text, [].concat(x.kw || []).join(' ')].join(' ')) + ' ').includes(' ' + k + ' '));
    }
    if (p > best) best = p;
  });
  return best;
}
$('#nxPsnGo').addEventListener('click', async () => {
  const b = $('#nxPsnGo'), msg = $('#nxMsg'), user = String($('#nxPsn').value || '').trim();
  if (b.loading) return;
  if (!/^[A-Za-z][A-Za-z0-9_-]{2,15}$/.test(user)) { msg.textContent = 'Type your PSN online ID (3 to 16 letters, numbers, - or _).'; msg.className = 'status no'; return; }
  try { localStorage.setItem('stringboard:psn', user); } catch (e) {}
  b.loading = true; msg.textContent = ''; msg.className = 'status';
  let res;
  try { const r = await fetch('api/psn.php?' + new URLSearchParams({ user, title: psnTitle })); res = await r.json(); }
  catch (e) { res = { error: 'offline', why: "Couldn't reach PlayStation just now. Try again in a moment." }; }
  b.loading = false;
  if (res.error) { msg.textContent = res.why || "Couldn't read your trophies."; msg.className = 'status no'; return; }
  const p = trophyPos(res.earned || []);
  if (p < 0) { msg.textContent = 'No story trophies on that profile yet, so there is nothing to catch up to.'; msg.className = 'status no'; return; }
  if (p <= st.now) { msg.textContent = 'Your trophies are no further than the board already is.'; msg.className = 'status'; return; }
  $('#nxDlg').hide(); advanceTo(p); toast('Caught up from your trophies: ' + SB.posLabel(S, S.steps[p].ch) + '.');
});
$('#nxGo').addEventListener('click', async () => {
  if ($('#nxGo').loading) return;
  const raw = $('#nxPos').hidden ? '' : $('#nxPos').value, inCur = raw === 'in', v = inCur ? 0 : +raw || 0, txt = String($('#nxTxt').value || '').trim(), msg = $('#nxMsg');
  if (!v && !txt) { msg.textContent = 'Tell us what happened last or who you met.'; msg.className = 'status no'; return; }
  const base = v ? SB.basePos(S, v) : st.now, lim = v ? SB.chapterEnd(S, v) : inCur ? SB.chapterEnd(S, S.steps[st.now].ch) : S.steps.length - 1;
  let m = -1;
  if (txt) {
    $('#nxGo').loading = true;
    try { m = (await SB.smartMatch(S, txt, st.now, lim, () => {})).i; } catch (e) { m = SB.match(S, txt, st.now, lim); }
    $('#nxGo').loading = false;
  }
  const next = Math.max(base, m);
  if (next <= st.now && v && !txt) {   // a chapter with nothing new in it: remember you got there, so Next carries on from it
    st.atCh = v; save(); $('#nxDlg').hide(); toast('Nothing new to pin up by ' + SB.posLabel(S, v) + '.'); return;
  }
  if (next <= st.now) { msg.textContent = "Couldn't recognize that yet. Try a mission or scene name, or someone you just met."; msg.className = 'status no'; return; }
  $('#nxDlg').hide(); advanceTo(next);
});
/* ---------- scaling: board keeps a fixed virtual space so cards stay put relative to the map ---------- */
/* zoom + pan (not part of the saved board) */
let zoom = 1; const pan = { x: 0, y: 0 }; const ZMIN = 0.3, ZMAX = 3;   // 30 %: a board with 60+ cards still fits on one screen
/* visible cards in board space: bounding box + centre point */
function cardsBox() {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, sx = 0, sy = 0, n = 0;
  (S ? S.chars : []).forEach(c => {
    const d = els[c.id]; if (!d || d.hidden) return;
    const p = st.pos[c.id] || { x: c.x, y: c.y }, w = d.offsetWidth, h = d.offsetHeight;
    x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x + w); y1 = Math.max(y1, p.y + h);
    sx += p.x + w / 2; sy += p.y + h / 2; n++;
  });
  return n ? { x0, y0, x1, y1, cx: sx / n, cy: sy / n } : null;
}
/* never let panning push the centre of all cards out of view */
function clampPan(r) {
  // move freely at any zoom: stop only when just a strip of the outermost cards is left on screen
  const b = cardsBox(); if (!b) return;
  const tx = (r.width - VW * scale) / 2, ty = (r.height - VH * scale) / 2, m = 60;
  const L = tx + pan.x + b.x0 * scale, R = tx + pan.x + b.x1 * scale, T = ty + pan.y + b.y0 * scale, B = ty + pan.y + b.y1 * scale;
  if (R < m) pan.x += m - R; if (L > r.width - m) pan.x -= L - (r.width - m);
  if (B < m) pan.y += m - B; if (T > r.height - m) pan.y -= T - (r.height - m);
}
function layout() {
  const r = board.getBoundingClientRect();
  scale = Math.min(r.width / VW, r.height / VH) * zoom;
  clampPan(r);
  stage.style.setProperty('--inv', 1 / scale);   // lets on-board controls keep a fixed on-screen size
  stage.style.transform = `translate(${(r.width - VW * scale) / 2 + pan.x}px,${(r.height - VH * scale) / 2 + pan.y}px) scale(${scale})`;
  $('#mapStage').style.transform = stage.style.transform; // the map sits under the lamp's shading, so it darkens like the board
  $('#zPct').textContent = Math.round(zoom * 100) + '%';
  board.classList.toggle('zoomed', zoom > 1);
  board.classList.toggle('far', scale * st.set.cardSize * st.set.fontSize < .68);   // text would be under ~9px: cards show just the name, bigger
}
function zoomTo(z, cx, cy) {
  const r = board.getBoundingClientRect();
  z = Math.min(ZMAX, Math.max(ZMIN, z));
  if (cx == null) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
  const v = toVirtual({ clientX: cx, clientY: cy });
  const base = Math.min(r.width / VW, r.height / VH), s2 = base * z;
  pan.x = (cx - r.left) - v.x * s2 - (r.width - VW * s2) / 2;
  pan.y = (cy - r.top) - v.y * s2 - (r.height - VH * s2) / 2;
  if (z === 1) { pan.x = 0; pan.y = 0; }
  zoom = z; layout(); if (openCard) placeCardPanel(openCard); hideNoteBar();
}
$('#zIn').addEventListener('click', () => zoomTo(zoom * 1.25));
$('#zOut').addEventListener('click', () => zoomTo(zoom / 1.25));
$('#zFit').addEventListener('click', () => {
  const b = cardsBox(); if (!b) return;
  const r = board.getBoundingClientRect(), base = Math.min(r.width / VW, r.height / VH), M = 16;
  // the header and the tray float over the board: fit the cards into the space between them
  // the pinned caption floats over the top of the board too
  const cap = $('#capBox'), capOn = cap && cap.offsetParent && +getComputedStyle(cap).opacity > .5;
  const it = Math.max(0, (capOn ? cap : $('.top')).getBoundingClientRect().bottom - r.top, $('.top').getBoundingClientRect().bottom - r.top), ib = Math.max(0, r.bottom - $('.tray').getBoundingClientRect().top), h = r.height - it - ib;
  const s = Math.min((r.width - 2 * M) / (b.x1 - b.x0), (h - 2 * M) / (b.y1 - b.y0));
  zoom = Math.min(ZMAX, Math.max(ZMIN, s / base)); const s2 = base * zoom;
  pan.x = r.width / 2 - ((b.x0 + b.x1) / 2) * s2 - (r.width - VW * s2) / 2;
  pan.y = it + h / 2 - ((b.y0 + b.y1) / 2) * s2 - (r.height - VH * s2) / 2;
  layout(); if (openCard) placeCardPanel(openCard); hideNoteBar();
});
$('#zPct').addEventListener('click', () => { pan.x = pan.y = 0; zoomTo(1); });
/* pinch / ctrl+wheel zoom: proportional to how far you scroll, so a trackpad glides and a mouse notch is a small step */
board.addEventListener('wheel', e => {
  // mouse wheel, two-finger touchpad scroll and pinch all zoom around the pointer (panels and lists still scroll as usual)
  if (e.target.closest && e.target.closest('.panel,.notebook,#nb,.tray,.top,sl-dialog,.capfloat')) return;
  e.preventDefault();
  const raw = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
  const dy = Math.max(-60, Math.min(60, raw));
  zoomTo(zoom * Math.exp(-dy * .0035), e.clientX, e.clientY);
}, { passive: false });
/* a group or family can be grabbed anywhere inside its outline, not only on a card */
function groupAt(e) {
  const v = toVirtual(e);
  return rigidSets().find(g => { if (g.ids.filter(shown).length < 2) return false; const r = groupRect(g.ids); return v.x >= r.x && v.x <= r.x + r.w && v.y >= r.y && v.y <= r.y + r.h; });
}
board.addEventListener('pointerdown', e => {
  if (mode || e.button > 0 || e.target.closest('.card,.note,.panel,#noteBar,.zoom,.grpbox,.capfloat')) return;
  const g = groupAt(e); if (!g) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const ids = g.ids.filter(shown), start = toVirtual(e), from = {}; let moved = false;
  ids.forEach(id => { const b = cardBox(id); from[id] = { x: b.x, y: b.y }; });
  const mv = ev => { const v = toVirtual(ev), dx = Math.round(v.x - start.x), dy = Math.round(v.y - start.y);
    if (!moved && Math.hypot(dx, dy) * scale < 4) return; moved = true; board.classList.add('grouping');
    ids.forEach(id => { const n = { x: from[id].x + dx, y: from[id].y + dy }; st.pos[id] = n; els[id].style.left = n.x + 'px'; els[id].style.top = n.y + 'px'; });
    renderStrings(); };
  const up = () => { board.removeEventListener('pointermove', mv); board.removeEventListener('pointerup', up); board.removeEventListener('pointercancel', up);
    board.classList.remove('grouping'); if (moved) { st.touched = 1; save(); clearTimeout(hist.t); commitHist(); } };
  board.setPointerCapture(e.pointerId); board.addEventListener('pointermove', mv); board.addEventListener('pointerup', up); board.addEventListener('pointercancel', up);
});
/* drag the empty board to pan */
board.addEventListener('pointerdown', e => {
  // the hand tool pans from anywhere, cards included; otherwise only the empty board pans
  if (mode || e.button > 0 || e.target.closest('.card,.note,.panel,#noteBar,.zoom,.grpbox')) return;
  const sx = e.clientX, sy = e.clientY, p0 = { ...pan }; let moved = false;
  const mv = ev => { if (pinched) return; const dx = ev.clientX - sx, dy = ev.clientY - sy; if (!moved && Math.hypot(dx, dy) < 4) return; moved = true; board.classList.add('panning'); pan.x = p0.x + dx; pan.y = p0.y + dy; layout(); };
  const up = () => { board.removeEventListener('pointermove', mv); board.removeEventListener('pointerup', up); board.removeEventListener('pointercancel', up); board.classList.remove('panning'); if (moved && openCard) placeCardPanel(openCard); };
  board.setPointerCapture(e.pointerId); board.addEventListener('pointermove', mv); board.addEventListener('pointerup', up); board.addEventListener('pointercancel', up);
});
const ro = new ResizeObserver(() => { layout(); if (openCard) placeCardPanel(openCard); });
function toVirtual(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale }; }

/* ---------- dragging (cards + notes) ---------- */
function dragify(el, get, set, onClick) {
  el.addEventListener('pointerdown', e => {
    if (mode || e.button > 0 || e.target.closest('.corner,.back ul')) return;
    if (e.target.closest('.txt') && document.activeElement === e.target.closest('.txt') && e.pointerType !== 'touch') return;
    if (!e.target.closest('.txt')) e.preventDefault();
    el._drag(e);
  });
  el._drag = (e, click = onClick) => {
    const start = toVirtual(e), p0 = { ...get() }, isNote = el.classList.contains('note'); let moved = false, overTrash = false;
    el.setPointerCapture(e.pointerId);
    const mv = ev => {
      if (pinched && ev.pointerType === 'touch') return;   // the board was pinched during this gesture
      const v = toVirtual(ev), dx = v.x - start.x, dy = v.y - start.y;
      if (!moved && Math.hypot(dx, dy) * scale < 5) return;
      if (!moved) { moved = true; el.classList.add('drag'); hideNoteBar(); if (el.classList.contains('card')) bringToFront(el.dataset.id); if (isNote) $('#trash').hidden = false; }
      if (isNote) { const t = $('#trash').getBoundingClientRect(); overTrash = ev.clientX >= t.left && ev.clientX <= t.right && ev.clientY >= t.top && ev.clientY <= t.bottom; $('#trash').classList.toggle('over', overTrash); el.classList.toggle('binning', overTrash); }
      const np = { x: Math.round(p0.x + dx), y: Math.round(p0.y + dy) };   // anywhere: the board pans and zooms to follow
      el.style.left = np.x + 'px'; el.style.top = np.y + 'px'; set(np);
      renderStrings();
    };
    const up = ev => {
      el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      el.classList.remove('drag');
      if (isNote) { $('#trash').hidden = true; $('#trash').classList.remove('over'); }
      if (isNote && moved && overTrash) { deleteNote(el.dataset.nid, p0); return; }   // dropped on the bin
      if (ev.type === 'pointercancel' && !moved) return;
      if (moved) { if (!isNote) st.touched = 1; save(); if (openCard && el.dataset.id === openCard) placeCardPanel(openCard); } else click && click(e);
    };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  };
}

/* ---------- card panel ---------- */
function openCardPanel(id) {
  const c = byId(id), cu = st.cards[id] || {};
  openCard = id; closePanel('info'); markEditing();
  $('#cpName').textContent = cu.n || c.n;
  const ul = $('#cpFacts'); ul.innerHTML = '';
  c.f.filter(([s]) => s <= view).forEach(([, t]) => { const li = document.createElement('li'); li.textContent = t; ul.append(li); });
  if (!ul.children.length) ul.innerHTML = '<li>Nothing yet.</li>';
  $('#cpBg').innerHTML = '';
  Object.entries({ default: null, ...CARD_BG }).forEach(([k, v]) => {
    const b = document.createElement('button'); b.type = 'button';
    b.style.setProperty('--c', v || (c.note ? '#ffdea3' : '#ffffff')); b.title = CARD_BG_NAME[k] || k;
    b.setAttribute('aria-label', 'Card colour ' + b.title); b.setAttribute('aria-pressed', (cu.bg || 'default') === k);
    b.onclick = () => { custom(id).bg = k === 'default' ? undefined : k; save(); renderCards(); openCardPanel(id); };
    $('#cpBg').append(b);
  });
  $('#cpLayer').value = cu.over ? 'over' : 'under';
  $('#cpMainWrap').hidden = !!c.note; $('#cpMain').checked = isMain(id);
  $('#cpFactsMode').value = factsMode(id);
  $('#cpImgWrap').hidden = !!c.note;
  const def = IMGS[id]; $('#cpCredit').hidden = !(def && def.credit && !cu.img); $('#cpCredit').textContent = def && def.credit ? 'Default image: ' + def.credit : '';
  const kind = cu.img ? (cu.av && cu.img.startsWith('data:image/svg') ? 'avatar' : cu.img.startsWith('data:') ? 'file' : 'url') : 'default';
  $$('#cpImg sl-button').forEach(b => b.variant = b.dataset.v === kind ? 'primary' : 'default');
  $('#cpUrlRow').hidden = kind !== 'url'; $('#cpUrl').value = kind === 'url' ? cu.img : '';
  $('#cpN').value = cu.n || c.n; $('#cpR').value = cu.r || roleAt(c, view);
  avUI(id); cpHeadPic(id); $('#cpOutWrap').hidden = !groupOf(id);
  if (cpSearchFor !== id) { cpSearchFor = id; $('#cpWq').value = c.n || ''; $('#cpWikiRes').hidden = true; $('#cpWikiRes').innerHTML = ''; $('#cpWikiMsg').hidden = true; $('#cpWebTip').hidden = true; }
  $('#cpWikiRow').hidden = !picWiki;
  $('#cardPanel').hidden = false; $('#cardPanel').scrollTop = 0; $$('#cardPanel sl-details').forEach(x => x.open = false);
  placeCardPanel(id);
}
/* ---------- portrait maker: a simple drawn bust, kept as the card's own picture ---------- */
let avDraft = null;
function avUI(id) { avDraft = AV.norm({ ...AV.random(id), ...((st.cards[id] || {}).av || {}) }); avPaint(); }
function avPaint() {
  if (!avDraft) return;
  $('#avPrev').src = AV.url(avDraft);
  const uses = new Set([...AV.USES[avDraft.kind], 'kind', 'shirt', 'bg']);
  $$('.avgrp').forEach(g => { g.hidden = !uses.has(g.dataset.k); });
  // picture choices: only the ones that draw something different here; the tiles show just that part and never change colour
  $$('.avpick').forEach(g => { if (g.hidden) return; const k = g.dataset.k, w = g.querySelector('.avtiles');
    const { list, current } = k === 'kind' ? { list: AV.PARTS.kind, current: avDraft.kind } : AV.choices(avDraft, k);
    if (list.length < 2) { g.hidden = true; return; }
    const key = avDraft.kind + ':' + list.join(',');
    if (w.dataset.key !== key) { w.dataset.key = key; w.innerHTML = '';
      list.forEach(v => { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.title = avName(k, v); b.setAttribute('aria-label', b.title);
        const im = document.createElement('img'); im.alt = ''; im.src = AV.partUrl(k, v, avDraft.kind); b.append(im);
        b.onclick = () => { avDraft[k] = v; avClose(); avPaint(); }; w.append(b); }); }
    w.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === current));
    g.querySelector('.avcur img').src = AV.partUrl(k, current, avDraft.kind); g.querySelector('.avcur b').textContent = avName(k, current); });
  $$('.avsw').forEach(w => w.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', avDraft[w.dataset.k] === b.dataset.v)));
}
const avName = (k, v) => k === 'face' && avDraft.kind !== 'person' && v === 'calm' ? 'Normal' : AV.NAMES[k][v];
function avClose(except) { $$('.avpick').forEach(g => { if (g === except) return; g.querySelector('.avtiles').hidden = true; g.querySelector('.avcur').setAttribute('aria-expanded', 'false'); g.classList.remove('open'); }); }
(() => {
  const NAMES = { skin: 'Skin', hairColor: 'Hair colour', shirt: 'Top', bg: 'Backdrop' };
  $$('.avsw').forEach(w => AV.COLORS[w.dataset.k].forEach((v, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.style.setProperty('--c', v);
    b.setAttribute('aria-label', NAMES[w.dataset.k] + ' ' + (i + 1)); b.title = b.getAttribute('aria-label');
    b.onclick = () => { avDraft[w.dataset.k] = v; avPaint(); }; w.append(b);
  }));
  $$('.avpick').forEach(g => {
    // the second column opens its tiles to the left so they stay inside the panel
    g.querySelector('.avcur').addEventListener('click', () => { const w = g.querySelector('.avtiles'), open = w.hidden; avClose(g);
      w.hidden = !open; g.classList.toggle('open', open); g.querySelector('.avcur').setAttribute('aria-expanded', open);
      if (open) g.classList.toggle('right', g.offsetLeft > g.parentElement.clientWidth / 3); });
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.avpick')) avClose(); });
  $('#avShuffle').addEventListener('click', () => {
    const r = AV.random(Math.random()); avDraft = AV.norm({ ...r, kind: avDraft.kind, bg: avDraft.bg }); avPaint(); });
  $('#avUse').addEventListener('click', () => {
    const id = openCard; if (!id || !avDraft) return;
    const cu = custom(id); cu.av = { ...avDraft }; cu.img = AV.url(avDraft); delete cu.imgAuto;
    save(); renderCards(); const y = $('#cardPanel').scrollTop; openCardPanel(id); $('#avBox').open = true; $('#cardPanel').scrollTop = y;
    toast('Portrait pinned to the card.');
  });
  // the picture at the top of the card panel: tap it to jump to the picture settings
  const goPic = () => { const w = $('#cpImgWrap'); $('#cardPanel').scrollTo({ top: w.offsetTop - 12, behavior: 'smooth' });
    w.classList.remove('flash'); void w.offsetWidth; w.classList.add('flash'); };
  $('#cpAv').addEventListener('click', goPic); $('#cpAvLink').addEventListener('click', goPic);
})();
function cpHeadPic(id) {
  const c = byId(id), cu = st.cards[id] || {}, src = cu.img || (IMGS[id] && IMGS[id].url), box = $('#cpAvImg');
  $('#cpAv').hidden = $('#cpAvLink').hidden = !!c.note;
  box.innerHTML = '';
  const blank = () => { box.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/></svg>'; };
  if (!src) return blank();
  const im = new Image(); im.alt = ''; im.referrerPolicy = 'no-referrer'; im.onerror = blank; im.src = src; box.append(im);
}
/* Put the card panel on whichever side of the board has room, so it never covers the card itself. */
/* card settings always dock on the right, like every other panel; if the card would end up under it,
   the view glides left just enough to keep the card in sight */
let panAnim = 0;
function placeCardPanel(id) {
  const p = $('#cardPanel'), d = els[id];
  if (!d || d.hidden) { closePanel('cardPanel'); return; }
  Object.assign(p.style, { left: '', right: '', top: '', bottom: '', width: '', height: '' });
  requestAnimationFrame(() => {
    const pr = p.getBoundingClientRect(), cr = d.getBoundingClientRect(), br = board.getBoundingClientRect(), gap = 24;
    if (compact()) {   // bottom sheet: the card goes above it, under the header
      const top = $('.top').getBoundingClientRect().bottom + 12, room = pr.top - gap - top;
      const want = cr.height <= room ? top + (room - cr.height) / 2 : top, dy = want - cr.top; if (Math.abs(dy) < 4) return;
      const y0 = pan.y, t0 = performance.now(), run = ++panAnim;
      const stepY = now => { if (run !== panAnim) return; const k = Math.min(1, (now - t0) / 320), e = 1 - (1 - k) ** 3; pan.y = y0 + dy * e; layout(); if (k < 1) requestAnimationFrame(stepY); };
      requestAnimationFrame(stepY); return;
    }
    const over = cr.right - (pr.left - gap); if (over <= 0) return;
    const shift = Math.min(over, cr.left - br.left - gap); if (shift <= 0) return;   // never push the card off the left edge
    const x0 = pan.x, t0 = performance.now(), D = 320, run = ++panAnim;
    const step = now => { if (run !== panAnim) return; const k = Math.min(1, (now - t0) / D), e = 1 - (1 - k) ** 3;
      pan.x = x0 - shift * e; layout(); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
$$('#cpImg sl-button').forEach(b => b.addEventListener('click', () => {
  const id = openCard, v = b.dataset.v; if (!id) return;
  $('#cpUrlRow').hidden = v !== 'url';
  if (v === 'default') { delete custom(id).img; delete custom(id).imgAuto; delete custom(id).av; save(); renderCards(); openCardPanel(id); }
  if (v === 'file') $('#cpFile').click();
  if (v === 'url') { $$('#cpImg sl-button').forEach(x => x.variant = x === b ? 'primary' : 'default'); setTimeout(() => $('#cpUrl').focus(), 50); }
}));
/* Image helpers: file -> small jpeg data URL, or an http(s) link. Images stay in this browser only. */
function setCardImageFromFile(id, f) {
  if (!f || !f.type.startsWith('image/')) { toast('That is not an image file.'); return; }
  const im = new Image();
  im.onload = () => {
    const k = Math.min(1, 360 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
    cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    delete custom(id).imgAuto; delete custom(id).av; custom(id).img = cv.toDataURL('image/jpeg', .82); URL.revokeObjectURL(im.src); save(); renderCards();
    if (openCard === id) openCardPanel(id);
  };
  im.onerror = () => toast('Could not read that image.');
  im.src = URL.createObjectURL(f);
}
function setCardImageFromUrl(id, u) {
  u = (u || '').trim().split(/\s+/)[0];
  if (!/^https?:\/\//i.test(u)) return false;
  delete custom(id).imgAuto; delete custom(id).av; custom(id).img = u; save(); renderCards(); if (openCard === id) openCardPanel(id); return true;
}
$('#cpFile').addEventListener('change', e => { if (openCard) setCardImageFromFile(openCard, e.target.files[0]); e.target.value = ''; });
$('#cpUrl').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#cpUrlGo').click(); } });
$('#cpUrlGo').addEventListener('click', () => { if (!setCardImageFromUrl(openCard, $('#cpUrl').value)) toast('Paste a link that starts with https://'); });
/* picking a picture yourself: a few wiki pages to choose from, or a web image search in a new tab */
let cpSearchFor = null, cpSearchRun = 0;
async function wikiChoices(q, max = 6) {
  const s = await wikiApi({ action: 'query', list: 'search', srsearch: q, srlimit: 10, srnamespace: 0 });
  const out = [], seen = new Set();
  for (const h of (s.query && s.query.search) || []) {
    if (out.length >= max) break;
    try { const src = await picOf(wikiApi, h.title); const key = src && src.split('/revision/')[0];
      if (src && !seen.has(key)) { seen.add(key); out.push({ src, title: h.title }); } } catch (e) {}
  }
  return out;
}
$('#cpWikiGo').addEventListener('click', async () => {
  const id = openCard, q = String($('#cpWq').value || '').trim(), box = $('#cpWikiRes'), msg = $('#cpWikiMsg'), b = $('#cpWikiGo');
  if (!id || !q || !picWiki || b.loading) return;
  const run = ++cpSearchRun; b.loading = true; msg.hidden = true; box.hidden = true; box.innerHTML = '';
  let list = [];
  try { list = await wikiChoices(q); } catch (e) { msg.textContent = "The wiki didn't answer. Try again in a moment."; msg.hidden = false; }
  b.loading = false; if (run !== cpSearchRun || openCard !== id) return;
  if (!list.length) { if (msg.hidden) { msg.textContent = 'No pictures found for that. Try another spelling or a shorter name.'; msg.hidden = false; } return; }
  list.forEach(({ src, title }) => {
    const t = document.createElement('button'); t.type = 'button'; t.className = 'pictile'; t.title = title;
    t.innerHTML = '<img alt="" referrerpolicy="no-referrer" loading="lazy"><span></span>'; t.querySelector('img').src = src; t.querySelector('span').textContent = title;
    t.querySelector('img').onerror = () => t.remove();
    t.onclick = () => { const cu = custom(id); delete cu.av; delete cu.imgAuto; cu.img = src;   // chosen by you: kept, never replaced by the automatic search
      save(); renderCards(); openCardPanel(id); toast('Picture set.'); };
    box.append(t);
  });
  box.hidden = false;
});
$('#cpWq').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#cpWikiGo').click(); } });
$('#cpWeb').addEventListener('click', () => {
  const c = openCard && byId(openCard); if (!c) return;
  window.open('https://www.google.com/search?' + new URLSearchParams({ tbm: 'isch', q: c.n + ' ' + (S.title || '') }), '_blank', 'noopener');
  $('#cpUrlRow').hidden = false; $$('#cpImg sl-button').forEach(x => x.variant = x.dataset.v === 'url' ? 'primary' : 'default'); $('#cpWebTip').hidden = false;
});

/* Drop an image file or image link onto a card */
let hoverCard = null;
cardsEl.addEventListener('pointerover', e => { const c = e.target.closest('.card'); hoverCard = c && !c.classList.contains('note-card') ? c.dataset.id : null; });
cardsEl.addEventListener('pointerleave', () => { hoverCard = null; });
cardsEl.addEventListener('dragover', e => {
  const c = e.target.closest('.card'); if (!c || c.classList.contains('note-card')) return;
  e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
  $$('.card.dropping').forEach(x => x !== c && x.classList.remove('dropping')); c.classList.add('dropping');
});
cardsEl.addEventListener('dragleave', e => { const c = e.target.closest('.card'); if (c && !c.contains(e.relatedTarget)) c.classList.remove('dropping'); });
cardsEl.addEventListener('drop', e => {
  const c = e.target.closest('.card'); if (!c || c.classList.contains('note-card')) return;
  e.preventDefault(); c.classList.remove('dropping');
  const id = c.dataset.id, f = [...e.dataTransfer.files].find(x => x.type.startsWith('image/'));
  if (f) { setCardImageFromFile(id, f); return; }
  const u = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
  const html = e.dataTransfer.getData('text/html'), m = html && html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (!setCardImageFromUrl(id, m ? m[1] : u)) toast('Drop an image file or an image link.');
});

/* Paste an image or a link while a card is open, hovered or focused */
document.addEventListener('paste', e => {
  const t = e.target;
  if (t.closest && t.closest('input,textarea,[contenteditable=true]')) return;
  const focusCard = document.activeElement && document.activeElement.closest && document.activeElement.closest('.card');
  const id = openCard || hoverCard || (focusCard && focusCard.dataset.id);
  if (!id || byId(id).note) return;
  const items = [...(e.clipboardData && e.clipboardData.items || [])];
  const img = items.find(i => i.kind === 'file' && i.type.startsWith('image/'));
  if (img) { e.preventDefault(); setCardImageFromFile(id, img.getAsFile()); toast('Image added to ' + (custom(id).n || byId(id).n) + '.'); return; }
  const txt = e.clipboardData.getData('text/plain');
  if (setCardImageFromUrl(id, txt)) { e.preventDefault(); toast('Image added to ' + (custom(id).n || byId(id).n) + '.'); }
});
$('#cpN').addEventListener('sl-input', e => { const c = byId(openCard); custom(openCard).n = e.target.value && e.target.value !== c.n ? e.target.value : undefined; $('#cpName').textContent = e.target.value || c.n; save(); renderCards(); });
$('#cpR').addEventListener('sl-input', e => { const c = byId(openCard); custom(openCard).r = e.target.value && e.target.value !== roleAt(c, view) ? e.target.value : undefined; save(); renderCards(); });
$('#cpFactsMode').addEventListener('sl-change', e => { if (!openCard) return; custom(openCard).facts = e.target.value === st.set.facts ? undefined : e.target.value; save(); renderCards(); });
$('#cpLayer').addEventListener('sl-change', e => { if (!openCard) return; custom(openCard).over = e.target.value === 'over' || undefined; bringToFront(openCard); save(); renderCards(); });
$('#cpReset').addEventListener('click', () => { delete st.cards[openCard]; delete st.pos[openCard]; save(); renderCards(); openCardPanel(openCard); });

function applyPendingUrl() {
  if (!openCard || $('#cpUrlRow').hidden) return;
  const v = String($('#cpUrl').value || '').trim(), cur = (st.cards[openCard] || {}).img;
  if (v && v !== cur && !setCardImageFromUrl(openCard, v)) toast('Paste a link that starts with https://');
}
function closePanel(id) { if (id === 'cardPanel') applyPendingUrl(); $('#' + id).hidden = true; if (id === 'info') $('#infoBtn').setAttribute('aria-expanded', 'false'); if (id === 'cardPanel') { openCard = null; markEditing(); } }
/* the card whose settings are open is outlined */
function markEditing() { $$('#cards .card.editing').forEach(c => c.classList.remove('editing')); if (openCard && els[openCard]) els[openCard].classList.add('editing'); }
$$('[data-close]').forEach(b => b.addEventListener('click', () => closePanel(b.dataset.close)));
document.addEventListener('pointerdown', e => {
  const t = e.target;
  if (!$('#info').hidden && !t.closest('#info,#infoBtn')) closePanel('info');
  if (!$('#cardPanel').hidden && !t.closest('#cardPanel,.card,#toast')) closePanel('cardPanel');
}, true);

/* ---------- settings panel ---------- */
/* board backgrounds: six calm colours (and the map on GTA VI) */
const BGS = { gloss: ['#fefefe', 'White'], stone: ['#e5e2e0', 'Light grey'], cork: ['#e7dccd', 'Beige'], sage: ['#adaf9c', 'Sage'], navy: ['#313d4e', 'Navy'], leather: ['#212228', 'Black'], map: ['#01abc9', 'Map'] };
function bgSwatches() {
  const el = $('#swBg'), hasMap = GAME === 'gta6' || !!(S && S.map); el.innerHTML = '';
  Object.entries(BGS).forEach(([k, [c, n]]) => { if (k === 'map' && !hasMap) return;
    const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', c); b.title = n; b.setAttribute('aria-label', 'Background ' + n);
    b.setAttribute('aria-pressed', st.set.bg === k); b.onclick = () => { st.set.bg = k; save(); applySettings(); bgSwatches(); }; el.append(b); });
}
function swatches(el, key, labelPrefix, withLine) {
  el.innerHTML = '';
  Object.entries(withLine ? { ...COL, line: LINE } : COL).forEach(([k, v]) => {
    const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', v); if (k === 'line') b.className = 'sw-line';
    b.title = COL_NAME[k] || k; b.setAttribute('aria-label', labelPrefix + ' ' + (COL_NAME[k] || k)); b.setAttribute('aria-pressed', st.set[key] === k);
    b.onclick = () => { st.set[key] = k; save(); applySettings(); swatches(el, key, labelPrefix); };
    el.append(b);
  });
}
function syncSettings() {
  const s = st.set;
  $('#sCard').value = s.cardSize; $('#sImg').value = s.imgSize; $('#sFont').value = s.fontSize; $('#sTilt').value = s.tilt; $('#sTen').value = s.tension;
  $('#sCardRound').checked = s.cardRounded;
  $('#sRound').checked = s.rounded; $('#sRound').disabled = s.shape === 'circle';
  ['shape', 'style', 'font', 'frame', 'strW', 'facts', 'grpShow'].forEach(k => { $('#g-' + k).value = s[k]; });
  $('#sSee').checked = s.strSee; $('#sFocus').checked = !!s.strFocus; $('#sCouples').checked = s.couples; $('#sKids').checked = s.kids;
  const cb = $('#swCardBg'); cb.innerHTML = '';
  Object.entries({ default: null, ...CARD_BG }).forEach(([k, v]) => {
    const b = document.createElement('button'); b.type = 'button';
    b.style.setProperty('--c', v || '#ffffff'); b.title = CARD_BG_NAME[k] || k;
    b.setAttribute('aria-label', 'All cards colour ' + b.title); b.setAttribute('aria-pressed', (s.cardBg || 'default') === k);
    b.onclick = () => {
      st.set.cardBg = k === 'default' ? null : k;
      Object.values(st.cards).forEach(cu => { delete cu.bg; });
      save(); applySettings(); syncSettings(); if (openCard) openCardPanel(openCard);
    };
    cb.append(b);
  });
  bgSwatches(); swatches($('#swStr'), 'strColor', 'String', true); swatches($('#swPin'), 'pinColor', 'Pin'); swatches($('#swPen'), 'penColor', 'Marker');
}
[['#sCard', 'cardSize'], ['#sImg', 'imgSize'], ['#sFont', 'fontSize'], ['#sTilt', 'tilt'], ['#sTen', 'tension']].forEach(([sel, k]) =>
  $(sel).addEventListener('sl-input', e => { st.set[k] = +e.target.value; save(); applySettings(); }));
$('#sRound').addEventListener('sl-change', e => { st.set.rounded = e.target.checked; save(); applySettings(); });

/* ---------- pictures from the title's fan wiki (Fandom), on request, for this device only ----------
   We host no pictures: each card gets the address of the wiki's own infobox picture, the same as pasting
   it into "From link". One character at a time with a pause, so the wiki isn't flooded. */
let picWiki = null, picBusy = false, psnTitle = null;
const picWords = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !['the', 'and', 'von', 'van', 'del', 'mrs', 'lady', 'lord', 'sir', 'jr'].includes(w));
// every wiki request gives up after 8 seconds, so one stuck answer can't stall the whole search
const wikiApi = q => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 8000);
    return fetch('https://' + picWiki + '/api.php?' + new URLSearchParams({ format: 'json', origin: '*', ...q }), { signal: ac.signal })
      .then(r => { if (!r.ok) throw new Error('http'); return r.json(); }).finally(() => clearTimeout(t)); };
async function picFor(name, role) {
  const api = wikiApi;
  const s = await api({ action: 'query', list: 'search', srsearch: name, srlimit: 8, srnamespace: 0, srprop: 'snippet' });
  const hits = (s.query && s.query.search) || [], nw = picWords(name), need = Math.min(2, nw.length);
  if (!nw.length) { const h = hits.find(h => h.title.toLowerCase() === name.toLowerCase()); return h ? picOf(api, h.title) : null; }   // one-letter names like "K": exact title only
  // what the card says about them ("Doc's dog") helps tell same-named pages apart: Einstein the dog, not Albert Einstein
  const rw = picWords(role || '').filter(w => !nw.includes(w));
  let best = null, bs = -Infinity;
  for (const h of hits) {
    const paren = (h.title.match(/\(([^)]*)\)/) || [, ''])[1], tw = picWords(h.title.replace(/\(.*?\)/g, ''));
    const snip = picWords(String(h.snippet || '').replace(/<[^>]*>/g, ' ')), pw = picWords(paren);
    if (/may refer to|disambiguation/i.test(h.snippet || '') || /disambiguation/i.test(paren)) continue;
    const m = nw.filter(w => tw.includes(w)).length, extra = tw.filter(w => !nw.includes(w)).length;
    if (m < need) continue;
    const roleHit = rw.filter(w => pw.includes(w)).length * 2 + Math.min(2, rw.filter(w => snip.includes(w)).length);
    // a longer name that only shares one word (Albert Einstein for "Einstein") is someone else unless the page backs the card up
    if (extra && m < 2 && !roleHit) continue;
    const sc = m * 2 + (extra ? 0 : 3) - extra * 1.5 + roleHit - (pw.length && !roleHit ? 1 : 0);
    if (sc > bs) { bs = sc; best = h; }
  }
  if (!best) return null;
  return picOf(api, best.title);
}
const PIC_BAD = /invisible|unknown|placeholder|no[_-]?image|noimage|site-logo|flag_of|icon|\.svg/i;   // wiki stand-ins, not portraits
async function picOf(api, title) {
  await new Promise(r => setTimeout(r, 120));
  const p = await api({ action: 'parse', page: title, prop: 'text', redirects: 1 });
  if (!p || !p.parse || !p.parse.text) return null;   // page gone or renamed: no picture, not an error
  const doc = new DOMParser().parseFromString(p.parse.text['*'], 'text/html');
  // first real picture in the infobox: some wikis put an invisible or "unknown" stand-in first and the portrait in a tab after it
  const src = [...doc.querySelectorAll('aside.portable-infobox img, .pi-image img, .infobox img')]
    .map(im => im.getAttribute('data-src') || im.getAttribute('src') || '')
    .find(u => u && !u.startsWith('data:') && /^https:\/\/static\.wikia\.nocookie\.net\//.test(u) && !PIC_BAD.test(u.split('/revision/')[0]));
  if (!src) return null;
  return src.replace(/\/scale-to-width-down\/\d+/, '/scale-to-width-down/400');
}
function picUI() {
  const auto = S.chars.some(c => (st.cards[c.id] || {}).imgAuto);
  $('#picBox').hidden = !picWiki; $('#picClear').hidden = !auto;
  if (picWiki && !picBusy) $('#picFind').textContent = auto ? 'Find missing pictures' : 'Find pictures';
}
async function findPictures(auto) {
  if (picBusy || !picWiki) return; picBusy = true; if (!auto) st.picsTried = true;
  const btn = $('#picFind'); btn.loading = true;
  // cards already on the board first, then the ones still to come
  const todo = S.chars.filter(c => !c.note && !c.grp && !(st.cards[c.id] || {}).img).sort((a, b) => (a.a <= st.now ? 0 : 1) - (b.a <= st.now ? 0 : 1));
  let found = 0, failed = false, miss = 0;
  for (const [i, c] of todo.entries()) {
    btn.textContent = `Finding ${i + 1} / ${todo.length}`;
    try {
      const src = await picFor(c.n, roleAt(c, st.now)); miss = 0;
      if (src && !(st.cards[c.id] || {}).img) { custom(c.id).img = src; custom(c.id).imgAuto = true; found++; renderCards(); }
    } catch (e) { if (++miss >= 3) { failed = true; break; } }   // a single slow or failed answer is skipped; three in a row means the wiki is down
    await new Promise(r => setTimeout(r, 150));
  }
  save(); picBusy = false; btn.loading = false; picUI();
  const msg = failed ? `The wiki stopped answering after ${found} picture${found === 1 ? '' : 's'}. It may be limiting searches for a while: try again in a few minutes.`
    : !todo.length ? 'Every card already has a picture.'
    : found ? `Found ${found} picture${found === 1 ? '' : 's'}${todo.length > found ? `, ${todo.length - found} not on the wiki` : ''}.` : `No new pictures: the ${todo.length} card${todo.length === 1 ? '' : 's'} still without one ${todo.length === 1 ? "isn't" : "aren't"} on the wiki.`;
  const ps = $('#picStat'); ps.textContent = msg; ps.hidden = false;   // stays under the button, so the result is never missed
  if (auto && !found && !failed) return;   // quiet when there was nothing to add
  toast(msg);
}
$('#picFind').addEventListener('click', () => findPictures(false));
$('#picClear').addEventListener('click', () => {
  S.chars.forEach(c => { const cu = st.cards[c.id]; if (cu && cu.imgAuto) { delete cu.img; delete cu.imgAuto; } });
  save(); renderCards(); picUI(); toast('Wiki pictures removed.');
});
$('#sCardRound').addEventListener('sl-change', e => { st.set.cardRounded = e.target.checked; save(); applySettings(); });
['shape', 'style', 'font', 'frame', 'strW', 'grpShow'].forEach(k => $('#g-' + k).addEventListener('sl-change', e => { st.set[k] = e.target.value; save(); applySettings(); syncSettings(); }));
$('#g-facts').addEventListener('sl-change', e => {             // board-wide choice replaces every card's own choice
  if (e.target.value === st.set.facts) return;
  st.set.facts = e.target.value; Object.values(st.cards).forEach(cu => { delete cu.facts; });
  save(); applySettings(); if (openCard) openCardPanel(openCard);
  if (e.target.value !== 'back') toast('Cards grew taller and may overlap. Tidy them up?', 'Tidy up', arrangeAll);
});
$('#sSee').addEventListener('sl-change', e => { st.set.strSee = e.target.checked; save(); renderStrings(); });
$('#sFocus').addEventListener('sl-change', e => { st.set.strFocus = e.target.checked; save(); renderStrings(); });
$('#sCouples').addEventListener('sl-change', e => { st.set.couples = e.target.checked; save(); renderStrings(); if (e.target.checked) toast('Couples will sit together. Arrange the board now?', 'Auto-arrange', arrangeAll); });
$('#sKids').addEventListener('sl-change', e => { st.set.kids = e.target.checked; save(); renderStrings(); if (e.target.checked) toast('Children will sit with a parent. Arrange the board now?', 'Auto-arrange', arrangeAll); });
$('#infoBtn').addEventListener('click', () => {
  const p = $('#info'), open = p.hidden; closePanel('cardPanel'); p.hidden = !open; if (open) p.scrollTop = 0; $('#infoBtn').setAttribute('aria-expanded', open);
});
$('#lampBtn').addEventListener('sl-change', e => { st.set.lamp = e.target.checked; save(); applySettings(); });
$('#resetStyles').addEventListener('click', () => {
  const oldSet = st.set, oldBg = {};
  Object.entries(st.cards).forEach(([id, cu]) => { if (cu.bg) { oldBg[id] = cu.bg; delete cu.bg; } });
  st.set = Object.assign({}, DEF, { penColor: oldSet.penColor });
  save(); syncSettings(); applySettings();
  toast('Cards and board are back to default styles.', 'Undo', () => {
    st.set = oldSet; Object.entries(oldBg).forEach(([id, bg]) => custom(id).bg = bg); save(); syncSettings(); applySettings();
  });
});
$('#arrangeAll').addEventListener('click', arrangeAll);
$('#arrangeTray').addEventListener('click', arrangeAll);
/* ---------- phones: menu drawer, icon-only update, short position label, pinch zoom ---------- */
function compact() { return matchMedia('(max-width: 640px)').matches; }
document.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  const card = e.target.closest && e.target.closest('#cards .card');
  $$('#cards .card.hot').forEach(d => { if (d !== card) { d.classList.remove('hot'); if (litId === d.dataset.id) lightStrings(null); } });   // touch has no 'pointer left'
  if (!compact() || e.target.closest('.gtools')) return;
  const g = board.contains(e.target) ? groupAt(e) : null, k = g ? g.key : null;
  if (k !== tapKey) { tapKey = k; $$('.grpbox.menu').forEach(b => b.classList.remove('menu')); drawGroups(); }
}, true);
$('#menuBtn').addEventListener('click', () => $('#menuDrawer').show());
$('#updIcon').addEventListener('click', () => $('#updBtn').click());
$$('.mnav button').forEach(b => b.addEventListener('click', () => {
  $('#menuDrawer').hide(); const a = b.dataset.act;
  if (a === 'settings') $('#infoBtn').click(); else if (a === 'arrange') arrangeAll(); else if (a === 'fit') $('#zFit').click();
  else if (a === 'notebook') nbOpen(true); else if (a === 'about') $('#about').show();
}));
const touches = new Map(); let pinch = null, pinched = false;   // pinched: this gesture has pinched, so the leftover finger does nothing
board.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  if (e.isPrimary) { touches.clear(); pinch = null; pinched = false; }   // first finger = a fresh gesture (drops any lost touches)
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: zoom }; pinched = true; board.classList.add('pinching'); }
}, true);
board.addEventListener('pointermove', e => {
  if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!pinch || touches.size < 2) return; e.stopImmediatePropagation();
  const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
  zoomTo(pinch.z * d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
}, true);
const endTouch = e => { touches.delete(e.pointerId); if (touches.size < 2 && pinch) { pinch = null; board.classList.remove('pinching'); } };
board.addEventListener('pointerup', endTouch, true); board.addEventListener('pointercancel', endTouch, true);
$('#resetAll').addEventListener('click', () => {
  Object.assign(st, { pos: {}, cards: {}, ink: [], cardInk: {}, notes: [], order: [], notebook: '', nb: null, set: Object.assign({}, DEF) });
  flipped.clear(); expanded.clear(); closePanel('info');
  syncSettings(); applySettings(); nbSync();
  requestAnimationFrame(() => { Object.assign(st.pos, arrange(visIds(st.now), { spread: 900 })); renderCards(); save(); clearTimeout(hist.t); commitHist();
    toast('Everything is back to a fresh board. Your progress stayed.', 'Undo', undo); });
});
$('#cpArrange').addEventListener('click', () => { if (openCard) arrangeAround(openCard); });
$('#cpMain').addEventListener('sl-change', () => { const id = openCard; if (!id) return; const on = $('#cpMain').checked, c = byId(id);
  if (on === !!c.main) delete custom(id).main; else custom(id).main = on;   // back to the story's own choice when it matches
  save(); renderCards(); clearTimeout(hist.t); commitHist(); });
$('#cpOut').addEventListener('click', () => { if (openCard) leaveGroup(openCard); });
$('#clearInk').addEventListener('click', () => { const old = st.ink, oldC = st.cardInk; st.ink = []; st.cardInk = {}; save(); renderInk(); renderCards(); toast('Drawings cleared.', 'Undo', () => { st.ink = old; st.cardInk = oldC; save(); renderInk(); renderCards(); }); });

/* ---------- save to file / open saved file ---------- */
$('#exportBtn').addEventListener('click', () => {
  const data = { app: 'stringboard', version: 1, game: GAME, saved: new Date().toISOString(), state: st };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `stringboard-${GAME}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Board saved to a file. Open it on any browser with "Open saved file".');
});
let pendingImport = null;
function applyImport(state) {
  const prev = st;
  st = state; st.set = Object.assign({}, DEF, st.set || {}); st.pos = st.pos || {}; st.cards = st.cards || {};
  st.ink = st.ink || []; st.cardInk = st.cardInk || {}; st.notes = st.notes || []; st.order = st.order || [];
  st.now = Math.max(0, Math.min(+st.now || 0, S.steps.length - 1)); view = st.now;
  save(); closePanel('info'); syncSettings(); applySettings(); renderTimeline();
  toast('Saved board opened.', 'Undo', () => { st = prev; view = st.now; save(); syncSettings(); applySettings(); renderTimeline(); });
}
$('#importBtn').addEventListener('click', () => $('#importFile').click());
$('#importFile').addEventListener('change', e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  f.text().then(txt => {
    let d; try { d = JSON.parse(txt); } catch (err) { toast("That file isn't a Stringboard save."); return; }
    if (!d || d.app !== 'stringboard' || !d.state || typeof d.state.now !== 'number') { toast("That file isn't a Stringboard save."); return; }
    if (d.game !== GAME) { toast('That save is for another title.'); return; }
    if (d.state.now > st.now) { pendingImport = d.state; $('#impWarn').show(); return; }
    applyImport(d.state);
  });
});
$('#impNo').addEventListener('click', () => { pendingImport = null; $('#impWarn').hide(); });
$('#impYes').addEventListener('click', () => { $('#impWarn').hide(); if (pendingImport) applyImport(pendingImport); pendingImport = null; });


/* ---------- auto-arrange: a small force layout. Linked cards pull together (short strings), cards never overlap.
   Only cards visible at your progress take part, so the layout never hints at what's still to come. ---------- */
const visIds = v => S.chars.filter(c => c.a <= v).map(c => c.id);
const visLinks = v => S.links.filter(([a, b, s]) => s <= v && byId(a).a <= v && byId(b).a <= v);
function cardSize(id) {
  const c = byId(id), d = els[id], w = (isMain(id) ? 160 : 130) * st.set.cardSize;
  return d && !d.hidden && d.offsetWidth ? { w: d.offsetWidth, h: d.offsetHeight } : { w, h: w * 1.35 };
}
function neighbours(id, v) { const n = new Set(); visLinks(v).forEach(([a, b]) => { if (a === id) n.add(b); if (b === id) n.add(a); }); return [...n]; }
// movable: ids allowed to move. anchor: pull back toward the starting spot (0 = free, higher = gentler changes).
// maxMove: hard cap on how far a card may travel. init: optional starting positions for cards without one.
/* bonds keep cards physically together: couples, and (optionally) children with a parent. kind: 'couple' | 'child' */
const kidsAt = v => st.set.kids ? (S.kids || []).filter(([p, c, s]) => s <= v && byId(p).a <= v && byId(c).a <= v) : [];
const bondsAt = v => [...couplesAt(v).map(([a, b]) => ({ a, b, kind: 'couple' })),
  ...kidsAt(v).filter(([p, c], i, arr) => arr.findIndex(x => x[1] === c) === i).map(([p, c]) => ({ a: p, b: c, kind: 'child' }))];

/* Auto-arrange. Cards bonded together (couples, children) move as one family unit, laid out like photos pinned
   together: each next card overlaps the previous one a little and sits a bit lower. The most connected unit goes in
   the middle and the others settle around it by how they're tied, so strings stay short; overlaps are pushed apart
   along the line between the cards (not along a grid), which keeps the layout loose and organic. */
/* Clarity-first layout for a whole board (used by Auto-arrange and the first open).
   1. Importance = main character + number of strings (+ size of a family unit).
   2. The top ~1 in 7 connected units become hubs. Every other connected unit joins the hub it is closest to by strings.
   3. Clusters are placed like islands with clear water between them, the busiest in the middle, each next to the
      islands it shares the most strings with, keeping the whole board roughly screen-shaped.
   4. In a cluster the hub sits in the middle with a ring of space; members fill rings around it, the most important
      first, each turned towards the other clusters it connects to so strings run outwards instead of crossing.
   5. Cards without strings line up in tidy columns to the right.
   Deterministic: it ignores where cards were before, so Auto-arrange gives the same board as the first open. */
function clusterLayout(U, links, uOf, deg) {
  const n = U.length; if (!n) return;
  const conn = U.map(() => ({}));
  links.forEach(([a, b]) => { const i = uOf[a], k = uOf[b]; if (i == null || k == null || i === k) return; conn[i][k] = (conn[i][k] || 0) + 1; conn[k][i] = (conn[k][i] || 0) + 1; });
  U.forEach((u, i) => { u.imp = u.members.reduce((t, id) => t + (isMain(id) ? 8 : 0) + (deg[id] || 0), 0) + (u.members.length - 1) * 2; u.cl = null; });
  const byImp = (x, y) => U[y].imp - U[x].imp || (byId(U[x].head).a - byId(U[y].head).a) || (U[x].head < U[y].head ? -1 : 1);
  const linked = U.map((u, i) => i).filter(i => Object.keys(conn[i]).length).sort(byImp);
  const loose = U.map((u, i) => i).filter(i => !Object.keys(conn[i]).length).sort((x, y) => byId(U[x].head).a - byId(U[y].head).a || (U[x].head < U[y].head ? -1 : 1));
  // hubs: the most important units, but a unit hanging mostly off a bigger hub stays with it
  const want = Math.max(1, Math.min(9, Math.round(linked.length / 7))), hubs = [];
  for (const i of linked) {
    if (hubs.length >= want) break;
    const tie = hubs.find(h => (conn[i][h] || 0) >= 2 && U[i].imp < U[h].imp * .45);
    if (!tie) hubs.push(i);
  }
  // each unit joins the nearest hub by strings (breadth-first from all hubs at once; stronger ties win a draw)
  const dist = new Map(), owner = new Map(), q = [];
  hubs.forEach(h => { dist.set(h, 0); owner.set(h, h); q.push(h); });
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi];
    Object.keys(conn[i]).map(Number).sort((x, y) => conn[i][y] - conn[i][x] || byImp(x, y)).forEach(k => {
      if (!dist.has(k)) { dist.set(k, dist.get(i) + 1); owner.set(k, owner.get(i)); q.push(k); }
    });
  }
  linked.forEach(i => { if (!owner.has(i)) { owner.set(i, i); hubs.push(i); dist.set(i, 0); } });   // a separate little web gets its own hub
  const C = hubs.map(h => ({ hub: h, mem: linked.filter(i => i !== h && owner.get(i) === h).sort((x, y) => dist.get(x) - dist.get(y) || byImp(x, y)) }));
  // cluster geometry: rings of slots around the hub (ellipse, wider than tall like the screen)
  const gap = 30 * st.set.cardSize;
  C.forEach(c => {
    const H = U[c.hub], cw = Math.max(H.w, 130 * st.set.cardSize), ch = Math.max(H.h, 175 * st.set.cardSize);
    c.rings = []; let left = c.mem.slice(), R = 0;
    while (left.length) {
      const sw = Math.max(...left.slice(0, 8).map(i => U[i].w)) + gap, sh = Math.max(...left.slice(0, 8).map(i => U[i].h)) + gap;
      R = R ? R + sh * .85 : Math.max(cw, ch) * .5 + sh * .6 + gap;   // the first ring leaves a clear margin round the hub
      const per = Math.max(4, Math.floor(2 * Math.PI * R * 1.2 / sw));
      c.rings.push({ R, list: left.splice(0, per) });
    }
    c.r = (c.rings.length ? c.rings[c.rings.length - 1].R : 0) + Math.max(cw, ch) * .6 + gap;
    c.imp = U[c.hub].imp + c.mem.reduce((t, i) => t + U[i].imp, 0) * .3;
  });
  const cOf = {}; C.forEach((c, ci) => { cOf[c.hub] = ci; c.mem.forEach(i => { cOf[i] = ci; }); });
  const cc = C.map(() => ({})); linked.forEach(i => Object.entries(conn[i]).forEach(([k, w]) => { const a = cOf[i], b = cOf[k]; if (a != null && b != null && a !== b) cc[a][b] = (cc[a][b] || 0) + w; }));
  // place clusters: biggest first in the middle, then each next to the placed clusters it shares most strings with
  const order = C.map((c, i) => i).sort((x, y) => C[y].imp - C[x].imp), placed = [];
  const SX = 1.3;   // stretch sideways: boards are viewed on wide screens
  for (const ci of order) {
    const c = C[ci];
    if (!placed.length) { c.x = 0; c.y = 0; placed.push(ci); continue; }
    let best = null;
    const nearTo = placed.slice().sort((a, b) => (cc[ci][b] || 0) - (cc[ci][a] || 0)).slice(0, 3);
    for (const p of nearTo) for (let a = 0; a < 360; a += 12) {
      const t = a * Math.PI / 180, d = C[p].r + c.r, x = C[p].x + Math.cos(t) * d * SX, y = C[p].y + Math.sin(t) * d;
      if (placed.some(o => Math.hypot((C[o].x - x) / SX, C[o].y - y) < C[o].r + c.r - 1)) continue;
      const pull = placed.reduce((t2, o) => t2 + (cc[ci][o] || 0) * Math.hypot((C[o].x - x) / SX, C[o].y - y), 0);
      const all = placed.concat([]), minX = Math.min(x - c.r * SX, ...all.map(o => C[o].x - C[o].r * SX)), maxX = Math.max(x + c.r * SX, ...all.map(o => C[o].x + C[o].r * SX)),
        minY = Math.min(y - c.r, ...all.map(o => C[o].y - C[o].r)), maxY = Math.max(y + c.r, ...all.map(o => C[o].y + C[o].r));
      const score = pull + (maxX - minX) * .35 + (maxY - minY) * .55 + Math.hypot(x / SX, y) * .1;
      if (!best || score < best.s) best = { s: score, x, y };
    }
    c.x = best.x; c.y = best.y; placed.push(ci);
  }
  // put the units in: hub in the middle, members on rings. A ring that isn't full becomes an arc, aimed at the
  // clusters its members also connect to, so strings run outwards and the cluster stays compact
  C.forEach((c, ci) => {
    const H = U[c.hub]; H.x = c.x; H.y = c.y;
    c.rings.forEach(({ R, list }, ri) => {
      const want = list.map(i => {
        let vx = 0, vy = 0; Object.entries(conn[i]).forEach(([k, w]) => { const o = C[cOf[k]]; if (o && o !== c) { vx += (o.x - c.x) * w; vy += (o.y - c.y) * w; } });
        return vx || vy ? Math.atan2(vy / SX, vx) : null;
      });
      const sw = Math.max(...list.map(i => U[i].w)) + gap, per = Math.max(4, Math.floor(2 * Math.PI * R * 1.2 / sw)), N = list.length;
      const step = N >= per * .7 ? 2 * Math.PI / N : 2 * Math.PI / per;   // nearly full: spread evenly; otherwise an arc
      // arc centre: the average preferred direction (or, with none, away from the board's middle)
      let mx = 0, my = 0; want.forEach(t => { if (t != null) { mx += Math.cos(t); my += Math.sin(t); } });
      const centre = mx || my ? Math.atan2(my, mx) : Math.atan2(c.y, c.x / SX) || Math.PI / 2;
      // members sorted by their preferred angle relative to the arc centre; those without a preference fill the middle
      const rel = t => t == null ? 0 : Math.atan2(Math.sin(t - centre), Math.cos(t - centre));
      const seq = list.map((i, k) => k).sort((x, y) => rel(want[x]) - rel(want[y]) || (want[x] == null) - (want[y] == null));
      seq.forEach((k, s2) => { const u = U[list[k]], t = centre + (s2 - (N - 1) / 2) * step + (ri % 2 ? step / 2 : 0);
        u.x = c.x + Math.cos(t) * R * SX * .92; u.y = c.y + Math.sin(t) * R; });
    });
  });
  // pull the clusters together until they nearly touch: closes the gaps left by arcs and odd shapes
  const members = C.map(c => [c.hub, ...c.mem]), M2 = 24 * st.set.cardSize;
  const clash = (ci, dx, dy) => members[ci].some(i => { const A = U[i], ax = A.x + dx, ay = A.y + dy;
    return C.some((o, oi) => oi !== ci && members[oi].some(k => { const B = U[k];
      return Math.abs(B.x - ax) < (A.w + B.w) / 2 + M2 && Math.abs(B.y - ay) < (A.h + B.h) / 2 + M2; })); });
  for (let pass = 0; pass < 40; pass++) {
    let moved = false;
    order.forEach(ci => {
      if (ci === order[0]) return;
      const c = C[ci], d = Math.hypot(c.x / SX, c.y); if (d < 1) return;
      const sx = -c.x / d * 18, sy = -c.y / d * 18 / SX;
      if (!clash(ci, sx, sy)) { members[ci].forEach(i => { U[i].x += sx; U[i].y += sy; }); c.x += sx; c.y += sy; moved = true; }
    });
    if (!moved) break;
  }
  // loose cards: columns to the right of everything
  const allX = linked.map(i => U[i]), right = allX.length ? Math.max(...allX.map(u => u.x + u.w / 2)) : 0, top = allX.length ? Math.min(...allX.map(u => u.y - u.h / 2)) : 0,
    bottom = allX.length ? Math.max(...allX.map(u => u.y + u.h / 2)) : 600;
  let lx = right + 140 * st.set.cardSize, ly = top, colW = 0;
  loose.forEach(i => { const u = U[i];
    if (ly + u.h > Math.max(bottom, top + 700) && ly > top) { lx += colW + gap; ly = top; colW = 0; }
    u.x = lx + u.w / 2; u.y = ly + u.h / 2; ly += u.h + gap; colW = Math.max(colW, u.w); });
  // shift into positive board space
  const minX = Math.min(...U.map(u => u.x - u.w / 2)), minY = Math.min(...U.map(u => u.y - u.h / 2));
  U.forEach(u => { u.x += 60 - minX; u.y += 60 - minY; u.ox = u.x; u.oy = u.y; });
}
/* Readability pass after the cluster layout: cards are moved one at a time (to a free spot or by swapping with
   another card) whenever that makes the board easier to read. "Easier" is a cost made of
   - crossings between strings (the biggest cost),
   - strings running through a card they don't belong to,
   - a card's strings leaving in many directions (a card whose strings all go one way reads best),
   - string length (a little, so cards stay near their connections).
   Big hubs and family units stay put; the cards around them settle in the free space with the fewest crossings. */
function untangle(U, links, uOf) {
  const n = U.length; if (n < 4) return;
  const pairs = new Map();
  links.forEach(([a, b]) => { const i = uOf[a], k = uOf[b]; if (i == null || k == null || i === k) return; const key = i < k ? i + ',' + k : k + ',' + i; pairs.set(key, (pairs.get(key) || 0) + 1); });
  const E = [...pairs.entries()].map(([key, w]) => { const [a, b] = key.split(',').map(Number); return { a, b, w }; });
  if (!E.length) return;
  const inc = U.map(() => []); E.forEach((e, i) => { inc[e.a].push(i); inc[e.b].push(i); });
  const ax = i => U[i].x, ay = i => U[i].y;
  const cross = (p1, p2, p3, p4) => {   // proper crossing of two segments
    const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4);
    return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0)) && d1 && d2 && d3 && d4;
  };
  const hitsRect = (p, q, u) => {   // does segment p-q pass through unit u's card (a little inset)?
    const x0 = u.x - u.w / 2 + 10, x1 = u.x + u.w / 2 - 10, y0 = u.y - u.h / 2 + 10, y1 = u.y + u.h / 2 - 10;
    let t0 = 0, t1 = 1; const dx = q[0] - p[0], dy = q[1] - p[1];
    for (const [pp, qq] of [[-dx, p[0] - x0], [dx, x1 - p[0]], [-dy, p[1] - y0], [dy, y1 - p[1]]]) {
      if (!pp) { if (qq < 0) return false; continue; }
      const r = qq / pp; if (pp < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
    }
    return t0 < t1;
  };
  const L0 = 260 * st.set.cardSize;
  // the cost of everything that touches unit i (its strings, and other strings over its card)
  const costOf = i => {
    budget--; let c = 0; const pi = [ax(i), ay(i)]; let vx = 0, vy = 0;
    for (const ei of inc[i]) {
      const e = E[ei], o = e.a === i ? e.b : e.a, po = [ax(o), ay(o)], len = Math.hypot(po[0] - pi[0], po[1] - pi[1]) || 1;
      c += e.w * len / L0 * 1.2; vx += (po[0] - pi[0]) / len * e.w; vy += (po[1] - pi[1]) / len * e.w;
      for (let fi = 0; fi < E.length; fi++) { const f = E[fi]; if (fi === ei || f.a === i || f.b === i || f.a === o || f.b === o) continue;
        if (cross(pi, po, [ax(f.a), ay(f.a)], [ax(f.b), ay(f.b)])) c += 6 * Math.min(e.w, 3) * Math.min(f.w, 3); }
      for (let k = 0; k < n; k++) if (k !== i && k !== o && hitsRect(pi, po, U[k])) c += 4 * e.w;
    }
    const w = inc[i].reduce((t, ei) => t + E[ei].w, 0);
    if (w > 1) c += (1 - Math.hypot(vx, vy) / w) * w * 1.6;   // strings fanning out in every direction
    for (let fi = 0; fi < E.length; fi++) { const f = E[fi]; if (f.a === i || f.b === i) continue;
      if (hitsRect([ax(f.a), ay(f.a)], [ax(f.b), ay(f.b)], U[i])) c += 4 * f.w; }
    return c;
  };
  const free = (i, x, y, skip = -1) => U.every((o, k) => k === i || k === skip || Math.abs(o.x - x) >= (o.w + U[i].w) / 2 + 26 || Math.abs(o.y - y) >= (o.h + U[i].h) / 2 + 26);
  const movable = U.map((u, i) => i).filter(i => U[i].members.length === 1 && inc[i].length && inc[i].length <= 14);
  const cw = 130 * st.set.cardSize + 34, chh = 175 * st.set.cardSize + 34;
  // stay inside the board the cluster layout made (don't buy fewer crossings with a much bigger board)
  const bx0 = Math.min(...U.map(u => u.x - u.w / 2)), bx1 = Math.max(...U.map(u => u.x + u.w / 2)), by0 = Math.min(...U.map(u => u.y - u.h / 2)), by1 = Math.max(...U.map(u => u.y + u.h / 2));
  const inside = (i, x, y) => x - U[i].w / 2 >= bx0 && x + U[i].w / 2 <= bx1 && y - U[i].h / 2 >= by0 && y + U[i].h / 2 <= by1;
  let budget = 25000;   // a fixed amount of work (not time), so slow and fast devices get the same board
  for (let pass = 0; pass < 3; pass++) {
    let improved = 0;
    for (const i of movable.slice().sort((x, y) => inc[y].length - inc[x].length || (U[x].head < U[y].head ? -1 : 1))) {
      if (budget <= 0) break;
      const u = U[i], before = costOf(i), ox = u.x, oy = u.y;
      // where its strings pull it: the middle of its connections
      let mx = 0, my = 0, wt = 0; inc[i].forEach(ei => { const e = E[ei], o = e.a === i ? e.b : e.a; mx += ax(o) * e.w; my += ay(o) * e.w; wt += e.w; }); mx /= wt; my /= wt;
      let best = null;
      // free spots on a grid around that point and around where it is now
      for (const [cx, cy] of [[mx, my], [ox, oy]]) for (let gx = -4; gx <= 4; gx++) for (let gy = -3; gy <= 3; gy++) {
        const x = Math.round(cx / cw + gx) * cw, y = Math.round(cy / chh + gy) * chh;
        if (!inside(i, x, y) || !free(i, x, y)) continue;
        u.x = x; u.y = y; const c = costOf(i); u.x = ox; u.y = oy;
        if (c < before - .5 && (!best || c < best.c)) best = { c, x, y };
      }
      // or swap places with a card of similar size near that point
      movable.filter(k => k !== i && Math.abs(U[k].w - u.w) < 30 && Math.abs(U[k].h - u.h) < 40).sort((x, y) => Math.hypot(ax(x) - mx, ay(x) - my) - Math.hypot(ax(y) - mx, ay(y) - my)).slice(0, 8).forEach(k => {
        const v = U[k], b2 = before + costOf(k), vx0 = v.x, vy0 = v.y;
        u.x = vx0; u.y = vy0; v.x = ox; v.y = oy; const c = costOf(i) + costOf(k); u.x = ox; u.y = oy; v.x = vx0; v.y = vy0;
        if (c < b2 - .5 && (!best || c - (b2 - before) < best.c)) best = { c: c - (b2 - before), swap: k };
      });
      if (!best) continue;
      if (best.swap != null) { const v = U[best.swap]; [u.x, v.x] = [v.x, u.x]; [u.y, v.y] = [v.y, u.y]; }
      else { u.x = best.x; u.y = best.y; }
      improved++;
    }
    if (!improved) break;
  }
  // keep everything on the board
  const minX = Math.min(...U.map(u => u.x - u.w / 2)), minY = Math.min(...U.map(u => u.y - u.h / 2));
  U.forEach(u => { u.x += 60 - minX; u.y += 60 - minY; u.ox = u.x; u.oy = u.y; });
}
function arrange(movable, { v = st.now, anchor = 0, maxMove = Infinity, iters = 260, spread = 0, init = {} } = {}) {
  // a fresh layout uses the cards' nominal sizes, so it comes out the same whatever is on screen at the moment
  const csz = id => { if (!spread) return cardSize(id); const w = (isMain(id) ? 160 : 130) * st.set.cardSize; return { w, h: w * 1.35 }; };
  const ids = visIds(v), mv = new Set(movable), OV = .08, DY = .1, pad = 34;
  const posOf = id => { const c = byId(id); return init[id] || st.pos[id] || { x: c.x, y: c.y }; };
  const links = visLinks(v), deg = {}; links.forEach(([a, b]) => { deg[a] = (deg[a] || 0) + 1; deg[b] = (deg[b] || 0) + 1; });
  // --- family units (union of bonds) ---
  const gOf = {}; visGroups(v).forEach((g, i) => g.forEach(id => { gOf[id] = 'G' + i; }));
  const bonds = bondsAt(v).filter(({ a, b }) => !gOf[a] && !gOf[b]), root = {}; const find = x => root[x] == null || root[x] === x ? x : (root[x] = find(root[x]));
  bonds.forEach(({ a, b }) => { root[find(a)] = find(b); });
  const groups = {}; ids.forEach(id => { const k = gOf[id] || find(id); (groups[k] = groups[k] || []).push(id); });
  const U = Object.values(groups).map(members => {
    if (gOf[members[0]]) { // a user's group keeps the shape it has on the board
      const ps = members.map(posOf), mx = Math.min(...ps.map(p => p.x)), my = Math.min(...ps.map(p => p.y)), off = {};
      members.forEach((id, k) => { off[id] = { dx: ps[k].x - mx, dy: ps[k].y - my }; });
      const w = Math.max(...members.map(id => off[id].dx + csz(id).w)), h = Math.max(...members.map(id => off[id].dy + csz(id).h));
      const head = members.slice().sort((x, y) => (deg[y] || 0) - (deg[x] || 0))[0];
      return { head, members, off, w, h, x: mx + w / 2, y: my + h / 2, ox: mx + w / 2, oy: my + h / 2, m: members.some(id => mv.has(id)), nb: [], deg: members.reduce((s, id) => s + (deg[id] || 0), 0) };
    }
    // lay the unit out: start from its best-connected card, then add bonded cards to the right (second partner to the left)
    const head = members.slice().sort((x, y) => (isMain(y) ? 99 : 0) + (deg[y] || 0) - (isMain(x) ? 99 : 0) - (deg[x] || 0))[0];
    const off = { [head]: { dx: 0, dy: 0 } }, order = [head], right = {}, left = {};
    for (let k = 0; k < order.length; k++) {
      const cur = order[k];
      bonds.filter(bd => (bd.a === cur || bd.b === cur) && members.includes(bd.a === cur ? bd.b : bd.a)).forEach(bd => {
        const o = bd.a === cur ? bd.b : bd.a; if (off[o]) return;
        if (bd.kind === 'child') { // a child joins at the right end of the family, a step lower
          const r = order.slice().sort((x, y) => (off[y].dx + csz(y).w) - (off[x].dx + csz(x).w))[0], sr = csz(r);
          off[o] = { dx: off[r].dx + sr.w * (1 - OV), dy: off[r].dy + sr.h * DY }; right[r] = 1; left[o] = 1; order.push(o); return;
        }
        const sc = csz(cur), so = csz(o), oc = off[cur];
        if (!right[cur]) { off[o] = { dx: oc.dx + sc.w * (1 - OV), dy: oc.dy + sc.h * (bd.kind === 'child' ? DY * 1.6 : DY) }; right[cur] = 1; left[o] = 1; }
        else if (!left[cur]) { off[o] = { dx: oc.dx - so.w * (1 - OV), dy: oc.dy + sc.h * DY }; left[cur] = 1; right[o] = 1; }
        else { off[o] = { dx: oc.dx + sc.w * .3, dy: oc.dy + sc.h * (1 - OV) }; }
        order.push(o);
      });
    }
    const mx = Math.min(...order.map(id => off[id].dx)), my = Math.min(...order.map(id => off[id].dy));
    order.forEach(id => { off[id].dx -= mx; off[id].dy -= my; });
    const w = Math.max(...order.map(id => off[id].dx + csz(id).w)), h = Math.max(...order.map(id => off[id].dy + csz(id).h));
    const p = posOf(head), x = p.x - off[head].dx + w / 2, y = p.y - off[head].dy + h / 2;
    return { head, members: order, off, w, h, x, y, ox: x, oy: y, m: order.some(id => mv.has(id)), nb: [], deg: order.reduce((s, id) => s + (deg[id] || 0), 0) };
  });
  const uOf = {}; U.forEach((u, i) => u.members.forEach(id => { uOf[id] = i; }));
  links.forEach(([a, b]) => { const i = uOf[a], k = uOf[b]; if (i != null && k != null && i !== k) { U[i].nb.push(k); U[k].nb.push(i); } });
  const M = U.filter(u => u.m);
  const need = U.reduce((s, u) => s + (u.w + pad) * (u.h + pad), 0) * 3.2, g = Math.max(1, Math.sqrt(need / (VW * VH)));
  let BW = VW * g, BH = VH * g;
  // --- a fresh layout: clarity first. The most important characters become hubs with room around them; everyone
  //     else gathers round the hub they're closest to; unconnected cards line up on the side ---
  if (spread) { clusterLayout(U, links, uOf, deg); untangle(U, links, uOf);   // the board grows to fit the layout instead of squeezing it
    BW = Math.max(BW, ...U.map(u => u.x + u.w / 2 + 60)); BH = Math.max(BH, ...U.map(u => u.y + u.h / 2 + 60)); }
  const clamp = u => {
    const dx = u.x - u.ox, dy = u.y - u.oy, d = Math.hypot(dx, dy);
    if (d > maxMove) { u.x = u.ox + dx / d * maxMove; u.y = u.oy + dy / d * maxMove; }
    u.x = Math.min(BW - u.w / 2 - 8, Math.max(u.w / 2 + 8, u.x)); u.y = Math.min(BH - u.h / 2 - 8, Math.max(u.h / 2 + 8, u.y));
  };
  const overlap = (A, B) => [(A.w + B.w) / 2 + pad - Math.abs(B.x - A.x), (A.h + B.h) / 2 + pad - Math.abs(B.y - A.y)];
  const separate = () => { // push overlapping units apart along the line between their centres
    for (let i = 0; i < U.length; i++) for (let k = i + 1; k < U.length; k++) {
      const A = U[i], B = U[k]; if (!A.m && !B.m) continue;
      const [ox, oy] = overlap(A, B); if (ox <= 0 || oy <= 0) continue;
      let dx = B.x - A.x, dy = B.y - A.y; if (!dx && !dy) { dx = hash(A.head + B.head) || .5; dy = hash(B.head + A.head); }
      const d = Math.hypot(dx, dy), push = Math.min(ox, oy) * .6 + 1, wa = A.m ? (B.m ? .5 : 1) : 0, wb = B.m ? (A.m ? .5 : 1) : 0;
      A.x -= dx / d * push * wa; A.y -= dy / d * push * wa; B.x += dx / d * push * wb; B.y += dy / d * push * wb;
    }
  };
  // springs pull tied units together, all units repel a little, then overlaps are resolved
  const K = 190 * st.set.cardSize;
  for (let it = 0; it < (spread ? 0 : iters); it++) {   // a fresh layout is placed directly, the springs only tidy local moves
    const temp = 36 * (1 - it / iters) + 2, fx = new Float64Array(U.length), fy = new Float64Array(U.length);
    for (let i = 0; i < U.length; i++) for (let k = i + 1; k < U.length; k++) {
      const A = U[i], B = U[k]; if (!A.m && !B.m) continue;
      const dx = B.x - A.x || .1, dy = B.y - A.y, d2 = Math.max(dx * dx + dy * dy, 100), d = Math.sqrt(d2); if (d > 3 * K) continue;
      const f = K * K / d2 * (spread ? .8 : .5); fx[i] -= dx * f; fy[i] -= dy * f; fx[k] += dx * f; fy[k] += dy * f;
    }
    U.forEach((A, i) => A.nb.forEach(k => { if (k < i) return; const B = U[k], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1, f = d / K;
      fx[i] += dx * f; fy[i] += dy * f; fx[k] -= dx * f; fy[k] -= dy * f; }));
    U.forEach((u, i) => {
      if (!u.m) return;
      if (spread) { fx[i] += (BW / 2 - u.x) * .006; fy[i] += (BH / 2 - u.y) * .006; }
      if (anchor) { fx[i] += (u.ox - u.x) * anchor * 4; fy[i] += (u.oy - u.y) * anchor * 4; }
      const d = Math.hypot(fx[i], fy[i]) || 1, step = Math.min(d, temp); u.x += fx[i] / d * step; u.y += fy[i] / d * step;
    });
    separate(); M.forEach(clamp);
  }
  for (let r = 0; r < 60; r++) { separate(); M.forEach(clamp); }
  // anything still overlapping goes to the nearest free spot (spiral outward)
  const hits = (u, x, y) => U.some(o => o !== u && Math.abs(o.x - x) < (o.w + u.w) / 2 + pad - 6 && Math.abs(o.y - y) < (o.h + u.h) / 2 + pad - 6);
  M.forEach(u => {
    if (!hits(u, u.x, u.y)) return;
    for (let r = 20; r < 3000; r += 20) {
      let found = false;
      for (let a = 0; a < 360; a += 360 / Math.max(8, r / 12)) {
        const x = u.x + r * Math.cos(a * Math.PI / 180), y = u.y + r * Math.sin(a * Math.PI / 180);
        if (x < u.w / 2 + 8 || y < u.h / 2 + 8 || hits(u, x, y)) continue;
        u.x = x; u.y = y; found = true; break;
      }
      if (found) break;
    }
  });
  const out = {};
  M.forEach(u => { const left = u.x - u.w / 2, top = u.y - u.h / 2;
    u.members.forEach(id => { out[id] = { x: Math.round(left + u.off[id].dx), y: Math.round(top + u.off[id].dy) }; }); });
  return out;
}
// glide cards to their new spots, then record one undo step
function moveCards(target, msg) {
  const from = {}; Object.keys(target).forEach(id => { const c = byId(id); from[id] = st.pos[id] || { x: c.x, y: c.y }; });
  const t0 = performance.now(), D = 380;
  const frame = now => {
    const k = Math.min(1, (now - t0) / D), e = 1 - (1 - k) ** 3;
    Object.keys(target).forEach(id => { const a = from[id], b = target[id]; st.pos[id] = { x: Math.round(a.x + (b.x - a.x) * e), y: Math.round(a.y + (b.y - a.y) * e) };
      const d = els[id]; if (d) { d.style.left = st.pos[id].x + 'px'; d.style.top = st.pos[id].y + 'px'; } });
    renderStrings();
    if (k < 1) requestAnimationFrame(frame);
    else { renderCards(); save(); clearTimeout(hist.t); commitHist(); if (msg) toast(msg, 'Undo', undo); }
  };
  requestAnimationFrame(frame);
}
function arrangeAll() { delete st.touched; moveCards(arrange(visIds(st.now), { spread: 900 }), 'Cards arranged: connected cards are close together.'); }
function arrangeAround(id) {
  const ids = [id, ...neighbours(id, st.now), ...partnersOf(id, st.now)];
  moveCards(arrange(ids, { anchor: .05, maxMove: 220, iters: 180 }), 'Moved this card and the cards it connects to.');
}
// cards that just became visible get a spot next to the cards they connect to
function placeNew(ids, v) {
  const init = {};
  ids.forEach(id => { const ns = neighbours(id, v).filter(n => !ids.includes(n)), c = byId(id);
    if (ns.length) { const ps = ns.map(n => st.pos[n] || { x: byId(n).x, y: byId(n).y });
      init[id] = { x: ps.reduce((s, p) => s + p.x, 0) / ps.length + hash(id) * 90, y: ps.reduce((s, p) => s + p.y, 0) / ps.length + 120 + hash(id + 'y') * 40 }; }
    else init[id] = { x: c.x, y: c.y }; });
  Object.assign(st.pos, arrange(ids, { v, init, iters: 200 }));
  renderCards(); enforcePairs(v, ids);
}

/* ---------- timeline + progress update ---------- */
$('#tl').addEventListener('sl-input', e => { view = +e.target.value; renderTimeline(); renderCards(); flashCap(); if (openCard) openCardPanel(openCard); });
$('#updBtn').addEventListener('click', () => {
  const ty = SB.typeOf(S), U = SB.unitsOf(S), cur = S.steps[st.now].ch; $('#uCh').label = U.label; $('#uCh').placeholder = U.placeholder; $('#uProg').hidden = true;
  $('#uPart').hidden = !SB.isSaga(S);
  if (SB.isSaga(S)) { const up = $('#uPart'); up.label = U.partLabel; up.innerHTML = ''; S.parts.forEach((p, i) => { const o = document.createElement('sl-option'); o.value = String(i + 1); o.textContent = p.n; up.append(o); });
    // the options have to exist before the value can be picked, otherwise the field stays empty
    customElements.whenDefined('sl-option').then(() => up.updateComplete).then(() => { up.value = String(Math.floor(cur / 1000)); }); }
  $('#uCh').value = SB.isSaga(S) ? String(cur % 1000) : SB.fmtPos(ty, cur); $('#uTxt').value = ''; $('#uMsg').textContent = ''; $('#uMsg').className = 'status'; $('#upd').show(); });
$('#uCancel').addEventListener('click', () => $('#upd').hide());
$('#uGo').addEventListener('click', async () => {
  if ($('#uGo').loading) return;
  const msg = $('#uMsg'), v = String($('#uCh').value ?? '').trim();
  const ty = SB.typeOf(S), pos = SB.posOf(S, v, +$('#uPart').value);
  if (!pos) { msg.textContent = 'Enter your position, e.g. ' + SB.unitsOf(S).placeholder.replace(/^.*e\.g\. /, '') + '.'; msg.className = 'status no'; return; }
  const ch = Math.min(pos, SB.maxChapter(S)), cur = S.steps[st.now].ch;
  const base = ch > cur ? SB.basePos(S, ch) : st.now;
  let m = -1;
  const txt = String($('#uTxt').value || '').trim();
  if (txt) {
    $('#uGo').loading = true;
    try {
      m = (await SB.smartMatch(S, txt, st.now, SB.chapterEnd(S, ch), (l, t) => {
        $('#uProg').hidden = false; $('#uBar').value = Math.round(l / t * 100);
        $('#uBarText').textContent = `Downloading language model… ${SB.fmtMB(l)} / ${SB.fmtMB(t)} MB (only once)`;
      })).i;
    } catch (e) { m = SB.match(S, txt, st.now, SB.chapterEnd(S, ch)); }
    $('#uGo').loading = false; $('#uProg').hidden = true;
  }
  const next = Math.max(base, m);
  if (next <= st.now) {
    msg.textContent = String($('#uTxt').value ?? '').trim() ? "Couldn't recognize that yet. Try a mission name or a character you just met." : 'Nothing new to add. Describe what happened, or enter a later chapter.';
    msg.className = 'status no'; return;
  }
  $('#upd').hide(); advanceTo(next);
});
/* move your progress forward to step `next`: new cards get pinned up (shared by Update progress and Next episode) */
function advanceTo(next) {
  delete st.atCh; undoNow = st.now; const fresh = S.chars.filter(c => c.a > st.now && c.a <= next).map(c => c.id);
  st.now = next; view = next;
  renderTimeline(); renderCards(); flashCap();
  const fullLay = fresh.length && !st.touched;   // no hand-placed cards to keep: lay the whole board out again
  if (fullLay) Object.assign(st.pos, arrange(visIds(next), { spread: 900 })); else if (fresh.length) placeNew(fresh, next);
  renderCards(); save(); clearTimeout(hist.t); commitHist();
  if (fullLay) { toast(`${fresh.length} new card${fresh.length > 1 ? 's' : ''} pinned up and the board rearranged.`, 'Undo', undo); requestAnimationFrame(() => $('#zFit').click()); }
  else if (fresh.length) {
    const around = [...new Set(fresh.flatMap(id => [id, ...neighbours(id, next)]))];
    toast(`${fresh.length} new card${fresh.length > 1 ? 's' : ''} pinned up. Tidy the cards connected to ${fresh.length > 1 ? 'them' : 'it'}?`, 'Tidy up',
      () => moveCards(arrange(around, { anchor: .05, maxMove: 220, iters: 180 }), 'Tidied the new cards and their connections.'));
  } else toast('Board updated. New things are pinned up.', 'Undo', undo);
}

/* ---------- ink: marker + eraser ---------- */
const inkMode = () => mode === 'pen' || mode === 'erase';
/* one tool at a time: pointer (null), select, pen, erase. Pressing the active marker or eraser again goes back to the pointer. */
function setMode(m) {
  mode = m === 'pointer' ? null : mode === m && (m === 'pen' || m === 'erase') ? null : m;
  $('#pen').setAttribute('aria-pressed', mode === 'pen'); $('#eraser').setAttribute('aria-pressed', mode === 'erase');
  $('#tPointer').setAttribute('aria-pressed', !mode); $('#tSelect').setAttribute('aria-pressed', mode === 'select');
  board.classList.toggle('selecting', mode === 'select');
  if (mode !== 'select') clearSel();
  board.classList.toggle('drawing', mode === 'pen'); board.classList.toggle('erasing', mode === 'erase');
  $('#penSizes').hidden = mode !== 'pen'; syncPenSize();
  if (mode) hideNoteBar();
}
$('#pen').addEventListener('click', () => setMode('pen'));
function syncPenSize() { $$('#penSizes sl-button').forEach(b => b.variant = b.dataset.v === st.set.penSize ? 'primary' : 'default'); }
$$('#penSizes sl-button').forEach(b => b.addEventListener('click', () => { st.set.penSize = b.dataset.v; save(); syncPenSize(); }));
$('#eraser').addEventListener('click', () => setMode('erase'));
$('#tPointer').addEventListener('click', () => setMode('pointer'));
$('#tSelect').addEventListener('click', () => setMode('select'));
document.addEventListener('keydown', e => {   // V pointer, M select (like most drawing apps)
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,textarea,[contenteditable=true],sl-input,sl-textarea,sl-select')) return;
  const k = e.key.toLowerCase(); if (k === 'v') setMode('pointer'); else if (k === 'm') setMode('select');
});

/* ---------- select tool: drag a box round cards, then drag the selection to move them together ---------- */
const sel = new Set();
function selBounds() {
  const bs = [...sel].filter(shown).map(cardBox); if (!bs.length) return null;
  const x = Math.min(...bs.map(b => b.x)), y = Math.min(...bs.map(b => b.y));
  return { x, y, w: Math.max(...bs.map(b => b.x + b.w)) - x, h: Math.max(...bs.map(b => b.y + b.h)) - y };
}
function drawSel() {
  $$('#cards .card.sel').forEach(d => d.classList.remove('sel'));
  sel.forEach(id => els[id] && els[id].classList.add('sel'));
  let box = $('#selBox'); const b = selBounds();
  if (!b) { if (box) box.remove(); return; }
  if (!box) { box = document.createElement('div'); box.id = 'selBox'; box.className = 'selbox'; stage.append(box); }
  Object.assign(box.style, { left: b.x - 10 + 'px', top: b.y - 10 + 'px', width: b.w + 20 + 'px', height: b.h + 20 + 'px' });
  // two or more selected cards that aren't one group yet: the same Group button piles get
  const ids = [...sel].filter(shown), one = rigidSets().find(g => ids.every(id => g.ids.includes(id)) && g.ids.filter(shown).length === ids.length);
  let gb = $('#selGroup');
  if (ids.length < 2 || one) { if (gb) gb.remove(); return; }
  if (!gb) { gb = document.createElement('button'); gb.type = 'button'; gb.id = 'selGroup'; gb.className = 'gsuggest'; gb.title = 'Make the selected cards a group';
    gb.innerHTML = '<sl-icon name="group_work"></sl-icon>Group'; gb.addEventListener('pointerdown', e => e.stopPropagation());
    gb.addEventListener('click', e => { e.stopPropagation(); const g = [...sel].filter(shown); if (g.length < 2) return;
      st.groups = (st.groups || []).map(x => x.filter(y => !g.includes(y))).filter(x => x.length > 1); st.groups.push(g);
      save(); clearTimeout(hist.t); commitHist(); renderStrings(); drawSel(); toast('Cards grouped. They move together now.', 'Undo', undo); });
    stage.append(gb); }
  Object.assign(gb.style, { left: b.x + b.w + 10 + 'px', top: b.y - 10 + 'px' });
}
function clearSel() { sel.clear(); drawSel(); const gb = $('#selGroup'); if (gb) gb.remove(); }
board.addEventListener('pointerdown', e => {
  if (mode !== 'select' || e.button > 0 || e.target.closest('.panel,#noteBar,.zoom,.capfloat')) return;
  e.preventDefault(); e.stopImmediatePropagation(); board.setPointerCapture(e.pointerId);
  const v0 = toVirtual(e), b = selBounds();
  let mv, up;
  if (b && v0.x >= b.x - 10 && v0.x <= b.x + b.w + 10 && v0.y >= b.y - 10 && v0.y <= b.y + b.h + 10) {
    // inside the selection: move every selected card
    const ids = [...sel].filter(shown), from = {}; ids.forEach(id => { const c = cardBox(id); from[id] = { x: c.x, y: c.y }; }); let moved = false;
    mv = ev => { const v = toVirtual(ev), dx = Math.round(v.x - v0.x), dy = Math.round(v.y - v0.y); if (!moved && Math.hypot(dx, dy) * scale < 3) return; moved = true;
      ids.forEach(id => { const p = { x: from[id].x + dx, y: from[id].y + dy }; st.pos[id] = p; els[id].style.left = p.x + 'px'; els[id].style.top = p.y + 'px'; });
      renderStrings(); drawSel(); };
    up = () => { if (moved) { st.touched = 1; save(); clearTimeout(hist.t); commitHist(); drawGroups(); } };
  } else {
    // outside: a new box replaces the old selection
    clearSel();
    const m = document.createElement('div'); m.className = 'marquee'; stage.append(m);
    const rect = v => ({ x: Math.min(v0.x, v.x), y: Math.min(v0.y, v.y), w: Math.abs(v.x - v0.x), h: Math.abs(v.y - v0.y) });
    let r = rect(v0);
    mv = ev => { r = rect(toVirtual(ev)); Object.assign(m.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); };
    up = () => { m.remove(); if (r.w * scale < 4 && r.h * scale < 4) return;
      visIds(view).forEach(id => { const c = cardBox(id); if (c.x < r.x + r.w && c.x + c.w > r.x && c.y < r.y + r.h && c.y + c.h > r.y) sel.add(id); });
      drawSel(); if (sel.size) toast(`${sel.size} card${sel.size === 1 ? '' : 's'} selected. Drag inside the box to move them.`); };
  }
  const end = () => { board.removeEventListener('pointermove', mv); board.removeEventListener('pointerup', end); board.removeEventListener('pointercancel', end); up(); };
  board.addEventListener('pointermove', mv); board.addEventListener('pointerup', end); board.addEventListener('pointercancel', end);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (sel.size) { clearSel(); return; } if (mode) setMode('pointer'); closePanel('info'); closePanel('cardPanel'); hideNoteBar(); capHide(); if (!nbPinned) nbOpen(false); } });
/* Smooth, sketchy marker lines: points are eased while drawing and joined with curves. */
/* Chaikin corner-cutting: rounds off the jitter of hand-drawn input */
function chaikin(P, n) {
  for (let it = 0; it < n && P.length > 2; it++) {
    const Q = [P[0]];
    for (let i = 0; i < P.length - 1; i++) {
      const [x0, y0] = P[i], [x1, y1] = P[i + 1];
      Q.push([x0 * .75 + x1 * .25, y0 * .75 + y1 * .25], [x0 * .25 + x1 * .75, y0 * .25 + y1 * .75]);
    }
    Q.push(P[P.length - 1]); P = Q;
  }
  return P;
}
function smoothD(pts, k) {
  const P = chaikin(pts.map(p => [p[0] * k, p[1] * k]), 2);
  if (P.length < 3) return 'M' + P.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
  let d = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`;
  for (let i = 1; i < P.length - 1; i++) {
    const mx = (P[i][0] + P[i + 1][0]) / 2, my = (P[i][1] + P[i + 1][1]) / 2;
    d += ` Q${P[i][0].toFixed(1)} ${P[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const L = P[P.length - 1]; return d + ` L${L[0].toFixed(1)} ${L[1].toFixed(1)}`;
}
const PEN_W = { fine: 1, medium: 2, wide: 4 };
/* Marker strokes. Fine = bullet tip with round ends. Medium/Wide = chisel tip: even width, square ends,
   a faint lighter streak down the middle and slightly rough edges, like a dry-erase marker. */
function strokeSvg(s, k, w) {
  const mult = PEN_W[s.w] || 1, sw = w * mult, col = COL[s.c];
  if (mult >= 2) {
    const d = smoothD(s.p, k);
    return `<g opacity=".9"><path d="${d}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="butt" stroke-linejoin="round"/>` +
      `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="${sw * .35}" stroke-linecap="butt" stroke-linejoin="round"/></g>`;
  }
  const a = s.p[0], b = s.p[s.p.length - 1];
  return `<g opacity=".9"><path d="${smoothD(s.p, k)}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="${a[0] * k}" cy="${a[1] * k}" r="${sw / 2}" fill="${col}"/><circle cx="${b[0] * k}" cy="${b[1] * k}" r="${sw / 2}" fill="${col}"/></g>`;
}
function renderInk() { ink.innerHTML = st.ink.map(s => strokeSvg(s, 1, 4)).join(''); }
function renderCardInk(id) {
  const d = els[id]; if (!d) return;
  const w = d.offsetWidth; d.querySelector('.cink').innerHTML = (st.cardInk[id] || []).map(s => strokeSvg(s, w, 2.6)).join('');
}
/* Ink belongs to what you start on: board ink stays under the cards, card ink stays inside its card and moves with it. */
board.addEventListener('pointerdown', e => {
  if (!inkMode() || e.target.closest('.panel,#noteBar')) return;
  e.preventDefault(); e.stopPropagation(); board.setPointerCapture(e.pointerId);
  const cardEl = e.target.closest('.card'), cid = cardEl ? cardEl.dataset.id : null;
  const toLocal = ev => {
    const v = toVirtual(ev);
    if (!cid) return [v.x, v.y];
    const c = byId(cid), p = st.pos[cid] || { x: c.x, y: c.y }, w = cardEl.offsetWidth, h = cardEl.offsetHeight;
    const a = -hash(cid) * st.set.tilt * Math.PI / 180, dx = v.x - (p.x + w / 2), dy = v.y - (p.y + h / 2);
    return [(dx * Math.cos(a) - dy * Math.sin(a) + w / 2) / w, (dx * Math.sin(a) + dy * Math.cos(a) + h / 2) / w];
  };
  const list = cid ? (st.cardInk[cid] = st.cardInk[cid] || []) : st.ink;
  const unit = cid ? 1 / cardEl.offsetWidth : 1;           // one virtual pixel in this stroke's units
  const rnd = v => cid ? Math.round(v * 1000) / 1000 : Math.round(v * 10) / 10;
  const redraw = () => cid ? renderCardInk(cid) : renderInk();
  let cur = null, sm = toLocal(e);
  if (mode === 'pen') { cur = { c: st.set.penColor, w: st.set.penSize, p: [sm.map(rnd)] }; list.push(cur); }
  const erase = pt => {
    const keep = list.filter(s => !s.p.some(q => Math.hypot(q[0] - pt[0], q[1] - pt[1]) < 14 * unit));
    if (keep.length !== list.length) { list.splice(0, list.length, ...keep); redraw(); }
  };
  if (mode === 'erase') erase(sm);
  const mv = ev => {
    const raw = toLocal(ev);
    if (!cur) { erase(raw); return; }
    sm = [sm[0] + (raw[0] - sm[0]) * .28, sm[1] + (raw[1] - sm[1]) * .28];
    const last = cur.p[cur.p.length - 1];
    if (Math.hypot(sm[0] - last[0], sm[1] - last[1]) < (1.5 + (PEN_W[cur.w] || 1)) * unit) return;
    cur.p.push(sm.map(rnd)); redraw();
  };
  const up = ev => {
    board.removeEventListener('pointermove', mv); board.removeEventListener('pointerup', up); board.removeEventListener('pointercancel', up);
    if (cur) {
      const raw = toLocal(ev); cur.p.push([sm[0] + (raw[0] - sm[0]) * .6, sm[1] + (raw[1] - sm[1]) * .6].map(rnd));
      if (cur.p.length < 2) cur.p.push([cur.p[0][0] + unit / 2, cur.p[0][1] + unit / 2]);
    }
    redraw(); save();
  };
  board.addEventListener('pointermove', mv); board.addEventListener('pointerup', up); board.addEventListener('pointercancel', up);
}, true);

/* ---------- sticky notes ---------- */
function renderNotes() {
  notesEl.innerHTML = '';
  st.notes.forEach(n => {
    const d = document.createElement('div'); d.dataset.nid = n.id;
    d.className = `note ${n.size} ${n.color} font-${n.font}` + (selNote === n.id ? ' sel' : '');
    d.style.left = n.x + 'px'; d.style.top = n.y + 'px'; d.style.rotate = n.rot + 'deg';
    const t = document.createElement('div'); t.className = 'txt'; t.contentEditable = 'true'; t.spellcheck = false; t.textContent = n.text || '';
    t.addEventListener('input', () => { n.text = t.innerText; save(); });
    t.addEventListener('focus', () => selectNote(n.id, d));
    d.append(t); notesEl.append(d);
    dragify(d, () => ({ x: n.x, y: n.y }), p => { n.x = p.x; n.y = p.y; }, ev => { selectNote(n.id, d); if (!ev.target.closest('.txt')) t.focus(); });
  });
}
function selectNote(id, el) {
  selNote = id; $$('.note').forEach(x => x.classList.remove('sel')); el.classList.add('sel');
  const n = st.notes.find(x => x.id === id), bar = $('#noteBar'), br = board.getBoundingClientRect(), r = el.getBoundingClientRect();
  bar.hidden = false;
  $$('#noteBar .seg').forEach(seg => [...seg.children].forEach(b => b.variant = n[seg.dataset.k] === b.dataset.v ? 'primary' : 'default'));
  const left = Math.max(6, Math.min(br.width - bar.offsetWidth - 6, r.left - br.left));
  const top = r.top - br.top - bar.offsetHeight - 10;
  bar.style.left = left + 'px'; bar.style.top = (top < 6 ? r.bottom - br.top + 10 : top) + 'px';
}
function hideNoteBar() { $('#noteBar').hidden = true; selNote = null; $$('.note').forEach(x => x.classList.remove('sel')); }
$$('#noteBar .seg sl-button').forEach(b => b.addEventListener('click', () => {
  const n = st.notes.find(x => x.id === selNote); if (!n) return;
  n[b.parentNode.dataset.k] = b.dataset.v; save(); const id = n.id; renderNotes();
  const el = [...notesEl.children][st.notes.indexOf(n)]; selectNote(id, el);
}));
function deleteNote(id, back) {
  const i = st.notes.findIndex(x => x.id === id); if (i < 0) return;
  const [gone] = st.notes.splice(i, 1); if (back) { gone.x = back.x; gone.y = back.y; }   // undo puts it back where it was picked up
  save(); hideNoteBar(); renderNotes();
  toast('Note deleted.', 'Undo', () => { st.notes.splice(i, 0, gone); save(); renderNotes(); });
}
$('#noteDel').addEventListener('click', () => deleteNote(selNote));
board.addEventListener('pointerdown', e => { if (!e.target.closest('.note,#noteBar')) hideNoteBar(); });
$$('.pad').forEach(pad => pad.addEventListener('pointerdown', e => {
  e.preventDefault(); const color = pad.dataset.color;
  const g = document.createElement('div'); g.className = 'ghost'; g.style.background = color === 'blue' ? '#c2d5df' : '#efd97c';
  const place = ev => { g.style.left = ev.clientX + 'px'; g.style.top = ev.clientY + 'px'; };
  place(e); document.body.append(g); pad.setPointerCapture(e.pointerId);
  const mv = ev => place(ev);
  const up = ev => {
    pad.removeEventListener('pointermove', mv); pad.removeEventListener('pointerup', up); g.remove();
    const br = board.getBoundingClientRect();
    if (ev.clientX < br.left || ev.clientX > br.right || ev.clientY < br.top || ev.clientY > br.bottom) { toast('Drop the note onto the board.'); return; }
    const v = toVirtual(ev), n = { id: 'n' + Date.now(), x: Math.round(v.x - 75), y: Math.round(v.y - 75), color, size: 'M', font: 'hand', text: '', rot: +(Math.random() * 6 - 3).toFixed(1) };
    st.notes.push(n); save(); renderNotes();
    const el = notesEl.lastElementChild; el.querySelector('.txt').focus(); selectNote(n.id, el);
  };
  pad.addEventListener('pointermove', mv); pad.addEventListener('pointerup', up);
}));

/* ---------- notebook: rises from the tray; tabbed pages you can name; pinned, it stays open while you work ---------- */
let nbPinned = false;
const NB_COL = ['#8f817a', '#a9b8c6', '#b3bab3', '#7c2b2e', '#b98b2e', '#5f6b4c'];
function nbData() {
  if (!st.nb) st.nb = { tabs: [{ n: 'Notes', t: typeof st.notebook === 'string' ? st.notebook : '', c: 0 }], cur: 0 };
  if (st.nb.cur >= st.nb.tabs.length) st.nb.cur = 0;
  return st.nb;
}
function nbSync() {
  const nb = nbData(), tab = nb.tabs[nb.cur];
  $('#nbText').value = tab.t; $('#nbName').value = tab.n; $('#nbDel').disabled = nb.tabs.length < 2;
  $('#nb').style.setProperty('--tab', NB_COL[tab.c % NB_COL.length]);
  const box = $('#nbTabs'); box.innerHTML = '';
  nb.tabs.forEach((tb, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'nbt' + (i === nb.cur ? ' on' : '');
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', i === nb.cur); b.style.setProperty('--c', NB_COL[tb.c % NB_COL.length]); if ([1, 2].includes(tb.c % NB_COL.length)) b.style.color = 'rgba(30,30,30,.78)';
    const s = document.createElement('span'); s.textContent = tb.n || 'Untitled'; b.append(s);
    b.onclick = () => { nb.cur = i; save(); nbSync(); $('#nbText').focus(); };
    box.append(b);
  });
  // the closed notebook in the tray is a small copy of the open one
  $('#nbMiniName').textContent = tab.n || 'Untitled'; $('#nbMiniText').textContent = tab.t;
  $('#nbMiniTabs').replaceChildren(...nb.tabs.map((tb, i) => { const s = document.createElement('i'); s.style.background = NB_COL[tb.c % NB_COL.length]; if (i === nb.cur) s.className = 'on'; return s; }));
  if (nb.tabs.length < 6) {
    const add = document.createElement('button'); add.type = 'button'; add.className = 'nbt add'; add.setAttribute('aria-label', 'Add a tab'); add.textContent = '+';
    add.onclick = () => { const c = [0, 1, 2, 3, 4, 5].find(k => !nb.tabs.some(x => x.c === k)) ?? nb.tabs.length; nb.tabs.push({ n: 'New tab', t: '', c }); nb.cur = nb.tabs.length - 1; save(); nbSync(); $('#nbName').select(); };
    box.append(add);
  }
}
function nbOpen(open) {
  $('#nb').hidden = !open; $('#nbTab').setAttribute('aria-expanded', open); $('#nbTab').classList.toggle('out', open); $('.nbslot').classList.toggle('empty', open);
  if (open && compact() && nbPinned) $('#nbPin').click();   // no pinning on phones: the notebook covers most of the screen
  if (open) { nbSync(); requestAnimationFrame(() => $('#nbText').focus()); }
}
$('#nbTab').addEventListener('click', () => nbOpen($('#nb').hidden));
$('#nbClose').addEventListener('click', () => nbOpen(false));
$('#nbPin').addEventListener('click', () => { nbPinned = !nbPinned; $('#nbPin').name = nbPinned ? 'pin-fill' : 'pin-angle'; $('#nbPin').label = nbPinned ? 'Unpin notebook' : 'Keep the notebook open'; $('#nb').classList.toggle('pinned', nbPinned); });
$('#nbText').addEventListener('input', e => { const nb = nbData(); nb.tabs[nb.cur].t = e.target.value; $('#nbMiniText').textContent = e.target.value; save(); });
$('#nbName').addEventListener('input', e => { const nb = nbData(); nb.tabs[nb.cur].n = e.target.value; save(); const s = $('#nbTabs .nbt.on span'); if (s) s.textContent = e.target.value || 'Untitled'; $('#nbMiniName').textContent = e.target.value || 'Untitled'; });
$('#nbName').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#nbText').focus(); } });
$('#nbDel').addEventListener('click', () => {
  const nb = nbData(); if (nb.tabs.length < 2) return;
  const gone = nb.tabs[nb.cur].n || 'Untitled'; nb.tabs.splice(nb.cur, 1); nb.cur = Math.max(0, nb.cur - 1); save(); nbSync();
  clearTimeout(hist.t); commitHist(); toast(`Deleted the “${gone}” tab.`, 'Undo', undo);
});
document.addEventListener('pointerdown', e => { if (!nbPinned && !$('#nb').hidden && !e.target.closest('#nb,#nbTab')) nbOpen(false); }, true);

/* ---------- start ---------- */
$('#undoBtn').addEventListener('click', undo);
$('#redoBtn').addEventListener('click', redo);
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const t = e.target; if (t.closest && t.closest('input,textarea,[contenteditable=true],sl-input,sl-textarea')) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
  else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo(); }
});
(async () => {
  await Promise.race([Promise.all(['sl-range', 'sl-radio-group', 'sl-radio-button', 'sl-switch', 'sl-button', 'sl-input', 'sl-dialog', 'sl-tab-group'].map(t => customElements.whenDefined(t))), new Promise(r => setTimeout(r, 4000))]);
  st = SB.getState(GAME);
  if (st.now == null) { location.replace('index.html'); return; }
  SB.loadImages(GAME).then(m => { IMGS = m; if (S) renderCards(); });
  let isBook = false;
  const catP = SB.catalog().then(cat => { const t = cat && cat.titles.find(t => t.id === GAME); picWiki = (t && t.wiki) || null; psnTitle = (t && t.psn) || null; isBook = !!t && t.type === 'book'; });
  try { S = await SB.load(GAME); } catch (e) { document.body.innerHTML = '<p style="padding:40px">Could not load the story data. <a href="index.html">Back</a></p>'; return; }
  catP.then(() => {
    picUI();
    // books: wiki pictures are from adaptations or fan art, so a book board starts without them (Find pictures still works)
    if (isBook && !st.bookPics) { st.bookPics = 1; delete st.autoPics; st.picsTried = true;
      S.chars.forEach(c => { const cu = st.cards[c.id]; if (cu && cu.imgAuto) { delete cu.img; delete cu.imgAuto; } }); save(); renderCards(); picUI(); }
    // wiki stand-in pictures picked up before (an invisible or "unknown" image): drop them so the search can find the real one
    let stale = 0; S.chars.forEach(c => { const cu = st.cards[c.id]; if (cu && cu.imgAuto && PIC_BAD.test(String(cu.img).split('/revision/')[0])) { delete cu.img; delete cu.imgAuto; stale++; } });
    if (stale) { save(); renderCards(); picUI(); }
    if (st.autoPics) { delete st.autoPics; st.picsTried = true; save(); if (picWiki) setTimeout(() => findPictures(true), 800); }
  });
  SB.applyBackground(S);
  // boards saved before every episode had its own step: map the old step index to its episode
  const OLD = { breakingbad: [101,102,103,105,106,107,202,203,205,206,208,209,211,212,213,301,303,306,307,308,311,312,313,401,404,408,410,411,412,413,501,502,503,505,507,508,509,511,513,514,515,516] };
  if (st.nowCh == null && OLD[GAME] && st.now != null && st.lay === 1) st.nowCh = OLD[GAME][Math.min(st.now, OLD[GAME].length - 1)];
  if (st.nowCh != null) st.now = st.nowEnd === false && st.nowOff != null   // older saves have no offset: they were at the chapter's end
    ? Math.min(SB.chapterStart(S, st.nowCh) + st.nowOff, SB.chapterEnd(S, st.nowCh)) : SB.chapterEnd(S, st.nowCh);
  st.now = Math.min(st.now, S.steps.length - 1);
  st.set = Object.assign({}, DEF, st.set || {}); if (st.set.style === 'photo') st.set.style = 'authentic'; /* groups now show as a soft fill by default */ if (!st.set.gv) { if (st.set.grpShow === 'hover') st.set.grpShow = 'fill'; st.set.gv = 1; } st.pos = st.pos || {}; st.cards = st.cards || {}; st.ink = st.ink || []; st.cardInk = st.cardInk || {}; st.notes = st.notes || []; st.order = st.order || [];
  view = st.now;
  buildCards(); syncSettings(); applySettings(); renderTimeline(); nbSync(); flashCap();
  hist.last = snap(st); updHistBtns();
  ro.observe(board); layout();
  document.fonts && document.fonts.ready.then(renderStrings);
  if (st.lay !== 1) { // smarter default: arrange every card you haven't placed yourself
    requestAnimationFrame(() => { const free = visIds(st.now).filter(id => !st.pos[id]);
      if (free.length) Object.assign(st.pos, arrange(free, { spread: 900 }));
      st.lay = 1; renderCards(); hist.last = snap(st); save(); requestAnimationFrame(() => $('#zFit').click()); });
  } else requestAnimationFrame(() => {
    // opened before, but most cards have no place yet (e.g. new chapters): lay those out too, then fit
    const vis = visIds(st.now), free = vis.filter(id => !st.pos[id]);
    // nobody has moved a card by hand yet: the whole board is laid out afresh for where you are now
    if (free.length && !st.touched) { Object.assign(st.pos, arrange(vis, { spread: 900 })); renderCards(); hist.last = snap(st); save(); }
    else if (free.length && free.length >= vis.length / 2) { Object.assign(st.pos, arrange(vis, { spread: 900 })); renderCards(); hist.last = snap(st); save(); }
    else if (free.length) { placeNew(free, st.now); renderCards(); save(); }
    requestAnimationFrame(() => $('#zFit').click());   // the board always opens fitted to its cards
  });
  save();
})();
}
