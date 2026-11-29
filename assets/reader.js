(async () => {
try {
/* Contesting the Screen dossier reader: an index of every campaign dossier (filterable by era, film, status and
   outcome) and a two-pane reader per case (the account with its citations on the left, the cited clipping or source
   text on the right). Adapted from the racial-violence reader (dangerouspress-rvweb assets/reader.js): the desk,
   citations, coverage strip, text shards and finder are that code; the case sections (campaign timeline, linked cases,
   disputed points, coded and audited outcome, status flags) are new. */
const M = await SITE.manifest;
const V = `?v=${M.export_id}`;
const response = await fetch(`data.json${V}`);
if (!response.ok) throw new Error(`HTTP ${response.status}`);
const DATA = await response.json();
const L = DATA.labels, E = DATA.episodes, BYID = Object.fromEntries(E.map(e => [e.id, e]));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const fmt = d => { if (!d) return ""; const [y, m, dd] = d.split("-"); return dd ? `${+dd} ${MONTHS[+m - 1]} ${y}` : m ? `${MONTHS[+m - 1]} ${y}` : y; };
const lab = s => String(s ?? "").replace(/_/g, " ");
const PRESS = {black: "var(--k1)", white: "var(--k0)", naacp_report: "var(--k2)"};
const pcol = p => PRESS[p] || "var(--other)";
let cur = null, active = null;

const chipsHTML = ch => (ch || []).map(([t, c], i) => `<span class="chip ${c}">${i === 0 ? `<b>${esc(t)}</b>` : esc(t)}</span>`).join("");

function cites(ep, ks) {
  const by = ep.by;
  const keys = (ks || []).filter(k => by[k]);
  const num = keys.filter(k => by[k].n).sort((a, b) => by[a].n - by[b].n);
  const rest = keys.filter(k => !by[k].n);
  return num.map(k => `<button class="cite" data-k="${k}" aria-label="Clipping ${by[k].n}">[${by[k].n}]</button>`).join("")
    + rest.map(k => `<button class="cite ext" data-k="${k}" title="${esc(`${by[k].paper}, ${fmt(by[k].date)} (not a numbered clipping)`)}">${esc(k)}</button>`).join("");
}

/* index, with filters */
const F = {era: "", fgroup: "", status: "", outcome: ""};
const cnt = (f, v) => E.filter(e => e[f] === v).length;
function sel(name, label, opts) {
  return `<label>${label}<select data-f="${name}"><option value="">All</option>${opts.map(([v, l]) => `<option value="${esc(v)}"${F[name] === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
}
function keep(e) {
  return (!F.era || e.era === F.era) && (!F.fgroup || e.fgroup === F.fgroup) && (!F.outcome || e.outcome === F.outcome)
    && (!F.status || (F.status === "flagged" ? e.status !== "ok" : e.status === F.status));
}
function renderIndex() {
  routeRequest++;
  cur = null; pager(null);
  const statusKeys = [...new Set(E.map(e => e.status))].sort((a, b) => cnt("status", b) - cnt("status", a));
  const list = E.filter(keep);
  document.getElementById("main").innerHTML = `<section class="index">
  ${M.reader_intro || ""}
  <div class="filters" id="ixf">
   ${sel("era", "Era", Object.entries(L.era).map(([k, l]) => [k, `${l} (${cnt("era", k)})`]))}
   ${sel("fgroup", "Film or play", Object.entries(L.fgroup).map(([k, l]) => [k, `${l} (${cnt("fgroup", k)})`]))}
   ${sel("status", "Status", [["ok", `Counted cases (${cnt("status", "ok")})`], ["flagged", `Flagged (${E.filter(e => e.status !== "ok").length})`]]
      .concat(statusKeys.filter(s => s !== "ok").map(s => [s, `${L.status[s] || s} (${cnt("status", s)})`])))}
   ${sel("outcome", "Final outcome", Object.entries(L.outcome).map(([k, l]) => [k, `${l} (${cnt("outcome", k)})`]))}
   <span class="muted small" role="status">${list.length} of ${E.length} dossiers</span>
  </div>
  ${list.map(ep => `<a class="card" href="#${ep.id}"><p class="eyebrow">${esc([ep.city, ep.state].filter(Boolean).join(", ") || "National")} · ${esc(ep.when)}</p>
    <h3>${esc(ep.title)}</h3><p>${esc(ep.lead)}</p><p class="chips">${chipsHTML(ep.chips)}</p>
    ${ep.of ? `<p class="small muted">Duplicate of ${esc(BYID[ep.of]?.title || ep.of)}</p>` : ""}
    <p class="stats">${ep.n_sources} sources (${ep.n_black} Black press, ${ep.n_white} white press or other) · ${ep.n_clips} clippings</p></a>`).join("")}</section>`;
  document.querySelectorAll("#ixf select").forEach(s => s.addEventListener("change", () => { F[s.dataset.f] = s.value; renderIndex(); }));
}

/* coverage strip: every source by date, Black press and white press in two colours; numbered dots are clippings */
function strip(ep) {
  const ds = ep.sources.map(s => s.date).filter(Boolean).sort();
  if (!ds.length) return "";
  const t0 = Date.parse(ds[0]), t1 = Date.parse(ds[ds.length - 1]), span = Math.max(t1 - t0, 864e5 * 7);
  const week = 864e5 * 7, stack = {};
  let maxh = 0;
  const dots = ep.sources.filter(s => s.date).sort((a, b) => (a.n ? 1 : 0) - (b.n ? 1 : 0)).map(s => {
    const t = Date.parse(s.date), b = Math.floor((t - t0) / Math.max(week, span / 60));
    const h = stack[b] = (stack[b] || 0) + (s.n ? 18 : 10);
    maxh = Math.max(maxh, h);
    const left = ((t - t0) / span) * 100;
    return `<button class="${s.n ? "sel" : ""}" data-k="${s.k}" style="left:calc(${left}% - ${left / 100 * 8}px);bottom:${h - (s.n ? 16 : 8)}px;background:${pcol(s.press)}"
      data-tip="${esc(`${s.paper}, ${fmt(s.date)}, p. ${s.page} · ${s.press} press${s.n ? ` · clipping ${s.n}` : ""}`)}" aria-label="${esc(`${s.paper}, ${fmt(s.date)}`)}">${s.n || ""}</button>`;
  }).join("");
  const axis = [[0, fmt(ds[0])], [100, fmt(ds[ds.length - 1])]];
  return `<div class="timeline"><p class="eyebrow">Coverage · ${ep.sources.length} sources, ${fmt(ds[0])} to ${fmt(ds[ds.length - 1])}</p>
  <div class="tl" style="height:${Math.min(maxh, 400) + 6}px;overflow:hidden">${dots}</div>
  <div class="axis">${axis.map(([p, l]) => `<span style="left:${p}%">${esc(l)}</span>`).join("")}</div>
  <p class="legend"><span><i style="background:${pcol("black")}"></i>Black press</span><span><i style="background:${pcol("white")}"></i>White press</span><span>Numbered dots are the clippings shown</span></p></div>`;
}

const KIND = {action: "Action", decision: "Decision", screening: "Screening"};
function campaignTimeline(ep) {
  const ev = (ep.timeline || []).slice().sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  if (!ev.length) return "";
  return `<h2 id="timeline">Timeline</h2><div class="tablewrap"><table><thead><tr><th>Date</th><th>What</th><th>Detail</th></tr></thead><tbody>
  ${ev.map(e => {
    const what = [KIND[e.kind] || lab(e.kind), lab(e.tactic || e.decision || e.film_status), e.actor || e.gatekeeper_name].filter(Boolean).join(" · ");
    return `<tr><td style="white-space:nowrap">${esc(fmt(e.date))}${e.precision && e.precision !== "day" ? ` <span class="muted small">(${esc(e.precision)})</span>` : ""}</td><td>${esc(what)}</td><td>${esc(e.detail)}${cites(ep, e.cites)}</td></tr>`;
  }).join("")}</tbody></table></div>`;
}

function codedHTML(ep) {
  const c = ep.codes || {}, f = ep.final;
  const row = (k, v) => v == null || v === "" || (Array.isArray(v) && !v.length) ? "" : `<dt>${esc(k)}</dt><dd>${esc(Array.isArray(v) ? v.map(lab).join(", ") : lab(v))}</dd>`;
  let out = `<h2 id="codes">Coded outcome</h2><p class="small muted">The dossier's own codes, written with the account.</p><dl class="facts">
    ${row("Level", c.level)}${row("Film present", c.film_present)}${row("First screening", c.first_screening?.date || "none found")}
    ${row("First contest", c.first_contest)}${row("Tactics", c.tactics)}${row("Actors", c.actor_types)}${row("Gatekeepers", c.gatekeepers)}
    ${row("Outcome (dossier)", L.outcome[c.outcome] || c.outcome)}${row("Initiated by", c.initiated_by)}${row("Durability", c.durability)}
    ${row("Outcome basis", c.outcome_basis)}${row("Evidence runs through", c.outcome_through)}${row("Disorder", c.violence_disorder)}</dl>
    ${c.esposito_check ? `<p class="small"><b>Against Esposito et al. (2023):</b> ${esc(c.esposito_check)}</p>` : ""}`;
  if (!f) return out + `<p class="small muted">No audit of this dossier's outcome yet.</p>`;
  const a = f.audit || {}, l = f.ladder || {}, i = f.initiator || {};
  const ff = l.first_favorable;
  out += `<h2 id="audit">Audited codes</h2><p class="small muted">Final codes from the outcome audit, the decision ladder and the initiator read${f.ruling ? ", overridden by a final ruling on a disputed case" : ""}. Agent audits; no full human review.</p>
   ${f.ruling ? `<div class="verdict"><b>Final ruling</b>${f.ruling.confidence ? ` <span class="muted small">(confidence: ${esc(f.ruling.confidence)})</span>` : ""}<p>${esc(f.ruling.text)}</p></div>` : ""}
   <dl class="facts">
    ${row("Scope", L.scope[a.scope] || a.scope)}${row("Final outcome", L.outcome[l.final_outcome] || l.final_outcome)}${row("Outcome on the record", L.outcome[a.outcome_record] || a.outcome_record)}
    ${row("Claim matches record", a.claim_matches_record)}${row("Evidence strength", L.evidence[a.evidence_strength] || a.evidence_strength)}${row("Audit confidence", a.confidence)}
    ${row("Won a favorable decision", l.any_favorable)}${ff ? row("First favorable decision", `${fmt(ff.date)}, ${lab(ff.body)}, ${lab(ff.type)}`) : ""}
    ${row("After it", l.after_favorable)}${row("Erosion", l.erosion)}${row("Owner or exhibitor sued", l.owner_or_exhibitor_sued == null ? null : (l.owner_or_exhibitor_sued ? "yes" : "no"))}
    ${row("Initiator", L.initiator[i.initiator] || i.initiator)}${row("First objectors", i.first_objectors)}${row("White allies", i.white_allies)}
    ${row("Black groups", i.black_groups)}${row("Stated grounds", i.stated_grounds_of_objectors)}</dl>
   ${ff?.quote ? `<blockquote>${esc(ff.quote)}</blockquote>` : ""}
   ${a.note ? `<p class="small"><b>Outcome audit:</b> ${esc(a.note)}</p>` : ""}${l.note ? `<p class="small"><b>Decision ladder:</b> ${esc(l.note)}</p>` : ""}
   ${i.note ? `<p class="small"><b>Initiator:</b> ${esc(i.note)}</p>` : ""}
   ${(a.problems || []).length ? `<details class="all"><summary>Problems the audit noted (${a.problems.length})</summary><ul class="small">${a.problems.map(p => `<li>${esc(p)}</li>`).join("")}</ul></details>` : ""}`;
  return out;
}

function statusBanner(ep) {
  const s = ep.status;
  if (!s || s.status === "ok") return "";
  const of = s.of ? (BYID[s.of] ? `<a href="#${s.of}">${esc(s.of_title || s.of)}</a>` : esc(s.of)) : "";
  return `<div class="status-banner" role="note"><b>${esc(s.label)}.</b> ${of ? `This dossier duplicates ${of}; that case is the one counted. ` : ""}${s.run ? `The run is dated ${esc(s.run)}. ` : ""}${s.bill_outcome ? `Bill outcome: ${esc(s.bill_outcome)}. ` : ""}${esc(s.note || "")}</div>`;
}

async function renderEpisode(id, key) {
  const entry = BYID[id];
  if (!entry) return renderIndex();
  const request = ++routeRequest;
  cur = null; pager(entry);
  document.getElementById("main").innerHTML = '<p role="status">Loading dossier…</p>';
  let ep;
  try {
    const r = await fetch(`../cases/${encodeURIComponent(id)}.json${V}`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    ep = (await r.json()).reader;
    if (!ep) throw new Error("Dossier missing");
    ep.txUrl = `text/t${String(ep.tx).padStart(2, "0")}.json${V}`;
    ep.by = Object.fromEntries(ep.sources.map(s => [s.k, s]));
  } catch (error) {
    if (request !== routeRequest) return;
    document.getElementById("main").innerHTML = '<p role="alert">Could not load this dossier. <button type="button" id="retry">Try again</button></p>';
    document.getElementById("retry").onclick = () => renderEpisode(id, key);
    return;
  }
  if (request !== routeRequest) return;
  cur = ep; pager(entry);
  const secs = {};
  ep.summary.forEach(s => { ((secs[s.section] ||= {})[s.para || 1] ||= []).push(esc(s.text) + cites(ep, s.cites)); });
  const order = ["lead", "background", "campaign", "screenings", "decisions", "outcome", "afterward", ...Object.keys(secs)];
  let body = "", done = new Set();
  for (const t of order) if (secs[t] && !done.has(t)) {
    done.add(t);
    const paras = Object.keys(secs[t]).sort((a, b) => a - b).map(p => `<p>${secs[t][p].join(" ")}</p>`);
    if (t === "lead") { body += `<div class="lead">${paras.join("")}</div>`; continue; }
    body += `<h2>${esc(L.section[t] ?? lab(t))}</h2>${paras.join("")}`;
  }
  if (!secs.lead) body = `<div class="lead"><p>${esc(ep.short_summary)}</p></div>` + body;
  const leadEnd = body.indexOf("</div>") + 6;
  const info = [["Dates", ep.when], ["Place", [ep.city, ep.state].filter(Boolean).join(", ") || "national"],
    ["1910 county", ep.county ? `${ep.county}${ep.fips ? ` (FIPS ${ep.fips})` : ""}` : ep.level === "state" ? "state-level campaign" : "not assigned"],
    ["Film or play", ep.film], ["Era", L.era[ep.era]], ["Final outcome", L.outcome[ep.outcome] || ep.outcome]];
  const facts = `<dl class="facts">${info.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;
  body = body.slice(0, leadEnd) + facts + strip(ep) + body.slice(leadEnd);
  const linked = ep.linked.length ? `<h2 id="linked">Linked cases</h2><ul class="small">${ep.linked.map(x =>
    `<li><b>${esc(lab(x.relation))}</b>: ${BYID[x.id] ? `<a href="#${x.id}">${esc(x.title || x.id)}</a>` : esc(x.title || x.id)}${x.note ? ` · ${esc(x.note)}` : ""}</li>`).join("")}</ul>` : "";
  const conflicts = ep.conflicts.length ? `<h2 id="conflicts">Disputed points</h2>${ep.conflicts.map(x => `<div class="verdict"><b>${esc(lab(x.field))}</b>
    <ul class="small">${(x.versions || []).map(v => `<li>${esc(v.claim)}${cites(ep, v.cites)}</li>`).join("")}</ul>${x.note ? `<p class="small muted">${esc(x.note)}</p>` : ""}</div>`).join("")}` : "";
  const open = ep.uncovered.length ? `<h2 id="open">What the sources leave open</h2><ul class="small">${ep.uncovered.map(u => `<li>${esc(u)}</li>`).join("")}</ul>` : "";
  const rest = ep.sources.slice().sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const all = `<details class="all"><summary>All ${ep.sources.length} sources</summary><ol class="srclist">
    ${rest.map(s => `<li><span class="n"><button class="cite${s.n ? "" : " ext"}" data-k="${s.k}">${s.n ? `[${s.n}]` : esc(s.k)}</button></span>
      <span class="d"><span class="sw" style="background:${pcol(s.press)}"></span><span class="chip">${esc(lab(s.press))}</span> ${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.paper)}</a>` : esc(s.paper)}, ${fmt(s.date)} · ${esc(s.rel)}</span>
      <span class="d muted">${esc(s.note)}</span></li>`).join("")}</ol></details>`;
  const m = ep.method || {};
  const method = `<p class="small muted">Research: ${m.searches ?? "?"} searches, ${m.opened ?? "?"} texts opened. ${esc(m.notes || "")} Draft dossier: research and write-up by agents, every quote checked by code against the saved text; no full human review.</p>`;
  const clips = ep.sources.filter(s => s.n).sort((a, b) => a.n - b.n);
  document.getElementById("main").innerHTML = `<div class="ep"><article class="article">
    <p class="eyebrow">${esc([ep.city, ep.state].filter(Boolean).join(", ") || "National")} · ${esc(ep.when)}</p>
    <h1 tabindex="-1">${esc(ep.title)}</h1><p class="chips">${chipsHTML(ep.chips)}</p>${statusBanner(ep)}
    <div class="text">${body}</div>${campaignTimeline(ep)}${conflicts}${linked}${codedHTML(ep)}${open}<h2>Sources</h2>${all}${method}
    <p class="small"><a href="../../atlas/#case=${encodeURIComponent(ep.id)}">Show on the map</a></p>
    </article>
    <aside class="desk" aria-label="Clippings"><div class="tabs" role="tablist">${clips.map(s =>
      `<button role="tab" data-k="${s.k}" aria-selected="false" title="${esc(`${s.paper}, ${fmt(s.date)}`)}"><span class="sw" style="background:${pcol(s.press)}"></span>${s.n}</button>`).join("")}</div>
    <div class="clip" id="clip" role="tabpanel"></div></aside></div>`;
  show(key && ep.by[key] ? key : clips[0]?.k || ep.sources[0]?.k, false);
  window.scrollTo(0, 0);
  if (routed) document.querySelector(".article h1")?.focus({preventScroll: true});
}

function claimsFor(ep, k) {
  const out = [];
  ep.summary.forEach(s => { if ((s.cites || []).includes(k)) out.push(s.text); });
  (ep.timeline || []).forEach(e => { if ((e.cites || []).includes(k)) out.push(`${fmt(e.date)}: ${e.detail}`); });
  return out;
}

const TX = {};
function textOf(ep, k) {
  const t = TX[ep.tx];
  return t && !(t instanceof Promise) ? ((t[ep.id] || {})[k] || "") : null;
}
function show(k, scroll = true) {
  const ep = cur; if (!ep || !k) return;
  if (!(ep.tx in TX)) {
    TX[ep.tx] = fetch(ep.txUrl).then(r => r.ok ? r.json() : {}).catch(() => ({}))
      .then(j => { TX[ep.tx] = j; if (cur === ep && active) show(active, false); });
  }
  const s = ep.by[k];
  if (!s) return;
  active = k;
  document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.k === k));
  document.querySelectorAll("button.cite, .tl button").forEach(b => b.classList.toggle("on", b.dataset.k === k));
  const text = textOf(ep, k);
  const pre = `<pre>${esc(text ?? "Loading text…")}</pre>`;
  const ex = s.excerpt ? " Long text: shown in excerpts around the quoted passages." : "";
  let media;
  if (s.img) media = `<figure><img src="${esc(s.img)}" alt="Clipping from the ${esc(s.paper)}, ${fmt(s.date)}, page ${esc(s.page)}"></figure>
    <details><summary>OCR text</summary>${pre}</details>`;
  else if (s.pending) media = `<div class="wtext"><p class="small muted"><span class="chip warn">Clipping pending</span> ${s.press === "white" ? "White-press" : "Library of Congress"} clippings will be cut from the page scan in a later stage. Text as read (${esc(s.label)}); open the page for the scan.${ex}</p>${pre}</div>`;
  else if (s.err) media = `<div class="wtext"><p class="small muted">Clipping unavailable (${esc(s.err)}); text as read below, or open the page.${ex}</p>${pre}</div>`;
  else media = `<div class="wtext"><p class="small muted">Not one of this dossier's numbered clippings: text as read (${esc(s.label)}).${ex}</p>${pre}</div>`;
  const cl = claimsFor(ep, k);
  const link = s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${/dangerouspress\.org/.test(s.url) ? "Full page on Dangerous Press" : /loc\.gov|chronicling/i.test(s.url) ? "Page on Chronicling America" : "Full page"} ↗</a>` : "";
  document.getElementById("clip").innerHTML = `<header><span class="src"><i>${esc(s.paper)}</i>, ${fmt(s.date)}${s.page ? `, p. ${esc(s.page)}` : ""}</span>
    ${s.n ? `<span class="chip">clipping ${s.n}</span>` : `<span class="chip">${esc(s.k)}</span>`}<span class="chip">${esc(lab(s.press))} press</span><span class="chip">${esc(s.rel)}</span>${link}</header>
    <p class="note">${esc(s.note)}</p>${s.quotes.map(q => `<blockquote>${esc(q)}</blockquote>`).join("")}${media}
    ${cl.length ? `<div class="claimlist">Backs ${cl.length} statement${cl.length > 1 ? "s" : ""}:<ul>${cl.slice(0, 8).map(t => `<li>${esc(t)}</li>`).join("")}${cl.length > 8 ? `<li>and ${cl.length - 8} more</li>` : ""}</ul></div>` : ""}`;
  document.getElementById("clip").scrollTop = 0;
  if (scroll && matchMedia("(max-width:980px)").matches) document.querySelector(".desk").scrollIntoView({block: "start"});
}

/* header: prev / n of N / next, and a finder over titles, places and dates (rvweb) */
const label = ep => `${ep.title} · ${[ep.city, ep.state].filter(Boolean).join(", ")} · ${ep.when}`;
document.getElementById("eplist").innerHTML = E.map(ep => `<option value="${esc(label(ep))}"></option>`).join("");
const find = document.getElementById("find");
function jump() {
  const v = find.value.trim().toLowerCase(); if (!v) return;
  const ep = E.find(e => label(e).toLowerCase() === v) || E.find(e => label(e).toLowerCase().includes(v));
  if (ep) { location.hash = ep.id; find.value = ""; find.blur(); }
}
find.addEventListener("change", jump);
find.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) jump(); });
function pager(ep) {
  const el = document.getElementById("pager");
  if (!ep) { el.innerHTML = `${E.length} dossiers`; return; }
  const i = E.findIndex(e => e.id === ep.id), a = E[i - 1], b = E[i + 1];
  el.innerHTML = `<a href="#overview">All dossiers</a>${a ? `<a href="#${a.id}" title="${esc(a.title)}">&larr; Previous</a>` : ""}`
    + `<span>${i + 1} of ${E.length}</span>${b ? `<a href="#${b.id}" title="${esc(b.title)}">Next &rarr;</a>` : ""}`;
}
document.addEventListener("click", e => {
  const b = e.target.closest("button[data-k]");
  if (!b || !cur) return;
  if (cur.by[b.dataset.k]) show(b.dataset.k);
});
const tip = document.getElementById("tip");
document.addEventListener("pointerover", e => {
  const b = e.target.closest("[data-tip]");
  if (!b) return void (tip.hidden = true);
  tip.textContent = b.dataset.tip; tip.hidden = false;
  const r = b.getBoundingClientRect();
  tip.style.left = Math.min(r.left, innerWidth - 300) + "px"; tip.style.top = (r.top - 40) + "px";
});
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (BYID[h]) return renderEpisode(h);
  const m = h.match(/^([a-z0-9.-]+?)-([A-Z]+\d+)$/);
  if (m && BYID[m[1]]) return renderEpisode(m[1], m[2]);
  renderIndex();
}
let routed = false, routeRequest = 0;
addEventListener("hashchange", () => {
  routed = true;
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(route);
  else route();
});
route();

} catch (error) {
console.error(error);
const notice = document.createElement("p");
notice.setAttribute("role", "alert");
notice.textContent = `The page data could not be loaded (${error.message}). Please reload; if it persists, serve this site over HTTP.`;
document.body.prepend(notice);
}
})();
