/* X Bookmarks Pro – manager page */
"use strict";

if (typeof browser === "undefined" && typeof chrome !== "undefined") globalThis.browser = chrome;
const B = globalThis.browser || globalThis.chrome;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const t = (k, v) => I18N.t(k, v);
const esc = BM.escapeHtml;
const VERSION = B.runtime.getManifest().version;

/* ───────────────────────── Icons (Material, inline) ───────────────────────── */
const ICONS = {
  search: "M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z",
  close: "M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
  menu: "M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z",
  star: "M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z",
  star_border: "M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z",
  bookmarks: "M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z",
  archive: "M20.54 5.23l-1.39-1.68C18.88 3.21 18.47 3 18 3H6c-.47 0-.88.21-1.16.55L3.46 5.23C3.17 5.57 3 6.02 3 6.5V19c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6.5c0-.48-.17-.93-.46-1.27zM12 17.5L6.5 12H10v-2h4v2h3.5L12 17.5zM5.12 5l.81-1h12l.94 1H5.12z",
  delete: "M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z",
  delete_forever: "M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zm2.46-7.12 1.41-1.41L12 12.59l2.12-2.12 1.41 1.41L13.41 14l2.12 2.12-1.41 1.41L12 15.41l-2.12 2.12-1.41-1.41L10.59 14l-2.13-2.12zM15.5 4l-1-1h-5l-1 1H5v2h14V4z",
  restore: "M13 3c-4.97 0-9 4.03-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42C8.27 19.99 10.51 21 13 21c4.97 0 9-4.03 9-9s-4.03-9-9-9zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z",
  folder: "M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z",
  add: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",
  edit: "M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.9959.9959 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z",
  note: "M3 18h12v-2H3v2zM3 6v2h18V6H3zm0 7h18v-2H3v2z",
  open: "M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z",
  more: "M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z",
  sync: "M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z",
  check: "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
  sort: "M3 18h6v-2H3v2zM3 6v2h18V6H3zm0 7h12v-2H3v2z",
  grid: "M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z",
  list: "M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z",
  compact: "M4 15h16v-2H4v2zm0 4h16v-2H4v2zm0-8h16V9H4v2zm0-6v2h16V5H4z",
  shuffle: "M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z",
  download: "M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z",
  upload: "M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z",
  chart: "M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z",
  settings: "M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z",
  label: "M17.63 5.84C17.27 5.33 16.67 5 16 5L5 5.01C3.9 5.01 3 5.9 3 7v10c0 1.1.9 1.99 2 1.99L16 19c.67 0 1.27-.33 1.63-.84L22 12l-4.37-6.16z",
  link: "M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z",
  copy: "M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z",
  image: "M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z",
  quote: "M6 17h3l2-4V7H5v6h3zm8 0h3l2-4V7h-6v6h3z",
  play: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z",
  chat: "M21.99 4c0-1.1-.89-2-1.99-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14l4 4-.01-18z",
  repeat: "M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z",
  heart: "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z",
  eye: "M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z",
  keyboard: "M20 5H4c-1.1 0-1.99.9-1.99 2L2 17c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-9 3h2v2h-2V8zm0 3h2v2h-2v-2zM8 8h2v2H8V8zm0 3h2v2H8v-2zm-1 2H5v-2h2v2zm0-3H5V8h2v2zm9 7H8v-2h8v2zm0-4h-2v-2h2v2zm0-3h-2V8h2v2zm3 3h-2v-2h2v2zm0-3h-2V8h2v2z",
  calendar: "M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11z",
  verified: "M23 12l-2.44-2.79.34-3.69-3.61-.82-1.89-3.2L12 2.96 8.6 1.5 6.71 4.69 3.1 5.5l.34 3.7L1 12l2.44 2.79-.34 3.7 3.61.82L8.6 22.5l3.4-1.47 3.4 1.46 1.89-3.19 3.61-.82-.34-3.69L23 12zm-12.91 4.72l-3.8-3.81 1.48-1.48 2.32 2.33 5.85-5.87 1.48 1.48-7.33 7.35z",
  lock: "M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z",
  prev: "M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z",
  next: "M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z",
  done_all: "M18 7l-1.41-1.41-6.34 6.34 1.41 1.41L18 7zm4.24-1.41L11.66 16.17 7.48 12l-1.41 1.41L11.66 19l12-12-1.42-1.41zM.41 13.41L6 19l1.41-1.41L1.83 12 .41 13.41z"
};
const icon = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ""}"/></svg>`;
const iconBtn = (n, act, title, cls = "") =>
  `<button class="icon-btn ${cls}" data-act="${act}" title="${esc(title)}" aria-label="${esc(title)}">${icon(n)}</button>`;

/* ───────────────────────── State ───────────────────────── */
const DEFAULT_CFG = { lang: "en", theme: "system", hue: 215, cal: "gregory", view: "grid", sort: "saved", autoSync: false, autoSyncHours: 12 };
const COLORS = ["#d93025", "#f9ab00", "#188038", "#1a73e8", "#8e24aa", "#e8710a", "#00897b", "#c2185b"];
const HUES = [215, 262, 150, 28, 340, 188];
const PAGE = 48;
const DAY = 864e5;

const S = {
  items: new Map(), cols: [], cfg: { ...DEFAULT_CFG }, meta: {},
  view: "all", q: "", chips: new Set(), range: "all",
  sel: new Set(), lastSel: null, limit: PAGE, rendered: 0, kb: -1,
  visible: [], parsed: BM.parseQuery(""), redId: null, nf: null, nfFull: null, df: null, dfFull: null
};

const strip = (o) => { const c = {}; for (const k in o) if (k[0] !== "_") c[k] = o[k]; return c; };

const Store = {
  async load() {
    const all = await B.storage.local.get(null);
    S.items.clear();
    for (const k in all) if (k.startsWith("b:")) S.items.set(k.slice(2), all[k]);
    S.cols = all.cols || [];
    S.cfg = { ...DEFAULT_CFG, ...(all.cfg || {}) };
    S.meta = all.meta || {};
  },
  put(items) {
    const o = {};
    for (const it of items) { S.items.set(it.id, it); o["b:" + it.id] = strip(it); }
    return B.storage.local.set(o);
  },
  del(ids) {
    ids.forEach((id) => S.items.delete(id));
    S.sel = new Set([...S.sel].filter((id) => !ids.includes(id)));
    return B.storage.local.remove(ids.map((id) => "b:" + id));
  },
  setCols(c) { S.cols = c; return B.storage.local.set({ cols: c }); },
  setCfg(p) { S.cfg = { ...S.cfg, ...p }; return B.storage.local.set({ cfg: S.cfg }); }
};

/** Apply a change to items; returns snapshot (for undo). */
async function mutate(ids, fn) {
  const before = ids.map((id) => S.items.get(id)).filter(Boolean);
  const snap = before.map(strip);
  const next = before.map((x) => { const c = strip(x); fn(c); return c; });
  await Store.put(next);
  scheduleRender();
  return snap;
}
const undoable = (label, snap) => snack(label, t("snack_undo"), async () => { await Store.put(snap); scheduleRender(); });

/* ───────────────────────── Theme / i18n ───────────────────────── */
function applyCfg() {
  const c = S.cfg;
  I18N.setLang(c.lang);
  const root = document.documentElement;
  root.lang = c.lang; root.dir = c.lang === "fa" ? "rtl" : "ltr";
  const dark = c.theme === "dark" || (c.theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  const tk = BM.themeTokens(c.hue, dark);
  for (const k in tk) root.style.setProperty("--" + k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase()), tk[k]);
  root.style.colorScheme = dark ? "dark" : "light";
  const loc = c.lang === "fa" ? "fa-IR" : "en-US";
  S.nf = new Intl.NumberFormat(loc, { notation: "compact", maximumFractionDigits: 1 });
  S.nfFull = new Intl.NumberFormat(loc);
  S.df = BM.dateFmt(c.lang, c.cal, { year: "numeric", month: "short", day: "numeric" });
  S.dfFull = BM.dateFmt(c.lang, c.cal, { dateStyle: "full", timeStyle: "short" });
  applyI18n();
  updateViewBtn();
  updateSyncInfo();
}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (S.cfg.theme === "system") { applyCfg(); renderAll(); } });

function applyI18n() {
  $$("[data-i18n]").forEach((e) => { e.textContent = t(e.dataset.i18n); });
  $$("[data-i18n-ph]").forEach((e) => { e.placeholder = t(e.dataset.i18nPh); });
  $$("[data-i18n-title]").forEach((e) => { e.title = t(e.dataset.i18nTitle); e.setAttribute("aria-label", e.title); });
}

function updateSyncInfo() {
  const el = $("#syncInfo");
  el.textContent = S.meta && S.meta.lastSync ? t("sync_last", { t: BM.relTime(S.meta.lastSync, S.cfg.lang) }) : t("sync_never");
}

/* ───────────────────────── Filtering ───────────────────────── */
function baseFilter(it) {
  const v = S.view;
  if (v === "trash") return !!it.trashed;
  if (it.trashed) return false;
  if (v === "all") return S.q ? true : !it.archived;
  if (v === "archived") return !!it.archived;
  if (v === "starred") return !!it.starred;
  if (v.startsWith("col:")) return (it.collections || []).includes(v.slice(4));
  if (v.startsWith("tag:")) return (it.tags || []).includes(v.slice(4));
  return true;
}

function compute() {
  const p = BM.parseQuery(S.q);
  S.chips.forEach((c) => { if (c === "starred") p.is.push("starred"); else p.has.push(c); });
  const ctx = { colByName: new Map(S.cols.map((c) => [BM.norm(c.name), c.id])) };
  const cutoff = S.range === "all" ? 0 : Date.now() - Number(S.range) * DAY;
  const list = [];
  for (const it of S.items.values()) {
    if (!baseFilter(it)) continue;
    if (cutoff && !(it.time && Date.parse(it.time) >= cutoff)) continue;
    if (!BM.matches(it, p, ctx)) continue;
    list.push(it);
  }
  BM.sortItems(list, S.cfg.sort);
  S.visible = list; S.parsed = p;
  return list;
}

/* ───────────────────────── Rendering ───────────────────────── */
let renderQueued = false;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; renderAll(); });
}
function renderAll() {
  S.sel = new Set([...S.sel].filter((id) => S.items.has(id)));
  renderChrome(); renderChips(); renderContent(); renderBulk();
  if (S.redId && $("#dlg").open) { const it = S.items.get(S.redId); if (it) $("#dlg .dbody").innerHTML = cardHTML(it); }
}

function renderChrome() {
  let all = 0, starred = 0, arch = 0, trash = 0;
  const colCount = new Map(), tagCount = new Map();
  for (const it of S.items.values()) {
    if (it.trashed) { trash++; continue; }
    if (it.archived) arch++; else all++;
    if (it.starred) starred++;
    for (const c of it.collections || []) colCount.set(c, (colCount.get(c) || 0) + 1);
    for (const tg of it.tags || []) tagCount.set(tg, (tagCount.get(tg) || 0) + 1);
  }
  const nfmt = (n) => (n ? S.nfFull.format(n) : "");
  $("#c-all").textContent = nfmt(all); $("#c-starred").textContent = nfmt(starred);
  $("#c-archived").textContent = nfmt(arch); $("#c-trash").textContent = nfmt(trash);
  $$("#drawer [data-view]").forEach((el) => el.classList.toggle("active", el.dataset.view === S.view));

  $("#colList").innerHTML = S.cols.map((c) =>
    `<a class="nav-item ${S.view === "col:" + c.id ? "active" : ""}" data-view="col:${esc(c.id)}" tabindex="0">
       <i class="dot big" style="background:${esc(c.color)}"></i><span class="lbl">${esc(c.name)}</span>
       <em class="count">${S.nfFull.format(colCount.get(c.id) || 0)}</em>
       ${iconBtn("edit", "editcol", t("col_edit"), "sm edit").replace('data-act="editcol"', `data-act="editcol" data-id="${esc(c.id)}"`)}
     </a>`).join("");

  const tags = [...tagCount.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 40);
  $("#tagList").innerHTML = tags.map(([tg, n]) =>
    `<button class="chip tiny tag ${S.view === "tag:" + tg ? "on" : ""}" data-view="tag:${esc(tg)}">#${esc(tg)} <small>${S.nfFull.format(n)}</small></button>`).join("");
}

function renderChips() {
  const box = $("#chips");
  const hide = S.view === "stats" || S.view === "settings";
  box.hidden = hide;
  if (hide) return;
  const defs = [["media", "image", "chip_media"], ["video", "play", "chip_video"], ["link", "link", "chip_link"], ["note", "note", "chip_note"], ["starred", "star", "chip_starred"]];
  const rangeKey = { all: "range_all", 7: "range_7", 30: "range_30", 365: "range_365" }[S.range];
  box.innerHTML = defs.map(([k, ic, lb]) =>
    `<button class="chip ${S.chips.has(k) ? "on" : ""}" data-act="chip" data-chip="${k}">${icon(S.chips.has(k) ? "check" : ic)}${t(lb)}</button>`).join("") +
    `<button class="chip ${S.range !== "all" ? "on" : ""}" data-act="range">${icon("calendar")}${t(rangeKey)}</button>`;
}

const viewTitle = () => {
  const v = S.view;
  if (v.startsWith("col:")) { const c = S.cols.find((x) => x.id === v.slice(4)); return c ? c.name : ""; }
  if (v.startsWith("tag:")) return "#" + v.slice(4);
  return t("nav_" + v);
};

function renderContent() {
  const el = $("#content");
  if (S.view === "stats") return renderStats(el);
  if (S.view === "settings") return renderSettings(el);

  const list = compute();
  const filtering = S.q || S.chips.size || S.range !== "all";
  let html = "";

  if (!S.items.size) {
    html = `<div class="onb"><h3>${t("onb_title")}</h3><ol><li>${t("onb_1")}</li><li>${t("onb_2")}</li><li>${t("onb_3")}</li></ol>
      <button class="btn filled" data-act="sync">${icon("sync")}${t("onb_btn")}</button></div>`;
    el.innerHTML = html; S.rendered = 0; return;
  }

  html += `<div class="viewhead"><h2>${esc(viewTitle())}</h2><span class="sub">${S.nfFull.format(list.length)}</span><span class="grow"></span>`;
  if (S.view === "trash") {
    html += `<span class="sub">${t("trash_note")}</span>`;
    if (list.length) html += `<button class="btn text danger" data-act="emptytrash">${icon("delete_forever")}${t("menu_empty_trash")}</button>`;
  }
  if (S.view.startsWith("col:")) html += `<button class="btn text" data-act="editcol" data-id="${esc(S.view.slice(4))}">${icon("edit")}${t("col_edit")}</button>`;
  if (list.length) html += `<button class="btn text" data-act="selall">${icon("done_all")}${t("bulk_all")}</button>`;
  html += `</div>`;

  if (!list.length) {
    const msg = filtering ? [t("empty_search_title"), t("empty_search_text")]
      : S.view === "trash" ? [t("empty_trash"), ""] : S.view === "archived" ? [t("empty_archive"), ""] : [t("empty_title"), t("empty_text")];
    html += `<div class="empty">${icon("bookmarks")}<h3>${msg[0]}</h3><p>${msg[1]}</p></div>`;
    el.innerHTML = html; S.rendered = 0; return;
  }

  html += `<div id="cards" class="v-${S.cfg.view}">${list.slice(0, S.limit).map(cardHTML).join("")}</div><div id="sentinel" style="height:1px"></div>`;
  el.innerHTML = html;
  S.rendered = Math.min(list.length, S.limit);
  observeSentinel();
  markKb();
}

let io = null;
function observeSentinel() {
  if (io) io.disconnect();
  const s = $("#sentinel");
  if (!s || S.rendered >= S.visible.length) { if (s) s.remove(); return; }
  io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { S.limit += PAGE; appendMore(); } }, { rootMargin: "900px" });
  io.observe(s);
}
function appendMore() {
  const end = Math.min(S.visible.length, S.limit);
  if (end <= S.rendered) return;
  const html = S.visible.slice(S.rendered, end).map(cardHTML).join("");
  const box = $("#cards"); if (!box) return;
  box.insertAdjacentHTML("beforeend", html);
  S.rendered = end;
  if (end >= S.visible.length) { const s = $("#sentinel"); if (s) s.remove(); if (io) io.disconnect(); }
}

/* ───────── Media + quoted post rendering ───────── */
const vidLink = (url, poster) =>
  `<a class="vid" href="${esc(url || "#")}" target="_blank" rel="noopener">${poster ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(poster)}" alt="">` : `<div style="height:160px"></div>`}<span class="play">${icon("play")}</span></a>`;

/* Real, playable video when we captured the file URL; otherwise the poster that opens the post on X. */
function videoHTML(v, poster, url) {
  if (v && v.src) {
    const ratio = v.ratio > 0 ? `aspect-ratio:${v.ratio};` : "";
    return `<div class="vidbox${v.gif ? " gif" : ""}" style="${ratio}" data-url="${esc(url || "")}" data-poster="${esc(poster || v.poster || "")}">` +
      `<video controls ${v.gif ? "loop muted " : ""}preload="none" playsinline poster="${esc(poster || v.poster || "")}" src="${esc(v.src)}"></video>${v.gif ? '<span class="gifb">GIF</span>' : ""}</div>`;
  }
  return vidLink(url, poster);
}

function mediaHTML(it) {
  let out = "";
  if (it.media && it.media.length) {
    const imgs = it.media.slice(0, 4).map((s, i) =>
      `<button class="m" data-act="img" data-i="${i}"><img loading="lazy" referrerpolicy="no-referrer" src="${esc(s)}" alt=""></button>`).join("");
    out += `<div class="media m${Math.min(it.media.length, 4)}">${imgs}</div>`;
  }
  if (it.video || it.hasVideo) out += videoHTML(it.video, it.poster, it.url);
  return out;
}

function quoteHTML(q, terms) {
  if (!q) return "";
  const url = q.url || "";
  if (q.unavailable) {
    return `<div class="quote unavail" ${url ? `data-act="openq" data-url="${esc(url)}"` : ""}>${icon("quote")}<span>${esc(t("q_unavailable"))}${q.handle ? ` · @${esc(q.handle)}` : ""}</span></div>`;
  }
  const av = q.avatar ? `<img class="av sm" src="${esc(q.avatar)}" alt="${esc((q.name || "?")[0])}" loading="lazy" referrerpolicy="no-referrer">` : `<span class="av sm ph">${esc((q.name || q.handle || "?")[0])}</span>`;
  const date = q.time ? S.df.format(new Date(q.time)) : "";
  let qm = "";
  if (q.media && q.media.length) qm = `<div class="qmedia">${q.media.slice(0, 2).map((s) => `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(s)}" alt="">`).join("")}</div>`;
  else if (q.video && q.video.src) qm = videoHTML(q.video, q.poster, url);
  else if (q.hasVideo) qm = vidLink(url, q.poster);
  return `<div class="quote" ${url ? `data-act="openq" data-url="${esc(url)}"` : ""}>
    <div class="q-label">${icon("quote")}<span>${esc(t("q_label"))}</span></div>
    <div class="q-head">${av}<b>${esc(q.name || q.handle || "")}${q.verified ? ` <span class="ver">${icon("verified").replace('class="i ', 'style="width:14px;height:14px" class="i ')}</span>` : ""}</b>${q.handle ? `<span class="q-h">@${esc(q.handle)}</span>` : ""}${date ? `<span class="q-d">${esc(date)}</span>` : ""}</div>
    ${q.text ? `<div class="q-text" dir="auto">${BM.linkify(q.text, terms)}</div>` : ""}
    ${qm}
  </div>`;
}

function cardHTML(it) {
  const terms = S.parsed ? S.parsed.raw : [];
  const trashed = !!it.trashed;
  const sel = S.sel.has(it.id);
  const cols = (it.collections || []).map((id) => S.cols.find((c) => c.id === id)).filter(Boolean);

  const media = mediaHTML(it) + quoteHTML(it.quoted, terms);

  const st = it.stats || {};
  const stats = [["chat", st.replies], ["repeat", st.reposts], ["heart", st.likes], ["eye", st.views]]
    .filter(([, n]) => n > 0).map(([ic, n]) => `<span>${icon(ic)}${S.nf.format(n)}</span>`).join("");

  const meta = [
    ...(it.xRemoved ? [`<span class="chip tiny warn">${t("x_removed")}</span>`] : []),
    ...cols.map((c) => `<span class="chip tiny" data-act="goto" data-view="col:${esc(c.id)}" style="cursor:pointer"><i class="dot" style="background:${esc(c.color)};width:8px;height:8px"></i>${esc(c.name)}</span>`),
    ...(it.tags || []).map((tg) => `<span class="chip tiny tag" data-act="goto" data-view="tag:${esc(tg)}" style="cursor:pointer">#${esc(tg)}</span>`)
  ].join("");

  const dateStr = it.time ? S.df.format(new Date(it.time)) : "";
  const dateTitle = it.time ? S.dfFull.format(new Date(it.time)) : "";
  const avatar = it.avatar
    ? `<img class="av" src="${esc(it.avatar)}" alt="${esc((it.name || "?")[0])}" loading="lazy" referrerpolicy="no-referrer">`
    : `<span class="av ph">${esc((it.name || it.handle || "?")[0])}</span>`;

  const foot = trashed
    ? iconBtn("restore", "restore", t("act_restore")) + iconBtn("delete_forever", "purge", t("act_delete_forever"))
    : iconBtn(it.starred ? "star" : "star_border", "star", t(it.starred ? "act_unstar" : "act_star"), "star" + (it.starred ? " on" : "")) +
      iconBtn("folder", "cols", t("act_collections"), "opt" + (cols.length ? " on" : "")) +
      iconBtn("note", "note", t("act_note"), "opt" + (it.note ? " on" : "")) +
      iconBtn("open", "open", t("act_open"), "opt") +
      iconBtn("more", "more", t("act_more"));

  return `<article class="card ${sel ? "sel" : ""}" data-id="${esc(it.id)}">
    <button class="sel-box" data-act="sel" aria-label="${esc(t("act_select"))}">${icon("check")}</button>
    <div class="c-head">${avatar}
      <div class="c-who"><b>${esc(it.name || it.handle)}${it.verified ? ` <span class="ver">${icon("verified").replace('class="i ', 'style="width:15px;height:15px" class="i ')}</span>` : ""}</b><span>@${esc(it.handle)}</span></div>
      <span class="c-date" title="${esc(dateTitle)}">${esc(dateStr)}</span>
    </div>
    <div class="c-text" dir="auto">${BM.linkify(it.text || "", terms)}</div>
    ${media}
    ${it.note ? `<div class="note">${icon("note")}<span>${esc(it.note)}</span></div>` : ""}
    ${meta ? `<div class="c-meta">${meta}</div>` : ""}
    <div class="c-foot"><div class="c-stats">${stats}</div>${foot}</div>
  </article>`;
}

/* ───────────────────────── Stats ───────────────────────── */
function renderStats(el) {
  const items = [...S.items.values()].filter((i) => !i.trashed);
  if (!items.length) { el.innerHTML = `<div class="empty">${icon("chart")}<h3>${t("stats_none")}</h3></div>`; return; }
  const st = BM.computeStats(items);
  const now = new Date();
  const months = [];
  for (let i = 11; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 15); months.push({ key: d.toISOString().slice(0, 7), d }); }
  const mf = BM.dateFmt(S.cfg.lang, S.cfg.cal, { month: "short" });
  const vals = months.map((m) => st.months.get(m.key) || 0);
  const max = Math.max(1, ...vals);
  const bars = months.map((m, i) => `<div class="b" title="${vals[i]}"><span>${vals[i] || ""}</span><i style="height:${Math.round((vals[i] / max) * 130)}px"></i><span>${esc(mf.format(m.d))}</span></div>`).join("");

  const authors = [...st.authors.values()].sort((a, b) => b.n - a.n).slice(0, 8);
  const amax = authors.length ? authors[0].n : 1;
  const ahtml = authors.map((a) => `<div class="r" data-act="q" data-q="from:${esc(a.handle)}">
      ${a.avatar ? `<img class="av" src="${esc(a.avatar)}" alt="" referrerpolicy="no-referrer">` : `<span class="av ph">${esc((a.name || "?")[0])}</span>`}
      <div class="nm"><b>${esc(a.name || a.handle)}</b><div class="bar"><i style="width:${Math.round((a.n / amax) * 100)}%"></i></div></div><span>${S.nfFull.format(a.n)}</span></div>`).join("");

  const cloud = (map, prefix, limit) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit)
    .map(([k, n]) => `<button class="chip" data-act="q" data-q="${prefix}${esc(k)}">${prefix}${esc(k)} <small>${S.nfFull.format(n)}</small></button>`).join("");

  const tile = (n, lb) => `<div class="tile"><b>${S.nfFull.format(n)}</b>${t(lb)}</div>`;
  el.innerHTML = `<div class="viewhead"><h2>${t("nav_stats")}</h2></div>
    <div class="tiles">${tile(st.total, "stats_total")}${tile(st.starred, "stats_starred")}${tile(st.withMedia, "stats_media")}${tile(st.withNotes, "stats_notes")}</div>
    <div class="panel"><h4>${t("stats_monthly")}</h4><div class="bars">${bars}</div></div>
    <div class="panels">
      <div class="panel"><h4>${t("stats_authors")}</h4><div class="rank">${ahtml}</div></div>
      <div class="panel"><h4>${t("stats_hashtags")}</h4><div class="cloud">${cloud(st.hashtags, "#", 24) || t("stats_none")}</div>
        <h4 style="margin-top:24px">${t("stats_tags")}</h4><div class="cloud">${cloud(st.tags, "tag:", 24) || t("stats_none")}</div></div>
    </div>`;
}

/* ───────────────────────── Settings ───────────────────────── */
function renderSettings(el) {
  const c = S.cfg;
  const seg = (key, opts) => `<div class="seg" role="group">${opts.map(([v, lb, ic]) =>
    `<button class="${String(c[key]) === String(v) ? "on" : ""}" data-set="${key}" data-val="${v}">${c[key] === v ? icon("check") : ic ? icon(ic) : ""}${lb}</button>`).join("")}</div>`;
  const sw = HUES.map((h) => `<button class="swatch ${c.hue === h ? "on" : ""}" data-set="hue" data-val="${h}" style="background:${BM.themeTokens(h, false).primary}" aria-label="${h}">${c.hue === h ? icon("check") : ""}</button>`).join("");

  el.innerHTML = `<div class="viewhead"><h2>${t("nav_settings")}</h2></div>
  <div class="setgrid">
    <div class="panel"><h4>${t("set_appearance")}</h4>
      <div class="set-row"><span>${t("set_language")}</span>${seg("lang", [["fa", "فارسی"], ["en", "English"]])}</div>
      <div class="set-row"><span>${t("set_theme")}</span>${seg("theme", [["system", t("theme_system")], ["light", t("theme_light")], ["dark", t("theme_dark")]])}</div>
      <div class="set-row"><span>${t("set_accent")}</span><div class="swatches">${sw}</div></div>
      <div class="set-row"><span>${t("set_calendar")}</span>${seg("cal", [["persian", t("cal_persian")], ["gregory", t("cal_gregory")]])}</div>
      <div class="set-row"><span>${t("set_view")}</span>${seg("view", [["grid", t("view_grid"), "grid"], ["list", t("view_list"), "list"], ["compact", t("view_compact"), "compact"]])}</div>
    </div>
    <div class="panel"><h4>${t("sync")}</h4>
      <label class="set-row sw-row"><span class="grow"><b>${t("set_autosync")}</b><small>${t("set_autosync_desc")}</small></span>
        <span class="switch"><input type="checkbox" data-cfgbool="autoSync" ${c.autoSync ? "checked" : ""}><span class="track"></span><span class="thumb">${icon("check")}</span></span></label>
      <div class="set-row" ${c.autoSync ? "" : 'style="opacity:.45;pointer-events:none"'}><span>${t("set_every")}</span>${seg("autoSyncHours", [[6, t("every_6")], [12, t("every_12")], [24, t("every_24")]])}</div>
      <div class="set-row"><span>${S.meta && S.meta.lastSync ? t("sync_last", { t: BM.relTime(S.meta.lastSync, S.cfg.lang) }) : t("sync_never")}</span><button class="btn tonal" data-act="sync">${icon("sync")}${t("sync_quick")}</button></div>
    </div>
    <div class="panel"><h4>${t("set_data")}</h4>
      <div class="set-row"><span>${t("menu_export_all")}</span><span style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn tonal" data-exp="all:json">${icon("download")}JSON</button>
        <button class="btn tonal" data-exp="all:csv">${icon("download")}CSV</button>
        <button class="btn tonal" data-exp="all:md">${icon("download")}Markdown</button></span></div>
      <div class="set-row"><span>${t("menu_import")}</span><button class="btn outlined" data-act="import">${icon("upload")}JSON</button></div>
      <div class="set-row"><span>${t("menu_shortcuts")}</span><button class="btn outlined" data-act="help">${icon("keyboard")}?</button></div>
      <div class="set-row"><span style="color:var(--error)">${t("set_wipe")}</span><button class="btn text danger" data-act="wipe">${icon("delete_forever")}${t("dlg_delete")}</button></div>
    </div>
    <div class="privacy">${icon("lock")}<div><b>${t("set_privacy_title")}</b><br>${t("set_privacy_text")}</div></div>
    <div class="sub" style="color:var(--on-surface-variant)">${t("set_about", { v: VERSION })}</div>
  </div>`;
}

/* ───────────────────────── Bulk bar ───────────────────────── */
function selectedIds() { return [...S.sel].filter((id) => S.items.has(id)); }
function renderBulk() {
  const n = S.sel.size, b = $("#bulk");
  document.body.classList.toggle("selecting", n > 0);
  b.classList.toggle("on", n > 0);
  if (!n) return;
  const btn = (a, ic, lb, cls = "tonal") => `<button class="btn ${cls}" data-bact="${a}">${icon(ic)}${lb}</button>`;
  b.innerHTML = `<button class="icon-btn" data-bact="clear" title="${esc(t("bulk_clear"))}">${icon("close")}</button><span class="cnt">${t("sel_count", { n: S.nfFull.format(n) })}</span>` +
    (S.view === "trash"
      ? btn("restore", "restore", t("bulk_restore")) + btn("purge", "delete_forever", t("act_delete_forever"), "text danger")
      : btn("cols", "folder", t("bulk_collection")) + btn("tag", "label", t("bulk_tag")) + btn("star", "star", t("bulk_star")) +
        btn("archive", "archive", t("bulk_archive")) + btn("export", "download", t("bulk_export")) + btn("trash", "delete", t("bulk_trash"), "text danger"));
}

function refreshSelectionUI() {
  $$(".card").forEach((c) => c.classList.toggle("sel", S.sel.has(c.dataset.id)));
  renderBulk();
}
function toggleSel(id, range) {
  if (range && S.lastSel) {
    const ids = S.visible.map((x) => x.id);
    const a = ids.indexOf(S.lastSel), b = ids.indexOf(id);
    if (a > -1 && b > -1) for (let i = Math.min(a, b); i <= Math.max(a, b); i++) S.sel.add(ids[i]);
  } else if (S.sel.has(id)) S.sel.delete(id); else S.sel.add(id);
  S.lastSel = id;
  refreshSelectionUI();
}

/* ───────────────────────── Snackbar / menus / dialogs ───────────────────────── */
let snackTimer;
function snack(text, actLabel, onAct, ms = 5000) {
  const s = $("#snack");
  $("#snackText").textContent = text;
  const b = $("#snackAct");
  b.hidden = !actLabel; b.textContent = actLabel || "";
  b.onclick = () => { s.classList.remove("on"); onAct && onAct(); };
  s.classList.add("on");
  clearTimeout(snackTimer);
  snackTimer = setTimeout(() => s.classList.remove("on"), ms);
}

let menuEl = null;
function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
function openMenu(anchor, entries) {
  closeMenu();
  const m = document.createElement("div");
  m.className = "menu"; m.setAttribute("role", "menu");
  m.innerHTML = entries.map((e, i) => {
    if (e.divider) return "<hr>";
    if (e.header) return `<div class="mh">${esc(e.header)}</div>`;
    const lead = e.check !== undefined ? `<span class="ck">${e.check ? icon("check") : ""}</span>`
      : e.color ? `<span class="ck"><i class="dot" style="background:${esc(e.color)}"></i></span>`
      : e.icon ? icon(e.icon) : `<span class="ck"></span>`;
    const lead2 = e.check !== undefined && e.color ? `<i class="dot" style="background:${esc(e.color)}"></i>` : "";
    return `<button class="mi ${e.danger ? "danger" : ""}" data-i="${i}">${lead}${lead2}<span>${esc(e.label)}</span></button>`;
  }).join("");
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
  const rtl = document.documentElement.dir === "rtl";
  let left = rtl ? r.right - mw : r.left;
  left = Math.max(8, Math.min(left, innerWidth - mw - 8));
  let top = r.bottom + 4;
  if (top + mh > innerHeight - 8) top = Math.max(8, r.top - mh - 4);
  m.style.left = left + "px"; m.style.top = top + "px";
  m.addEventListener("click", (ev) => {
    const b = ev.target.closest(".mi"); if (!b) return;
    const e = entries[+b.dataset.i];
    e.onClick && e.onClick(e);
    if (e.keepOpen) {
      e.check = !e.check;
      const ck = $(".ck", b); if (ck && e.check !== undefined) ck.innerHTML = e.check ? icon("check") : "";
    } else closeMenu();
  });
  menuEl = m;
}
document.addEventListener("pointerdown", (e) => { if (menuEl && !menuEl.contains(e.target) && !e.target.closest("[data-keepmenu]")) closeMenu(); }, true);
window.addEventListener("scroll", () => closeMenu(), { passive: true });
window.addEventListener("resize", () => closeMenu());

const dlg = $("#dlg");
dlg.addEventListener("close", () => { S.redId = null; });
function openDialog({ title, body, actions, wide, onOpen }) {
  closeMenu();
  dlg.className = wide ? "wide" : "";
  dlg.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><div class="dbody">${body}</div><div class="dact"></div></form>`;
  $("form", dlg).addEventListener("submit", (e) => e.preventDefault());
  const box = $(".dact", dlg);
  for (const a of actions) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn " + (a.primary ? "filled" : "text") + (a.danger ? " danger" : "");
    b.textContent = a.label;
    b.addEventListener("click", async () => { const r = a.onClick ? await a.onClick() : undefined; if (r !== false) dlg.close(); });
    box.appendChild(b);
  }
  if (!dlg.open) dlg.showModal();
  onOpen && onOpen(dlg);
}
function confirmDlg({ title, text, ok, danger = true }) {
  return new Promise((res) => {
    openDialog({
      title, body: `<p style="margin:0;line-height:22px">${esc(text)}</p>`,
      actions: [{ label: t("dlg_cancel"), onClick: () => res(false) }, { label: ok, primary: true, danger, onClick: () => res(true) }]
    });
    dlg.addEventListener("close", () => res(false), { once: true });
  });
}
function promptDlg({ title, label, value = "", ok }) {
  return new Promise((res) => {
    const submit = () => { const v = $("#pIn").value.trim(); if (!v) return false; res(v); };
    openDialog({
      title, body: `<label class="lbl" for="pIn">${esc(label)}</label><input class="field" id="pIn" value="${esc(value)}" autocomplete="off">`,
      actions: [{ label: t("dlg_cancel"), onClick: () => res(null) }, { label: ok, primary: true, onClick: submit }],
      onOpen: () => { const i = $("#pIn"); i.focus(); i.select(); i.addEventListener("keydown", (e) => { if (e.key === "Enter") { if (submit() !== false) dlg.close(); } }); }
    });
    dlg.addEventListener("close", () => res(null), { once: true });
  });
}

/* ───────────────────────── Note / tags / collections dialogs ───────────────────────── */
function allTagCounts() {
  const m = new Map();
  for (const it of S.items.values()) if (!it.trashed) for (const tg of it.tags || []) m.set(tg, (m.get(tg) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
}

function noteDialog(id) {
  const it = S.items.get(id); if (!it) return;
  let tags = [...(it.tags || [])];
  const colSel = new Set(it.collections || []);

  const addTag = (v, silent) => {
    v = v.trim().replace(/^#/, "").replace(/\s+/g, "_").slice(0, 40);
    if (v && !tags.some((x) => x.toLowerCase() === v.toLowerCase())) tags.push(v);
    if (!silent) renderTags(true);
  };
  const renderTags = (focus) => {
    const tb = $("#nTags"), sg = $("#nSugg");
    tb.innerHTML = tags.map((x, i) => `<span class="chip tag">#${esc(x)}<button type="button" data-rm="${i}" aria-label="remove">${icon("close")}</button></span>`).join("") +
      `<input id="nTin" placeholder="${esc(t("tags_ph"))}" autocomplete="off">`;
    const sug = allTagCounts().filter((x) => !tags.includes(x)).slice(0, 12);
    sg.innerHTML = sug.map((x) => `<button type="button" class="chip" data-add="${esc(x)}">#${esc(x)}</button>`).join("");
    if (focus) $("#nTin").focus();
  };
  const renderCols = () => {
    $("#nCols").innerHTML = S.cols.length ? S.cols.map((c) =>
      `<button type="button" class="chip ${colSel.has(c.id) ? "on" : ""}" data-c="${esc(c.id)}">${colSel.has(c.id) ? icon("check") : `<i class="dot" style="background:${esc(c.color)};width:10px;height:10px"></i>`}${esc(c.name)}</button>`).join("")
      : `<span style="font-size:13px">${t("cols_none")}</span>`;
  };

  const body = `<label class="lbl" for="nNote">${t("note_label")}</label>
    <textarea class="field" id="nNote" placeholder="${esc(t("note_ph"))}">${esc(it.note || "")}</textarea>
    <label class="lbl">${t("tags_label")}</label><div class="tagbox" id="nTags"></div><div class="sugg" id="nSugg"></div>
    <label class="lbl">${t("cols_label")}</label><div class="sugg" id="nCols"></div>`;

  openDialog({
    title: t("note_title"), body, wide: true,
    actions: [
      { label: t("dlg_cancel") },
      {
        label: t("dlg_save"), primary: true, onClick: async () => {
          const pend = $("#nTin") ? $("#nTin").value : "";
          if (pend.trim()) addTag(pend, true);
          await mutate([id], (c) => { c.note = $("#nNote").value.trim(); c.tags = tags; c.collections = [...colSel]; });
          snack(t("snack_saved"));
        }
      }
    ],
    onOpen: () => {
      const tb = $("#nTags"), sg = $("#nSugg");
      tb.addEventListener("click", (e) => {
        const rm = e.target.closest("[data-rm]");
        if (rm) { tags.splice(+rm.dataset.rm, 1); renderTags(true); } else $("#nTin").focus();
      });
      tb.addEventListener("keydown", (e) => {
        if (e.target.id !== "nTin") return;
        const v = e.target.value.trim();
        if ((e.key === "Enter" || e.key === "," || e.key === "،") && v) { e.preventDefault(); addTag(v); }
        else if (e.key === "Backspace" && !e.target.value && tags.length) { tags.pop(); renderTags(true); }
      });
      sg.addEventListener("click", (e) => { const b = e.target.closest("[data-add]"); if (b) addTag(b.dataset.add); });
      $("#nCols").addEventListener("click", (e) => {
        const b = e.target.closest("[data-c]"); if (!b) return;
        const k = b.dataset.c; colSel.has(k) ? colSel.delete(k) : colSel.add(k); renderCols();
      });
      renderTags(false); renderCols();
      $("#nNote").focus();
    }
  });
}

function colDialog(id, assignIds) {
  const ex = id ? S.cols.find((c) => c.id === id) : null;
  let color = ex ? ex.color : COLORS[S.cols.length % COLORS.length];
  const body = `<label class="lbl" for="cName">${t("col_name")}</label><input class="field" id="cName" value="${esc(ex ? ex.name : "")}" autocomplete="off" maxlength="40">
    <label class="lbl">${t("col_color")}</label><div class="colorrow" id="cColors"></div>`;
  const save = async () => {
    const name = $("#cName").value.trim(); if (!name) { $("#cName").focus(); return false; }
    let cols;
    let cid = id;
    if (ex) cols = S.cols.map((c) => (c.id === id ? { ...c, name, color } : c));
    else { cid = "c" + Date.now().toString(36); cols = [...S.cols, { id: cid, name, color }]; }
    await Store.setCols(cols);
    if (assignIds && assignIds.length) await mutate(assignIds, (c) => { c.collections = [...new Set([...(c.collections || []), cid])]; });
    scheduleRender();
  };
  const actions = [];
  if (ex) actions.push({
    label: t("dlg_delete"), danger: true, onClick: async () => {
      const ok = await confirmDlg({ title: t("confirm_col_title"), text: t("confirm_col_text"), ok: t("dlg_delete") });
      if (!ok) return false;
      const affected = [...S.items.values()].filter((i) => (i.collections || []).includes(id)).map((i) => i.id);
      if (affected.length) await mutate(affected, (c) => { c.collections = c.collections.filter((x) => x !== id); });
      await Store.setCols(S.cols.filter((c) => c.id !== id));
      if (S.view === "col:" + id) setView("all");
      scheduleRender();
    }
  });
  actions.push({ label: t("dlg_cancel") }, { label: ex ? t("dlg_save") : t("dlg_create"), primary: true, onClick: save });
  openDialog({
    title: ex ? t("col_edit") : t("col_new"), body, actions,
    onOpen: () => {
      const draw = () => { $("#cColors").innerHTML = COLORS.map((c) => `<button type="button" class="swatch ${c === color ? "on" : ""}" data-col="${c}" style="background:${c}">${c === color ? icon("check") : ""}</button>`).join(""); };
      $("#cColors").addEventListener("click", (e) => { const b = e.target.closest("[data-col]"); if (b) { color = b.dataset.col; draw(); } });
      $("#cName").addEventListener("keydown", async (e) => { if (e.key === "Enter") { if ((await save()) !== false) dlg.close(); } });
      draw(); $("#cName").focus();
    }
  });
}

function colsMenu(anchor, ids) {
  const entries = S.cols.map((col) => {
    const e = {
      label: col.name, color: col.color, keepOpen: true,
      check: ids.every((id) => ((S.items.get(id) || {}).collections || []).includes(col.id)),
      onClick: (self) => {
        const adding = !self.check;
        mutate(ids, (c) => {
          const set = new Set(c.collections || []);
          adding ? set.add(col.id) : set.delete(col.id);
          c.collections = [...set];
        });
      }
    };
    return e;
  });
  if (entries.length) entries.push({ divider: true });
  entries.push({ label: t("col_new"), icon: "add", onClick: () => colDialog(null, ids) });
  openMenu(anchor, entries);
}

/* ───────────────────────── Actions ───────────────────────── */
async function trashIds(ids) {
  const snap = await mutate(ids, (c) => { c.trashed = true; c.trashedAt = Date.now(); });
  undoable(t("snack_trashed"), snap);
}
async function purgeIds(ids) {
  const ok = await confirmDlg({ title: t("confirm_delete_title"), text: t("confirm_delete_text", { n: S.nfFull.format(ids.length) }), ok: t("dlg_delete") });
  if (!ok) return;
  await Store.del(ids);
  snack(t("snack_deleted")); scheduleRender();
}
async function restoreIds(ids) {
  await mutate(ids, (c) => { c.trashed = false; c.trashedAt = null; });
  snack(t("snack_restored"));
}
async function toggleStar(ids) {
  const all = ids.every((id) => S.items.get(id).starred);
  await mutate(ids, (c) => { c.starred = !all; });
}
async function toggleArchive(ids) {
  const all = ids.every((id) => S.items.get(id).archived);
  const snap = await mutate(ids, (c) => { c.archived = !all; });
  undoable(t(all ? "snack_unarchived" : "snack_archived"), snap);
}
async function copyText(s) { try { await navigator.clipboard.writeText(s); snack(t("snack_copied")); } catch (e) { /* ignore */ } }

function handleCardAct(act, id, el, ev) {
  const it = S.items.get(id); if (!it) return;
  switch (act) {
    case "star": return toggleStar([id]);
    case "cols": return colsMenu(el, [id]);
    case "note": return noteDialog(id);
    case "open": return void window.open(it.url, "_blank", "noopener");
    case "sel": return toggleSel(id, ev.shiftKey);
    case "restore": return restoreIds([id]);
    case "purge": return purgeIds([id]);
    case "img": return lightbox(it, +el.dataset.i || 0);
    case "openq": if (ev.target.closest("video, a")) return; return void (el.dataset.url && window.open(el.dataset.url, "_blank", "noopener"));
    case "more":
      return openMenu(el, [
        { label: t("act_copy_link"), icon: "link", onClick: () => copyText(it.url) },
        { label: t("act_copy_text"), icon: "copy", onClick: () => copyText(it.text || "") },
        { divider: true },
        { label: t(it.archived ? "act_unarchive" : "act_archive"), icon: "archive", onClick: () => toggleArchive([id]) },
        { label: t("act_trash"), icon: "delete", danger: true, onClick: () => trashIds([id]) }
      ]);
  }
}

/* Lightbox */
let lb = { it: null, i: 0 };
function lightbox(it, i) {
  lb = { it, i };
  showLb();
  $("#lightbox").showModal();
}
function showLb() {
  const m = lb.it.media; if (!m.length) return;
  lb.i = (lb.i + m.length) % m.length;
  $("#lbImg").src = m[lb.i].replace("name=medium", "name=large");
  $("#lbPrev").hidden = $("#lbNext").hidden = m.length < 2;
}
$("#lbClose").onclick = () => $("#lightbox").close();
$("#lbPrev").onclick = () => { lb.i += document.documentElement.dir === "rtl" ? 1 : -1; showLb(); };
$("#lbNext").onclick = () => { lb.i += document.documentElement.dir === "rtl" ? -1 : 1; showLb(); };
$("#lightbox").addEventListener("click", (e) => { if (e.target === $("#lightbox")) $("#lightbox").close(); });

/* Rediscover */
function rediscover() {
  const pool = [...S.items.values()].filter((i) => !i.trashed && !i.archived);
  if (!pool.length) { snack(t("empty_title")); return; }
  const it = pool[Math.floor(Math.random() * pool.length)];
  S.redId = it.id;
  openDialog({
    title: t("rediscover_title"), wide: true, body: cardHTML(it),
    actions: [{ label: t("dlg_close") }, { label: t("rediscover_another"), primary: true, onClick: () => { rediscover(); return false; } }]
  });
  S.redId = it.id;
}

/* Export / import */
function download(name, mime, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: mime + ";charset=utf-8" }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function exportItems(items, fmt, label) {
  const d = new Date().toISOString().slice(0, 10);
  const base = `x-bookmarks-${label}-${d}`;
  if (fmt === "json") download(base + ".json", "application/json", BM.toJSON(items, S.cols));
  if (fmt === "csv") download(base + ".csv", "text/csv", BM.toCSV(items, S.cols));
  if (fmt === "md") download(base + ".md", "text/markdown", BM.toMarkdown(items, S.cols));
  snack(t("snack_exported"));
}
const exportEntries = (getItems, label) => [
  { label: t("fmt_json"), icon: "download", onClick: () => exportItems(getItems(), "json", label) },
  { label: t("fmt_csv"), icon: "download", onClick: () => exportItems(getItems(), "csv", label) },
  { label: t("fmt_md"), icon: "download", onClick: () => exportItems(getItems(), "md", label) }
];
const allExportable = () => [...S.items.values()].filter((i) => !i.trashed);

$("#file").addEventListener("change", async (e) => {
  const f = e.target.files[0]; e.target.value = "";
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    const r = BM.mergeImport(data, S.items, S.cols);
    await Store.setCols(r.cols);
    await Store.put(r.items);
    snack(t("snack_imported", { a: S.nfFull.format(r.added), m: S.nfFull.format(r.merged) }));
    scheduleRender();
  } catch (err) { snack(t("snack_import_fail")); }
});

async function wipeAll() {
  const ok = await confirmDlg({ title: t("confirm_wipe_title"), text: t("confirm_wipe_text"), ok: t("dlg_delete") });
  if (!ok) return;
  const keys = [...S.items.keys()].map((id) => "b:" + id).concat(["cols", "meta", "pendingSync"]);
  await B.storage.local.remove(keys);
  S.items.clear(); S.cols = []; S.meta = {}; S.sel.clear();
  snack(t("snack_wiped")); renderAll();
}

/* Sync */
function doSync(mode) {
  B.runtime.sendMessage({ type: "sync", mode });
  snack(t("sync_opening"));
  const b = $("#syncBtn"); b.classList.add("busy"); setTimeout(() => b.classList.remove("busy"), 5000);
}

/* View / query helpers */
function setView(v) {
  S.view = v; S.sel.clear(); S.limit = PAGE; S.kb = -1;
  try { history.replaceState(null, "", "#" + encodeURIComponent(v)); } catch (e) { /* ignore */ }
  window.scrollTo(0, 0);
  renderAll();
}
function setQuery(q) {
  if (["trash", "stats", "settings"].includes(S.view)) { S.view = "all"; history.replaceState(null, "", "#all"); }
  S.q = q; $("#q").value = q; $("#qClear").hidden = !q; S.limit = PAGE;
  window.scrollTo(0, 0); renderAll();
}
function updateViewBtn() {
  $("#viewBtn").innerHTML = icon({ grid: "grid", list: "list", compact: "compact" }[S.cfg.view] || "grid");
}

/* ───────────────────────── Event wiring ───────────────────────── */
// ripple on buttons
document.addEventListener("pointerdown", (e) => {
  const btn = e.target.closest(".btn"); if (!btn) return;
  const r = btn.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2;
  const s = document.createElement("span"); s.className = "ripple";
  s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  btn.appendChild(s); s.addEventListener("animationend", () => s.remove());
});

// avatar / image fallbacks
document.addEventListener("error", (e) => {
  const el = e.target;
  if (!el || el.tagName !== "IMG") return;
  if (el.classList.contains("av")) {
    const s = document.createElement("span"); s.className = "av ph"; s.textContent = el.alt || "?"; el.replaceWith(s);
  } else if (el.closest(".media .m")) el.closest(".m").classList.add("broken");
  else if (el.closest(".qmedia")) el.classList.add("broken");
}, true);
// a video file that no longer loads (X removed it / URL expired) → fall back to the poster that opens the post on X
document.addEventListener("error", (e) => {
  const el = e.target;
  if (!el || el.tagName !== "VIDEO") return;
  const box = el.closest(".vidbox"); if (!box) return;
  const tmp = document.createElement("div");
  tmp.innerHTML = vidLink(box.dataset.url, box.dataset.poster);
  box.replaceWith(tmp.firstElementChild);
}, true);

// drawer
const drawer = $("#drawer"), dscrim = $("#drawerScrim");
const closeDrawer = () => { drawer.classList.remove("open"); dscrim.classList.remove("on"); };
$("#menuBtn").onclick = () => { drawer.classList.add("open"); dscrim.classList.add("on"); };
dscrim.onclick = closeDrawer;
drawer.addEventListener("click", (e) => {
  if (e.target.closest('[data-act="editcol"]')) return;           // handled globally
  const v = e.target.closest("[data-view]");
  if (v) { setView(v.dataset.view); closeDrawer(); }
});
drawer.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches(".nav-item")) e.target.click(); });
$("#addCol").onclick = () => colDialog(null);
$("#syncBtn").onclick = () => doSync("quick");
$("#syncMenuBtn").onclick = (e) => openMenu(e.currentTarget, [
  { label: t("sync_quick"), icon: "sync", onClick: () => doSync("quick") },
  { label: t("sync_full"), icon: "sync", onClick: () => doSync("full") }
]);

document.addEventListener("change", (e) => {
  const sw = e.target.closest && e.target.closest("[data-cfgbool]");
  if (!sw) return;
  Store.setCfg({ [sw.dataset.cfgbool]: sw.checked }).then(() => { applyCfg(); renderAll(); });
});

// global click delegation
document.addEventListener("click", (e) => {
  const sset = e.target.closest("[data-set]");
  if (sset) {
    const k = sset.dataset.set; let v = sset.dataset.val;
    if (k === "hue" || k === "autoSyncHours") v = Number(v);
    Store.setCfg({ [k]: v }).then(() => { applyCfg(); renderAll(); });
    return;
  }
  const exp = e.target.closest("[data-exp]");
  if (exp) { const [, fmt] = exp.dataset.exp.split(":"); exportItems(allExportable(), fmt, "all"); return; }
  const ba = e.target.closest("[data-bact]");
  if (ba) return void bulkAction(ba.dataset.bact, ba);

  const a = e.target.closest("[data-act]");
  if (!a) return;
  const act = a.dataset.act;
  switch (act) {
    case "q": e.preventDefault(); return setQuery(a.dataset.q);
    case "goto": return setView(a.dataset.view);
    case "sync": return doSync("quick");
    case "chip": { const k = a.dataset.chip; S.chips.has(k) ? S.chips.delete(k) : S.chips.add(k); S.limit = PAGE; return renderAll(); }
    case "range":
      return openMenu(a, [["all", "range_all"], ["7", "range_7"], ["30", "range_30"], ["365", "range_365"]]
        .map(([v, k]) => ({ label: t(k), check: S.range === v, onClick: () => { S.range = v; S.limit = PAGE; renderAll(); } })));
    case "selall": S.visible.forEach((it) => S.sel.add(it.id)); return refreshSelectionUI();
    case "emptytrash": return emptyTrash();
    case "editcol": e.stopPropagation(); return colDialog(a.dataset.id);
    case "import": return $("#file").click();
    case "help": return helpDialog();
    case "wipe": return wipeAll();
  }
  const card = a.closest(".card");
  if (card) handleCardAct(act, card.dataset.id, a, e);
});

async function emptyTrash() {
  const ids = [...S.items.values()].filter((i) => i.trashed).map((i) => i.id);
  if (!ids.length) return;
  const ok = await confirmDlg({ title: t("confirm_empty_title"), text: t("confirm_empty_text"), ok: t("menu_empty_trash") });
  if (!ok) return;
  await Store.del(ids); snack(t("snack_deleted")); scheduleRender();
}

async function bulkAction(a, el) {
  const ids = selectedIds(); if (!ids.length) return;
  switch (a) {
    case "clear": S.sel.clear(); return refreshSelectionUI();
    case "cols": return colsMenu(el, ids);
    case "star": await toggleStar(ids); return;
    case "archive": await toggleArchive(ids); S.sel.clear(); return renderBulk();
    case "trash": await trashIds(ids); S.sel.clear(); return renderBulk();
    case "restore": await restoreIds(ids); S.sel.clear(); return renderBulk();
    case "purge": await purgeIds(ids); return renderBulk();
    case "export": return openMenu(el, exportEntries(() => ids.map((id) => S.items.get(id)), "selection"));
    case "tag": {
      const v = await promptDlg({ title: t("prompt_tag_title"), label: t("prompt_tag_label"), ok: t("dlg_save") });
      if (!v) return;
      const tag = v.replace(/^#/, "").replace(/\s+/g, "_");
      await mutate(ids, (c) => { c.tags = [...new Set([...(c.tags || []), tag])]; });
      snack(t("snack_tag_added"));
    }
  }
}

// search
let qTimer;
$("#q").addEventListener("input", (e) => {
  clearTimeout(qTimer);
  qTimer = setTimeout(() => { S.q = e.target.value; $("#qClear").hidden = !S.q; S.limit = PAGE; if (["stats", "settings"].includes(S.view)) { S.view = "all"; } renderAll(); }, 120);
});
$("#qClear").onclick = () => { $("#q").value = ""; S.q = ""; $("#qClear").hidden = true; S.limit = PAGE; renderAll(); $("#q").focus(); };

// top bar buttons
$("#viewBtn").onclick = (e) => openMenu(e.currentTarget, [["grid", "view_grid", "grid"], ["list", "view_list", "list"], ["compact", "view_compact", "compact"]]
  .map(([v, k, ic]) => ({ label: t(k), icon: ic, check: undefined, onClick: () => Store.setCfg({ view: v }).then(() => { updateViewBtn(); renderAll(); }) })));
$("#sortBtn").onclick = (e) => openMenu(e.currentTarget, [["saved", "sort_saved"], ["savedAsc", "sort_saved_asc"], ["tweet", "sort_tweet"], ["likes", "sort_likes"], ["author", "sort_author"]]
  .map(([v, k]) => ({ label: t(k), check: S.cfg.sort === v, onClick: () => Store.setCfg({ sort: v }).then(renderAll) })));
$("#randBtn").onclick = rediscover;
$("#moreBtn").onclick = (e) => {
  const entries = [
    { header: t("menu_export_all") }, ...exportEntries(allExportable, "all"),
    { header: t("menu_export_view") }, ...exportEntries(() => (compute(), S.visible), "view"),
    { divider: true },
    { label: t("menu_import"), icon: "upload", onClick: () => $("#file").click() },
    { label: t("menu_shortcuts"), icon: "keyboard", onClick: helpDialog }
  ];
  if (S.view === "trash") entries.push({ divider: true }, { label: t("menu_empty_trash"), icon: "delete_forever", danger: true, onClick: emptyTrash });
  openMenu(e.currentTarget, entries);
};

/* Keyboard */
function helpDialog() {
  const rows = [["/", "sc_search"], ["j / k", "sc_next"], ["s", "sc_star"], ["e", "sc_archive"], ["#", "sc_trash"], ["o", "sc_open"], ["n", "sc_note"], ["x", "sc_select"], ["r", "sc_random"], ["?", "sc_help"], ["Esc", "sc_esc"]];
  const html = `<div class="kbd-grid">${rows.map(([k, l]) => `<span>${k.split(" / ").map((x) => `<kbd>${esc(x)}</kbd>`).join(" ")}</span><span>${t(l)}</span>`).join("")}</div>`;
  openDialog({ title: t("shortcuts_title"), body: html, actions: [{ label: t("dlg_close"), primary: true }] });
}
function markKb() {
  $$(".card.kb").forEach((c) => c.classList.remove("kb"));
  const it = S.visible[S.kb]; if (!it) return;
  const el = $(`.card[data-id="${CSS.escape(it.id)}"]`);
  if (el) el.classList.add("kb");
}
function moveKb(d) {
  if (!S.visible.length) return;
  S.kb = Math.max(0, Math.min(S.visible.length - 1, (S.kb < 0 ? (d > 0 ? 0 : 0) : S.kb + d)));
  if (S.kb >= S.rendered) { S.limit = S.kb + PAGE; appendMore(); }
  markKb();
  const el = $(".card.kb"); if (el) el.scrollIntoView({ block: "center", behavior: "smooth" });
}
document.addEventListener("keydown", (e) => {
  const tag = (e.target.tagName || "").toLowerCase();
  if (e.key === "Escape") {
    if (menuEl) return closeMenu();
    if (document.querySelector("dialog[open]")) return;
    if (S.sel.size) { S.sel.clear(); return refreshSelectionUI(); }
    if (S.q) return $("#qClear").click();
    return;
  }
  if (tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable) return;
  if (document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) {
    if (document.querySelector("#lightbox[open]")) {
      if (e.key === "ArrowLeft") $("#lbPrev").click(); if (e.key === "ArrowRight") $("#lbNext").click();
    }
    return;
  }
  const cur = S.visible[S.kb];
  switch (e.key) {
    case "/": e.preventDefault(); $("#q").focus(); break;
    case "j": moveKb(1); break;
    case "k": moveKb(-1); break;
    case "s": if (cur) toggleStar([cur.id]); break;
    case "e": if (cur) toggleArchive([cur.id]); break;
    case "#": case "Delete": if (cur) (cur.trashed ? purgeIds([cur.id]) : trashIds([cur.id])); break;
    case "o": if (cur) window.open(cur.url, "_blank", "noopener"); break;
    case "n": if (cur) noteDialog(cur.id); break;
    case "x": if (cur) toggleSel(cur.id, e.shiftKey); break;
    case "r": rediscover(); break;
    case "?": helpDialog(); break;
  }
});

/* Live updates (sync progress, captures from X, other tabs) */
B.storage.onChanged.addListener((ch, area) => {
  if (area !== "local") return;
  let dirty = false;
  for (const k in ch) {
    if (k.startsWith("b:")) { const id = k.slice(2); if (ch[k].newValue) S.items.set(id, ch[k].newValue); else S.items.delete(id); dirty = true; }
    else if (k === "cols") { S.cols = ch[k].newValue || []; dirty = true; }
    else if (k === "cfg") { S.cfg = { ...DEFAULT_CFG, ...(ch[k].newValue || {}) }; applyCfg(); dirty = true; }
    else if (k === "meta") { S.meta = ch[k].newValue || {}; updateSyncInfo(); }
  }
  if (dirty) scheduleRender();
});
window.addEventListener("hashchange", () => { const v = decodeURIComponent(location.hash.slice(1)); if (v && v !== S.view) setView(v); });

/* ───────────────────────── Boot ───────────────────────── */
(async function init() {
  $$("[data-icon]").forEach((e) => { e.innerHTML = icon(e.dataset.icon); });
  await Store.load();
  // purge trash older than 30 days
  const old = [...S.items.values()].filter((i) => i.trashed && i.trashedAt && Date.now() - i.trashedAt > 30 * DAY).map((i) => i.id);
  if (old.length) await Store.del(old);
  applyCfg();
  const h = decodeURIComponent(location.hash.slice(1));
  const valid = ["all", "starred", "archived", "trash", "stats", "settings"];
  if (valid.includes(h) || (h.startsWith("col:") && S.cols.some((c) => c.id === h.slice(4))) || h.startsWith("tag:")) S.view = h;
  renderAll();
  setInterval(updateSyncInfo, 60000);
})();
