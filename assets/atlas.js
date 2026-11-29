(async () => {
try {
/* Contesting the Screen atlas: one map of every campaign dossier, each at its 1910 county (state-level campaigns at
   the state), coloured by final outcome; filters for film, era, initiator, status and state; a timeline of the cases
   by year (stage era) and quarter (film era); and a side panel with the case's account and a link to its dossier.
   Adapted from the racial-violence atlas (dangerouspress-rvweb assets/atlas.js): the base map, pan and zoom, tooltip
   and side panel are that code; categories, filters and timeline are new. view.json beside the page says where the
   collection is (root, coll). */
const get = url => fetch(url).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`); return r.json(); });
const V = await fetch("view.json", {cache: "no-cache"}).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status} for view.json`); return r.json(); });
const ROOT = V.root, COLL = V.coll, VER = `?v=${V.export_id}`;
const NS = "http://www.w3.org/2000/svg";
const DATA = await get(`${ROOT}${COLL}/atlas/data.json${VER}`);
const G = await get(`${V.basemaps}basemap-${DATA.basemap}.json`);
const LBL = DATA.labels;
const CATS = [
 {k:"prevented", v:"--o-prevented"}, {k:"stopped_after_showing", v:"--o-stopped"}, {k:"cut", v:"--o-cut"},
 {k:"delayed", v:"--o-delayed"}, {k:"shown_after_reversal", v:"--o-reversal"}, {k:"shown_unchanged", v:"--o-shown"},
 {k:"unknown", v:"--o-unknown"}].map(c => ({...c, label: LBL.outcome[c.k] || c.k}));
const CAT = Object.fromEntries(CATS.map(c => [c.k, c]));
const MON = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const el = (n, a = {}, p) => { const x = document.createElementNS(NS, n); for (const k in a) x.setAttribute(k, a[k]); if (p) p.appendChild(x); return x; };
const states = {AL:"Alabama",AZ:"Arizona",AR:"Arkansas",CA:"California",CO:"Colorado",CT:"Connecticut",DE:"Delaware",DC:"District of Columbia",FL:"Florida",GA:"Georgia",HI:"Hawaii",ID:"Idaho",IL:"Illinois",IN:"Indiana",IA:"Iowa",KS:"Kansas",KY:"Kentucky",LA:"Louisiana",ME:"Maine",MD:"Maryland",MA:"Massachusetts",MI:"Michigan",MN:"Minnesota",MS:"Mississippi",MO:"Missouri",MT:"Montana",NE:"Nebraska",NV:"Nevada",NH:"New Hampshire",NJ:"New Jersey",NM:"New Mexico",NY:"New York",NC:"North Carolina",ND:"North Dakota",OH:"Ohio",OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",RI:"Rhode Island",SC:"South Carolina",SD:"South Dakota",TN:"Tennessee",TX:"Texas",UT:"Utah",VT:"Vermont",VA:"Virginia",WA:"Washington",WV:"West Virginia",WI:"Wisconsin",WY:"Wyoming",US:"United States (national)",CU:"Cuba",ON:"Ontario"};
const flagged = e => e.status !== "ok";

/* dates at the precision the record gives */
function prep(ep) {
  let [yr, m, d] = (ep.date || "").split("-").map(Number);
  if (!m) m = d = undefined;
  const prec = !m ? "year" : d ? "day" : "month";
  const t = Date.UTC(yr || 1900, (m || 1) - 1, d || 1);
  const when = prec === "day" ? `${MON[m - 1]} ${d}, ${yr}` : prec === "month" ? `${MON[m - 1]} ${yr}` : `${yr}`;
  return {...ep, key: ep.dir, t, yr, m, d, prec, cat: CAT[ep.outcome] || CAT.unknown, when,
    place: [ep.city, ep.state && (states[ep.state] && !ep.city ? states[ep.state] : ep.state)].filter(Boolean).join(", ")};
}
const ALL = DATA.episodes.map(prep).sort((a, b) => a.t - b.t);
const E = ALL;

/* controls */
const controls = document.createElement("div");
controls.className = "filters";
const opt = (v, l) => `<option value="${esc(v)}">${esc(l)}</option>`;
const count = (f, v) => E.filter(e => e[f] === v).length;
const statusKeys = [...new Set(E.map(e => e.status))].sort((a, b) => count("status", b) - count("status", a));
const iniKeys = [...new Set(E.map(e => e.initiator).filter(Boolean))].sort((a, b) => count("initiator", b) - count("initiator", a));
controls.innerHTML = `<label class="grow">Search cases<input id="case-search" type="search" placeholder="Place, film or keyword" autocomplete="off"></label>
<label>Film<select id="f-film"><option value="">All films and plays</option>${Object.entries(LBL.fgroup).map(([k, l]) => opt(k, `${l} (${count("fgroup", k)})`)).join("")}</select></label>
<label>Era<select id="f-era"><option value="">Both eras</option>${Object.entries(LBL.era).map(([k, l]) => opt(k, `${l} (${count("era", k)})`)).join("")}</select></label>
<label>Initiator<select id="f-ini"><option value="">Any initiator</option>${iniKeys.map(k => opt(k, `${LBL.initiator[k] || k} (${count("initiator", k)})`)).join("")}<option value="-">Not audited (${E.filter(e => !e.initiator).length})</option></select></label>
<label>Status<select id="f-status"><option value="">All dossiers</option><option value="ok">Counted cases only (${count("status", "ok")})</option><option value="flagged">Flagged only (${E.filter(flagged).length})</option>${statusKeys.filter(s => s !== "ok").map(k => opt(k, `${LBL.status[k] || k} (${count("status", k)})`)).join("")}</select></label>
<label>State<select id="f-state"></select></label>
<button id="clear-filters" type="button">Clear filters</button><span id="filter-count" role="status" aria-live="polite"></span>`;
document.getElementById("legend").before(controls);
const $ = id => controls.querySelector(id);
const search = $("#case-search"), fFilm = $("#f-film"), fEra = $("#f-era"), fIni = $("#f-ini"), fStatus = $("#f-status"), fState = $("#f-state");
const st = [...new Set(E.map(e => e.state).filter(Boolean))].sort((a, b) => (states[a] || a).localeCompare(states[b] || b));
fState.innerHTML = `<option value="">All states</option>` + st.map(s => opt(s, states[s] || s)).join("");
const on = new Set(CATS.map(c => c.k));
let sel = null;
function matches(e) {
  const q = search.value.trim().toLocaleLowerCase();
  const s = fStatus.value;
  return on.has(e.cat.k) && (!fFilm.value || e.fgroup === fFilm.value) && (!fEra.value || e.era === fEra.value)
    && (!fIni.value || (fIni.value === "-" ? !e.initiator : e.initiator === fIni.value))
    && (!s || (s === "flagged" ? flagged(e) : e.status === s)) && (!fState.value || e.state === fState.value)
    && (!q || [e.title, e.city, e.state, states[e.state], e.county, e.film, e.summary].filter(Boolean).join(" ").toLocaleLowerCase().includes(q));
}
[search, fFilm, fEra, fIni, fStatus, fState].forEach(x => x.addEventListener(x === search ? "input" : "change", applyFilter));
function resetFilters() {
  search.value = fFilm.value = fEra.value = fIni.value = fStatus.value = fState.value = "";
  CATS.forEach(c => on.add(c.k));
  leg.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", "true"));
}
$("#clear-filters").onclick = () => { resetFilters(); applyFilter(); };

/* legend: outcome toggles, then the shape key */
const leg = document.getElementById("legend");
CATS.forEach(c => {
  const b = document.createElement("button");
  b.type = "button"; b.setAttribute("aria-pressed", "true");
  b.innerHTML = `<span class="dot" style="background:var(${c.v})"></span>${esc(c.label)} <span class="muted">${E.filter(e => e.cat === c).length}</span>`;
  b.onclick = () => { on.has(c.k) ? on.delete(c.k) : on.add(c.k); b.setAttribute("aria-pressed", on.has(c.k)); applyFilter(); };
  leg.appendChild(b);
});
leg.insertAdjacentHTML("beforeend", `<span class="brk"></span><span class="key"><span class="solid"></span>Counted case</span>
 <span class="key"><span class="ring"></span>Flagged dossier (duplicate, redated, uncontested&hellip;)</span>
 <span class="key"><span class="sq"></span>State-level campaign, at the state</span>`);

/* marks: a circle at the county, a square at the state; filled for counted cases, a ring for flagged dossiers */
function mark(g, e, x, y, r) {
  const col = `var(${e.cat.v})`, solid = !flagged(e);
  if (solid) r += 1.25;
  const a = {fill: solid ? col : "var(--sheet)", stroke: solid ? "none" : col, "stroke-width": solid ? 0 : 2.5, "data-r": r};
  const m = e.loc === "state" ? el("rect", {...a, x: x - r, y: y - r, width: 2 * r, height: 2 * r, "data-cx": x, "data-cy": y}, g)
    : el("circle", {...a, cx: x, cy: y, r}, g);
  return m;
}
function setR(m, r) {
  m.dataset.r = r;
  if (m.tagName === "rect") { const x = +m.dataset.cx, y = +m.dataset.cy; m.setAttribute("x", x - r); m.setAttribute("y", y - r); m.setAttribute("width", 2 * r); m.setAttribute("height", 2 * r); }
  else m.setAttribute("r", r);
}
const growR = (m, f) => { const r = +m.dataset.r * f;
  if (m.tagName === "rect") { const x = +m.dataset.cx, y = +m.dataset.cy; m.setAttribute("x", x - r); m.setAttribute("y", y - r); m.setAttribute("width", 2 * r); m.setAttribute("height", 2 * r); }
  else m.setAttribute("r", r); };
let hooks = new Map();
function wire(g, e) {
  g.classList.add("mk"); g.setAttribute("tabindex", "0"); g.setAttribute("role", "button");
  g.setAttribute("aria-label", `${e.title}, ${e.when}, ${e.place}`);
  g.addEventListener("pointerenter", () => { clearTimeout(tipT); hover(e); anchorTip(g); });
  g.addEventListener("pointerleave", () => hideSoon());
  g.addEventListener("focus", () => { clearTimeout(tipT); hover(e); anchorTip(g); });
  g.addEventListener("blur", () => hover(null));
  g.addEventListener("click", () => openEp(e));
  g.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); openEp(e); } });
  (hooks.get(e.key) || hooks.set(e.key, []).get(e.key)).push(g);
}

/* map (rvweb): base layers once, then the marks */
const W = G.w, H = G.h;
const ms = el("svg", {viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Map of the United States with 1910 county lines and the campaigns"});
const mapEl = document.getElementById("map");
mapEl.appendChild(ms);
const NSS = {"vector-effect": "non-scaling-stroke"};
el("path", {d: G.nation, fill: "var(--land)", stroke: "none"}, ms);
el("path", {d: Object.values(G.counties).join(""), fill: "none", stroke: "var(--county)", "stroke-width": .4, ...NSS}, ms);
el("path", {d: G.states, fill: "none", stroke: "var(--state)", "stroke-width": .8, "stroke-linejoin": "round", ...NSS}, ms);
const hov = el("path", {d: "", fill: "var(--hl)", stroke: "var(--ink)", "stroke-width": 1.2, ...NSS}, ms);
const mg = el("g", {}, ms);

/* pan and zoom (rvweb, unchanged) */
const vb = {x: 0, y: 0, w: W, h: H}, ZMAX = 24;
const zc = document.createElement("div"); zc.className = "zoom";
zc.innerHTML = `<button type="button" aria-label="Zoom in">+</button><button type="button" aria-label="Zoom out">&minus;</button>`
  + `<button type="button" aria-label="Show the whole map" title="Whole map">&#x2922;</button>`;
mapEl.appendChild(zc);
const [zin, zout, zall] = zc.querySelectorAll("button");
function clampV(v) {
  const w = Math.min(W, Math.max(W / ZMAX, v.w)), h = w * H / W;
  return {x: Math.min(W - w, Math.max(0, v.x)), y: Math.min(H - h, Math.max(0, v.y)), w, h};
}
let lastW = W;
function setVB() {
  Object.assign(vb, clampV(vb));
  ms.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  const z = tgt.w < W - .01; mapEl.classList.toggle("zoomed", vb.w < W - .01);
  zout.disabled = zall.disabled = !z; zin.disabled = tgt.w <= W / ZMAX + .01;
  if (Math.abs(vb.w - lastW) > 1e-6) { lastW = vb.w; sizeMarks(); }
}
let tgt = {...vb}, raf = 0;
const still = matchMedia("(prefers-reduced-motion:reduce)");
function frame() {
  raf = 0;
  const a = still.matches ? 1 : .2, dw = tgt.w - vb.w;
  const w = Math.abs(dw) < 1e-3 ? tgt.w : Math.exp(Math.log(vb.w) + (Math.log(tgt.w) - Math.log(vb.w)) * a);
  const lam = Math.abs(dw) < 1e-3 ? a : (w - vb.w) / dw;
  vb.x += (tgt.x - vb.x) * lam; vb.y += (tgt.y - vb.y) * lam; vb.w = w;
  if (Math.abs(tgt.w - vb.w) < .01 && Math.abs(tgt.x - vb.x) < .05 && Math.abs(tgt.y - vb.y) < .05) Object.assign(vb, tgt);
  setVB();
  if (vb.w !== tgt.w || vb.x !== tgt.x || vb.y !== tgt.y) raf = requestAnimationFrame(frame);
}
const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
function jump(v) { tgt = clampV(v); Object.assign(vb, tgt); kick(); }
function toUser(cx, cy, b = vb) { const r = ms.getBoundingClientRect(); return [b.x + (cx - r.left) / r.width * b.w, b.y + (cy - r.top) / r.height * b.h]; }
function zoomAt(f, cx, cy) {
  const r = ms.getBoundingClientRect(), fx = cx == null ? .5 : (cx - r.left) / r.width, fy = cy == null ? .5 : (cy - r.top) / r.height;
  const ux = tgt.x + fx * tgt.w, uy = tgt.y + fy * tgt.h, w = Math.min(W, Math.max(W / ZMAX, tgt.w / f));
  tgt = clampV({x: ux - fx * w, y: uy - fy * (w * H / W), w}); kick();
}
zin.onclick = () => zoomAt(2);
zout.onclick = () => zoomAt(.5);
zall.onclick = () => { tgt = {x: 0, y: 0, w: W, h: H}; kick(); };
ms.addEventListener("wheel", ev => {
  if (!ev.ctrlKey && !ev.metaKey) return;
  ev.preventDefault(); hover(null);
  zoomAt(Math.min(2, Math.max(.5, Math.exp(-ev.deltaY * (ev.deltaMode ? .05 : .006)))), ev.clientX, ev.clientY);
}, {passive: false});
ms.addEventListener("dblclick", ev => { ev.preventDefault(); zoomAt(ev.shiftKey ? .5 : 2, ev.clientX, ev.clientY); });
const ptrs = new Map();
let pan = null, pinch = null, moved = false;
const mid = () => { const p = [...ptrs.values()]; return [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2, Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1])]; };
function startGesture() {
  pan = pinch = null;
  if (ptrs.size === 1) { const [x, y] = [...ptrs.values()][0]; pan = {x, y, vb: {...vb}}; }
  if (ptrs.size === 2) { const [mx, my, d] = mid(); pinch = {d: Math.max(d, 1), vb: {...vb}, u: toUser(mx, my)}; }
}
ms.addEventListener("pointerdown", ev => {
  if (ev.pointerType === "mouse" && ev.button !== 0) return;
  ptrs.set(ev.pointerId, [ev.clientX, ev.clientY]); if (ptrs.size === 1) moved = false; tgt = {...vb}; startGesture();
});
ms.addEventListener("pointermove", ev => {
  if (!ptrs.has(ev.pointerId)) return;
  ptrs.set(ev.pointerId, [ev.clientX, ev.clientY]);
  const r = ms.getBoundingClientRect();
  if (pinch && ptrs.size === 2) {
    const [mx, my, d] = mid(); moved = true; hover(null);
    const w = Math.min(W, Math.max(W / ZMAX, pinch.vb.w * pinch.d / Math.max(d, 1))), h = w * H / W;
    jump({x: pinch.u[0] - (mx - r.left) / r.width * w, y: pinch.u[1] - (my - r.top) / r.height * h, w});
  } else if (pan && ptrs.size === 1) {
    const dx = ev.clientX - pan.x, dy = ev.clientY - pan.y;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    if (!moved) { moved = true; hover(null); ms.classList.add("drag"); ms.setPointerCapture(ev.pointerId); }
    jump({x: pan.vb.x - dx / r.width * pan.vb.w, y: pan.vb.y - dy / r.height * pan.vb.h, w: pan.vb.w});
  }
});
function endPtr(ev) { if (!ptrs.delete(ev.pointerId)) return; ms.classList.remove("drag"); startGesture(); }
ms.addEventListener("pointerup", endPtr); ms.addEventListener("pointercancel", endPtr);
ms.addEventListener("click", ev => { if (moved) { ev.stopPropagation(); ev.preventDefault(); moved = false; } }, true);

/* marks stay a readable, tappable size on small screens and when zoomed */
function sizeMarks() {
  const k = Math.max(1, Math.min(2.6, W / Math.max(1, ms.clientWidth) * 0.55)) * vb.w / W;
  E.forEach(e => { const h = e.mapHit, c = e.mapMark; if (!c) return; const solid = !flagged(e);
    const rr = 4.2 * k + (solid ? 1.1 * Math.min(k, 1.6) : 0);
    h.setAttribute("r", 9 * k); setR(c, rr);
    if (!solid) c.setAttribute("stroke-width", 2.2 * Math.min(k, 1.6)); });
}
addEventListener("resize", sizeMarks);

/* timeline: the stage era by year (1905-1910), the film era by quarter (1915-1917); one dot per case, stacked by
   outcome, then date */
const tlEl = document.getElementById("tl"), tlCap = document.getElementById("tlcap");
const COLS = ["1905", "1906", "1907", "1908", "1910"].map(y => ({short: y, year: y}))
  .concat([1915, 1916, 1917].flatMap(y => [1, 2, 3, 4].map(q => ({short: `Q${q}`, year: q === 1 ? String(y) : ""}))));
function colOf(e) {
  if (e.yr < 1912) return {1905: 0, 1906: 1, 1907: 2, 1908: 3}[e.yr] ?? 4;   /* 1909-1911 fold into the 1910 column */
  const y = Math.min(1917, Math.max(1915, e.yr)), m = e.yr === y ? (e.m || 1) : 1;
  return 5 + (y - 1915) * 4 + Math.floor((m - 1) / 3);
}
function drawTimeline() {
  tlEl.textContent = "";
  const TW = 960, L = 8, R = 8, AW = TW - L - R, DS = 11;
  const NC = COLS.length, GAP = 14, CW = (AW - GAP) / NC;
  const xs = COLS.map((_, c) => L + c * CW + (c >= 5 ? GAP : 0));
  const byC = COLS.map(() => []); E.forEach(e => byC[colOf(e)].push(e));
  const PER = Math.max(1, Math.floor((CW - 6) / DS));
  const catIx = c => CATS.indexOf(c);
  byC.forEach(list => list.sort((a, b) => catIx(a.cat) - catIx(b.cat) || a.t - b.t));
  const nRows = Math.max(1, ...byC.map(list => Math.ceil(list.length / PER)));
  const PADT = 10, base = PADT + nRows * DS + 2, TH = base + 36;
  const ts = el("svg", {viewBox: `0 0 ${TW} ${TH}`, role: "img", "aria-label": "Cases by year and quarter"});
  tlEl.appendChild(ts);
  const label = (x, y, t, size, fill = "var(--muted)") => { const tx = el("text", {x, y, "text-anchor": "middle", fill, "font-size": size}, ts); tx.textContent = t; };
  COLS.forEach((c, i) => {
    el("line", {x1: xs[i], x2: xs[i], y1: PADT - 6, y2: base + 22, stroke: "var(--rule)", "stroke-width": 1}, ts);
    label(xs[i] + CW / 2, base + 15, `${c.short} ${byC[i].length}`, 11);
    if (c.year && i >= 5) label(xs[i] + 2 * CW, base + 30, c.year, 12, "var(--ink)");
  });
  label(xs[2] + CW / 2, base + 30, "Stage era (by year)", 12, "var(--ink)");
  el("line", {x1: L, x2: TW - R, y1: base, y2: base, stroke: "var(--state)", "stroke-width": 1}, ts);
  byC.forEach((list, c) => {
    const x0 = xs[c] + (CW - PER * DS) / 2 + DS / 2;
    list.forEach((e, i) => {
      const x = x0 + (i % PER) * DS, y = base - DS / 2 - 1 - Math.floor(i / PER) * DS, g = el("g", {}, ts);
      el("rect", {x: x - DS / 2, y: y - DS / 2, width: DS, height: DS, fill: "transparent"}, g);
      const solid = !flagged(e), col = `var(${e.cat.v})`;
      el("circle", {cx: x, cy: y, r: solid ? 4.4 : 3.4, "data-r": solid ? 4.4 : 3.4, fill: solid ? col : "var(--sheet)", stroke: solid ? "none" : col, "stroke-width": solid ? 0 : 2}, g);
      wire(g, e); e.tlG = g;
    });
  });
  tlCap.textContent = "Each dot is a dossier, placed by the date its campaign began: the stage era by year, the film era by quarter, stacked by outcome.";
}

/* draw the marks */
const titleEl = document.getElementById("title"), dekEl = document.getElementById("dek");
function draw() {
  hooks = new Map(); mg.textContent = "";
  [...E].filter(e => e.x != null).sort((a, b) => flagged(b) - flagged(a)).forEach(e => {
    const g = el("g", {}, mg); el("circle", {cx: e.x, cy: e.y, r: 9, fill: "transparent"}, g);
    e.mapHit = g.firstChild; e.mapMark = mark(g, e, e.x, e.y, 4.2); wire(g, e); e.mapG = g; e.tlG = null;
  });
  titleEl.textContent = V.title; document.title = V.title;
  dekEl.innerHTML = V.dek || "";
  const nEl = document.getElementById("n"); if (nEl) nEl.textContent = E.length;
  const off = E.filter(e => e.x == null).length, nState = E.filter(e => e.loc === "state").length;
  document.getElementById("mapcap").innerHTML = `County lines as of 1910 (Atlas of Historical County Boundaries). Each case sits at its 1910 county; cases in the same county are spread around it. `
    + `${nState} state-level campaigns sit at their state (squares); ${off} national or outside the lower 48 are listed but not mapped. `
    + `Drag to pan; zoom with the buttons, a double-click, a pinch, or Ctrl/⌘ and the scroll wheel.`;
  drawTimeline(); sizeMarks();
}

/* tooltip and linked highlight (rvweb) */
const tip = document.getElementById("tip");
let tipE = null, tipT = 0, highlighted = null, cur = null;
function hideSoon() { clearTimeout(tipT); tipT = setTimeout(() => hover(null), 350); }
tip.addEventListener("pointerenter", () => clearTimeout(tipT));
tip.addEventListener("pointerleave", () => hideSoon());
tip.addEventListener("click", () => { if (tipE) { const e = tipE; hover(null); openEp(e); } });
function anchorTip(g) { const r = g.getBoundingClientRect(); placeTip(r.right - 4, r.top + r.height / 2 - 12, r); }
function hover(e) {
  tipE = e;
  if (highlighted) (hooks.get(highlighted.key) || []).forEach(g => { const c = g.querySelector("[data-r]"); growR(c, 1); });
  if (e) (hooks.get(e.key) || []).forEach(g => { const c = g.querySelector("[data-r]"); growR(c, 1.5); });
  highlighted = e;
  const selected = e || cur;
  hov.setAttribute("d", selected && G.counties[selected.ahcb] ? G.counties[selected.ahcb] : "");
  if (e && e.mapG) mg.appendChild(e.mapG);
  if (!e) { tip.hidden = true; return; }
  tip.innerHTML = `<b>${esc(e.title)}</b><div class="m">${esc(e.when)} · ${esc(e.place)} · ${esc(e.film)} · ${esc(e.cat.label)}${flagged(e) ? ` · ${esc(LBL.status[e.status] || e.status)}` : ""}</div>${esc(e.summary)}`;
  tip.hidden = false;
}
function placeTip(x, y, r) {
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let l = x + 4, t = y;
  if (l + w > innerWidth - 8) l = (r ? r.left + 4 : x) - w - 4;
  if (t + h > innerHeight - 8) t = innerHeight - h - 8;
  tip.style.left = Math.max(8, l) + "px"; tip.style.top = Math.max(8, t) + "px";
}

/* side panel */
const side = document.getElementById("sidein");
const marks = e => [e.mapG, e.tlG].filter(Boolean);
const caseHash = e => `#case=${encodeURIComponent(e.dir)}`;
const swatch = e => {
  const v = `var(${e.cat.v})`;
  if (e.loc === "state") return flagged(e) ? `<span class="sq" style="border-color:${v}"></span>` : `<span class="sq" style="background:${v};border-color:${v}"></span>`;
  return flagged(e) ? `<span class="ring2" style="border-color:${v}"></span>` : `<span class="dot" style="background:${v}"></span>`;
};
function showList(updateUrl = true) {
  if (cur) marks(cur).forEach(g => g.classList.remove("selected"));
  cur = null; hov.setAttribute("d", "");
  if (updateUrl) history.pushState(null, "", location.pathname + location.search);
  side.innerHTML = `<p class="eyebrow">Campaigns by date</p><h2>${E.length} dossiers, 1905&ndash;1917</h2>
   <p class="cap">Select one to read its account. <a class="more" href="${ROOT}${COLL}/reader/">All dossiers in the reader</a></p><ul class="list" id="list"></ul>`;
  const ul = side.querySelector("#list");
  E.forEach(e => {
    const li = document.createElement("li"); e.listItem = li;
    const dl = e.prec === "day" ? `${MON[e.m - 1].slice(0, 3)} ${e.yr}` : e.prec === "month" ? `${MON[e.m - 1].slice(0, 3)} ${e.yr}` : `${e.yr}`;
    li.innerHTML = `<button type="button">${swatch(e)}<span class="d">${dl}</span><span>${esc(e.title)}<br><span class="d">${esc(e.place)} · ${esc(e.film)}${flagged(e) ? ` · <b>${esc(LBL.status[e.status] || e.status)}</b>` : ""}${e.x == null ? " · not on map" : ""}</span></span></button>`;
    const b = li.firstChild;
    b.onclick = () => openEp(e); b.onmouseenter = () => { clearTimeout(tipT); hover(e); const g = (hooks.get(e.key) || [])[0]; if (g) anchorTip(g); }; b.onmouseleave = () => hideSoon();
    b.onfocus = () => hov.setAttribute("d", G.counties[e.ahcb] || ""); b.onblur = () => hov.setAttribute("d", "");
    ul.appendChild(li);
  });
  const empty = document.createElement("p"); empty.id = "no-results"; empty.className = "cap"; empty.textContent = "No dossiers match these filters."; side.appendChild(empty);
  applyFilter();
}
const chipHTML = ch => (ch || []).map(([t, c], i) => `<span class="chip ${c}">${i === 0 ? `<b>${esc(t)}</b>` : esc(t)}</span>`).join("");
async function openEp(e, updateUrl = true) {
  if (cur) marks(cur).forEach(g => g.classList.remove("selected"));
  cur = e; hover(null);
  marks(e).forEach(g => g.classList.add("selected"));
  if (updateUrl && location.hash !== caseHash(e)) history.pushState(null, "", caseHash(e));
  side.innerHTML = `<button class="back" type="button" id="back">← All dossiers</button><p>Loading account…</p>`;
  side.querySelector("#back").onclick = () => showList();
  if (matchMedia("(max-width:1040px)").matches) document.getElementById("side").scrollIntoView({block: "start"});
  let detail;
  try {
    const response = await fetch(`${ROOT}${COLL}/cases/${encodeURIComponent(e.dir)}.json${VER}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    detail = await response.json();
    if (cur !== e) return;
  } catch (error) {
    if (cur !== e) return;
    side.innerHTML = `<button class="back" type="button" id="back">← All dossiers</button><p role="alert">Could not load this account. Please try again.</p><button type="button" id="retry">Retry</button>`;
    side.querySelector("#back").onclick = () => showList();
    side.querySelector("#retry").onclick = () => openEp(e);
    return;
  }
  const r = detail.reader, s = r.status, f = r.final || {};
  const facts = [["Dates", r.when], ["Place", e.place || "national"], ["1910 county", e.county ? `${e.county}${e.fips && e.fips[0] ? ` (FIPS ${e.fips[0].fips})` : ""}` : (e.loc === "state" ? "state-level campaign" : "not assigned")],
    ["Film or play", r.film], ["Final outcome", e.cat.label], ["Initiator", e.initiator ? (LBL.initiator[e.initiator] || e.initiator) : "not audited"],
    ["Evidence", e.evidence ? (LBL.evidence[e.evidence] || e.evidence) : "not audited"], ["Sources", `${r.sources.length} (${r.n_clips} clippings)`]];
  const banner = s.status !== "ok" ? `<div class="status-banner"><b>${esc(s.label)}.</b> ${s.of ? `Duplicates <a href="#case=${encodeURIComponent(s.of)}">${esc(s.of_title || s.of)}</a>. ` : ""}${s.run ? `Run dated ${esc(s.run)}. ` : ""}${s.bill_outcome ? `Bill: ${esc(s.bill_outcome)}. ` : ""}${esc(s.note || "")}</div>` : "";
  const text = (detail.atlas?.text || []).map(sec => (sec.section === "lead" ? "" : `<h3>${esc(LBL.section?.[sec.section] ?? sec.section)}</h3>`)
    + sec.paras.map(p => `<p>${esc(p)}</p>`).join("")).join("");
  side.innerHTML = `<button class="back" type="button" id="back">← All dossiers</button>
   <p class="eyebrow">${esc(e.film)} · ${esc(LBL.era[e.era])}</p><h2>${esc(e.title)}</h2>
   <p class="chips">${chipHTML(r.chips)}</p>${banner}
   <dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
   ${e.locnote ? `<div class="doubt">${esc(e.locnote)}</div>` : ""}
   ${f.ruling ? `<div class="doubt"><b>Final ruling:</b> ${esc(f.ruling.text)}</div>` : ""}
   ${text}
   <p><a class="more" href="${caseHash(e)}">Link to this case</a></p>
   <p><a class="more" href="${ROOT}${COLL}/reader/#${encodeURIComponent(e.dir)}" target="_blank" rel="noopener">Full dossier with clippings and sources ↗</a></p>`;
  side.querySelector("#back").onclick = () => showList();
  document.getElementById("side").scrollTop = 0;
  if (matchMedia("(max-width:1040px)").matches) document.getElementById("side").scrollIntoView({behavior: still.matches ? "auto" : "smooth", block: "start"});
  else side.querySelector("#back").focus({preventScroll: true});
  hov.setAttribute("d", G.counties[e.ahcb] || "");
}
function applyFilter() {
  let n = 0;
  E.forEach(e => {
    const visible = matches(e); if (visible) n++;
    marks(e).forEach(g => { g.classList.toggle("dim", !visible); g.setAttribute("tabindex", visible ? "0" : "-1"); g.setAttribute("aria-hidden", visible ? "false" : "true"); });
    if (e.listItem) e.listItem.hidden = !visible;
  });
  controls.querySelector("#filter-count").textContent = `${n} of ${E.length} dossiers`;
  const empty = document.getElementById("no-results"); if (empty) empty.hidden = n !== 0;
  if (cur && !matches(cur)) showList();
}
/* #case=<id> */
function route() {
  const id = new URLSearchParams(location.hash.slice(1)).get("case");
  const e = id && E.find(item => item.dir === id);
  if (e) {
    if (!matches(e)) { resetFilters(); applyFilter(); }
    if (!side.querySelector("#list") && !cur) showList(false);
    openEp(e, false);
    if (e.x != null) { const width = W / 3; tgt = clampV({x: e.x - width / 2, y: e.y - (width * H / W) / 2, w: width}); kick(); }
  } else showList(false);
}
addEventListener("popstate", route);
addEventListener("hashchange", route);
draw();
setVB();
route();

} catch (error) {
console.error(error);
const notice = document.createElement("p");
notice.setAttribute("role", "alert");
notice.textContent = `The page data could not be loaded (${error.message}). Please reload; if it persists, serve this site over HTTP.`;
document.body.prepend(notice);
}
})();
