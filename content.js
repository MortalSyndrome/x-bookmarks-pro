/* X Bookmarks Pro – content script (runs on x.com) */
(() => {
  "use strict";
  if (window.__xbpLoaded) return;
  window.__xbpLoaded = true;
  if (typeof browser === "undefined" && typeof chrome !== "undefined") globalThis.browser = chrome;
  const B = globalThis.browser || globalThis.chrome;

  const t = (k, v) => I18N.t(k, v);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function waitFor(fn, timeout = 8000, step = 150) {
    const end = Date.now() + timeout;
    while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(step); }
    return null;
  }

  let cfg = { lang: "en", hue: 215 };

  /* Network layer (net-hook.js → net-bridge.js). Primary data source; the DOM is the fallback. */
  const NET = () => window.__xbpNet || null;
  const articles = () => XDOM.findPosts(document);
  const isBookmarksPath = (p) => XDOM.isBookmarksPath(p);

  /* ───────────────────────── Scraping (DOM fallback, via the resilient adapter in xdom.js) ───────────────────────── */
  /* Prefer the rich, structured copy X itself downloaded (full text, real counters, expanded links). */
  function enrich(it) {
    const n = NET() && NET().byId.get(it.id);
    if (!n) return it;
    const out = Object.assign({}, it);
    for (const f of [...CONTENT_KEYS, "handle", "url"]) {
      const v = n[f];
      if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) continue;
      if (f === "handle" && v === "i") continue;
      if (f === "stats") out.stats = Object.assign({}, it.stats, Object.fromEntries(Object.entries(v).filter(([, x]) => x > 0)));
      else out[f] = v;
    }
    return out;
  }

  function scrape(a) {
    const it = XDOM.parsePost(a);
    return it ? enrich(it) : null;
  }

  /* ───────────────────────── Storage ───────────────────────── */
  const CONTENT_KEYS = ["name", "avatar", "verified", "text", "lang", "time", "media", "hasVideo", "poster", "video", "quoted", "quotedId", "links", "stats"];
  const userDefaults = () => ({ starred: false, archived: false, trashed: false, collections: [], tags: [], note: "", xRemoved: false });

  async function upsert(items, opts = {}) {
    const keys = items.map((i) => "b:" + i.id);
    const existing = await B.storage.local.get(keys);
    const toSet = {};
    let added = 0, known = 0;
    for (const it of items) {
      const k = "b:" + it.id;
      const old = existing[k];
      if (old) {
        known++;
        const merged = Object.assign({}, old);
        for (const f of CONTENT_KEYS) {
          const v = it[f];
          if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length && f !== "links")) continue;
          if (f === "quoted" && old.quoted && old.quoted.id && !v.id) continue;   // keep the complete quote, not a scraped stub
          if (f === "video" && old.video && old.video.src && !v.src) continue;
          merged[f] = v;
        }
        if (opts.explicit) { merged.trashed = false; merged.trashedAt = null; merged.xRemoved = false; }
        else merged.xRemoved = false;
        merged.lastSeen = Date.now();
        const a = Object.assign({}, merged, { lastSeen: 0 }), b = Object.assign({}, old, { lastSeen: 0 });
        if (JSON.stringify(a) !== JSON.stringify(b)) toSet[k] = merged;
      } else {
        added++;
        toSet[k] = Object.assign(userDefaults(), it, { addedAt: it.addedAt || Date.now(), lastSeen: Date.now() });
      }
    }
    if (Object.keys(toSet).length) await B.storage.local.set(toSet);
    return { added, known };
  }

  /* ───────────────────────── Floating Material UI (Shadow DOM) ───────────────────────── */
  let ui = null;
  const ICON = {
    bookmarks: "M19 18l2 1V3c0-1.1-.9-2-2-2H8.99C7.89 1 7 1.9 7 3h10c1.1 0 2 .9 2 2v13zM15 5H5c-1.1 0-2 .9-2 2v16l7-3 7 3V7c0-1.1-.9-2-2-2z",
    sync: "M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z",
    open: "M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z",
    full: "M12 6v3l4-4-4-4v3c-4.42 0-8 3.58-8 8 0 1.57.46 3.03 1.24 4.26L6.7 14.8A5.87 5.87 0 0 1 6 12c0-3.31 2.69-6 6-6zm6.76 1.74L17.3 9.2c.44.84.7 1.79.7 2.8 0 3.31-2.69 6-6 6v-3l-4 4 4 4v-3c4.42 0 8-3.58 8-8 0-1.57-.46-3.03-1.24-4.26z",
    check: "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
    diag: "M20 8h-2.81a5.985 5.985 0 0 0-1.82-1.96L17 4.41 15.59 3l-2.17 2.17a6.002 6.002 0 0 0-2.83 0L8.41 3 7 4.41l1.62 1.63C7.88 6.55 7.26 7.22 6.81 8H4v2h2.09c-.05.33-.09.66-.09 1v1H4v2h2v1c0 .34.04.67.09 1H4v2h2.81c1.04 1.79 2.97 3 5.19 3s4.15-1.21 5.19-3H20v-2h-2.09c.05-.33.09-.66.09-1v-1h2v-2h-2v-1c0-.34-.04-.67-.09-1H20V8zm-6 8h-4v-2h4v2zm0-4h-4v-2h4v2z"
  };
  const svg = (p) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="${p}"/></svg>`;

  function isXDark() {
    const root = document.documentElement;
    const th = root && typeof root.getAttribute === "function" ? root.getAttribute("data-theme") : null;
    if (th === "dark") return true;
    if (th === "light") return false;
    const m = (getComputedStyle(document.body).backgroundColor || "").match(/\d+/g);
    if (!m) return true;
    const [r, g, b] = m.map(Number);
    return (0.299 * r + 0.587 * g + 0.114 * b) < 140;
  }

  function buildUI() {
    if (ui) return ui;
    const k = BM.themeTokens(cfg.hue, isXDark());
    const rtl = cfg.lang === "fa";
    const host = document.createElement("div");
    host.id = "xbp-host";
    host.style.cssText = "all:initial;position:fixed;z-index:2147483000;right:0;bottom:0;";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `
<style>
:host{all:initial}
*{box-sizing:border-box}
.w{position:fixed;right:24px;bottom:84px;display:flex;flex-direction:column;align-items:flex-end;gap:12px;
   font:400 14px/20px Roboto,"Segoe UI",Vazirmatn,Tahoma,system-ui,sans-serif;color:${k.onSurface};direction:${rtl ? "rtl" : "ltr"}}
svg{flex:none}
.fab{width:56px;height:56px;border-radius:16px;border:0;cursor:pointer;display:grid;place-items:center;
  background:${k.primaryContainer};color:${k.onPrimaryContainer};box-shadow:0 3px 8px ${k.shadow},0 1px 3px ${k.shadow};
  transition:transform .2s,box-shadow .2s,border-radius .2s}
.fab:hover{box-shadow:0 6px 14px ${k.shadow};transform:translateY(-1px)}
.fab[aria-expanded=true]{border-radius:28px}
.menu{display:none;flex-direction:column;min-width:230px;padding:8px 0;border-radius:16px;background:${k.surfaceHigh};
  box-shadow:0 6px 16px ${k.shadow},0 1px 4px ${k.shadow};animation:pop .18s cubic-bezier(.2,0,0,1);transform-origin:bottom right}
.menu.open{display:flex}
.mi{display:flex;align-items:center;gap:12px;height:48px;padding:0 16px;border:0;background:none;color:${k.onSurface};
  cursor:pointer;font:inherit;text-align:start;width:100%}
.mi:hover{background:color-mix(in srgb,${k.onSurface} 8%,transparent)}
.mi svg{color:${k.onSurfaceVariant}}
.card{display:none;width:300px;padding:16px;border-radius:20px;background:${k.surfaceHigh};box-shadow:0 6px 16px ${k.shadow};}
.card.on{display:block;animation:pop .2s cubic-bezier(.2,0,0,1)}
.card h4{margin:0 0 12px;font-size:14px;font-weight:500;display:flex;align-items:center;gap:8px}
.bar{height:4px;border-radius:2px;background:${k.secondaryContainer};overflow:hidden;position:relative}
.bar i{position:absolute;top:0;bottom:0;width:40%;border-radius:2px;background:${k.primary};animation:ind 1.3s cubic-bezier(.4,0,.2,1) infinite}
.bar.done i{animation:none;width:100%}
@keyframes ind{0%{inset-inline-start:-40%}100%{inset-inline-start:100%}}
@keyframes pop{from{opacity:0;transform:scale(.92)}}
.row{display:flex;align-items:center;justify-content:space-between;margin-top:12px}
.sub{color:${k.onSurfaceVariant};font-size:12px}
.tb{border:0;background:none;color:${k.primary};font:500 14px/20px inherit;padding:6px 12px;border-radius:16px;cursor:pointer}
.tb:hover{background:color-mix(in srgb,${k.primary} 10%,transparent)}
.snack{position:fixed;left:50%;bottom:28px;transform:translateX(-50%) translateY(20px);opacity:0;pointer-events:none;
  display:flex;align-items:center;gap:16px;min-width:280px;max-width:90vw;padding:6px 8px 6px 16px;border-radius:8px;
  background:${isXDark() ? k.onSurface : "#2f3033"};color:${isXDark() ? k.surface : "#f1f0f4"};box-shadow:0 6px 16px ${k.shadow};
  transition:all .25s cubic-bezier(.2,0,0,1);direction:${rtl ? "rtl" : "ltr"};
  font:400 14px/20px Roboto,"Segoe UI",Vazirmatn,Tahoma,system-ui,sans-serif}
.snack.on{opacity:1;pointer-events:auto;transform:translateX(-50%) translateY(0)}
.snack span{flex:1;padding:8px 0}
.snack button{border:0;background:none;color:${isXDark() ? k.primaryContainer : "#a8c7fa"};font:500 14px/20px inherit;padding:8px 12px;border-radius:16px;cursor:pointer}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>
<div class="w">
  <div class="card" id="card">
    <h4>${svg(ICON.sync)}<span id="ctitle"></span></h4>
    <div class="bar" id="bar"><i></i></div>
    <div class="row"><span class="sub" id="csub"></span><button class="tb" id="cstop"></button></div>
  </div>
  <div class="menu" id="menu" role="menu">
    <button class="mi" data-a="quick">${svg(ICON.sync)}<span>${t("fab_sync_quick")}</span></button>
    <button class="mi" data-a="full">${svg(ICON.full)}<span>${t("fab_sync_full")}</span></button>
    <button class="mi" data-a="open">${svg(ICON.open)}<span>${t("fab_open")}</span></button>
    <button class="mi" data-a="diag">${svg(ICON.diag)}<span>${t("fab_diag")}</span></button>
  </div>
  <button class="fab" id="fab" aria-label="${t("fab_title")}" aria-expanded="false" title="${t("fab_title")}">${svg(ICON.bookmarks)}</button>
</div>
<div class="snack" id="snack" role="status"><span id="stext"></span><button id="sact"></button></div>`;
    document.documentElement.appendChild(host);

    const $ = (id) => root.getElementById(id);
    const menu = $("menu"), fab = $("fab"), card = $("card"), bar = $("bar");
    const toggle = (open) => { menu.classList.toggle("open", open); fab.setAttribute("aria-expanded", String(open)); };
    fab.addEventListener("click", (e) => { e.stopPropagation(); toggle(!menu.classList.contains("open")); });
    document.addEventListener("click", () => toggle(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") toggle(false); });
    menu.addEventListener("click", (e) => {
      const b = e.target.closest(".mi"); if (!b) return;
      toggle(false);
      const a = b.dataset.a;
      if (a === "open") B.runtime.sendMessage({ type: "open-manager" });
      else if (a === "diag") copyDiagnostics();
      else requestSync(a);
    });
    $("cstop").addEventListener("click", () => { stopRequested = true; });

    let snackTimer;
    ui = {
      toast(text, actionLabel, onAction, ms = 4500) {
        $("stext").textContent = text;
        const btn = $("sact");
        btn.style.display = actionLabel ? "" : "none";
        btn.textContent = actionLabel || "";
        btn.onclick = () => { root.getElementById("snack").classList.remove("on"); onAction && onAction(); };
        root.getElementById("snack").classList.add("on");
        clearTimeout(snackTimer);
        snackTimer = setTimeout(() => root.getElementById("snack").classList.remove("on"), ms);
      },
      progress(title, sub, { running = true, stoppable = true } = {}) {
        card.classList.add("on");
        $("ctitle").textContent = title;
        $("csub").textContent = sub || "";
        bar.classList.toggle("done", !running);
        $("cstop").style.display = stoppable ? "" : "none";
        $("cstop").textContent = t("cs_stop");
      },
      hideProgress() { card.classList.remove("on"); }
    };
    return ui;
  }

  /* ───────────────────────── Diagnostics (privacy-safe: structure only, never post text, names or links) ───────────────────────── */
  function buildDiagnostics() {
    const net = NET();
    const posts = articles();
    const sample = posts[0] || null;
    let parsed = null;
    if (sample) { const it = XDOM.parsePost(sample); if (it) parsed = Object.fromEntries(Object.entries(it).map(([k, v]) => [k, Array.isArray(v) ? v.length : typeof v === "object" ? Object.values(v).some(Boolean) : !!v])); }
    const mf = B.runtime.getManifest ? B.runtime.getManifest() : {};
    return {
      tool: "x-bookmarks-pro", version: mf.version || "?", at: new Date().toISOString(),
      ua: navigator.userAgent.replace(/\(.*?\)/, "(…)"),
      path: location.pathname.replace(/\d{6,}/g, "<id>").replace(/^\/[^/]+\/status/, "/<user>/status").replace(/^\/(?!i\/|home|explore|bookmarks)[^/]+/, "/<user>"),
      theme: { attr: document.documentElement.getAttribute && document.documentElement.getAttribute("data-theme"), dark: isXDark() },
      net: net ? {
        ops: Object.fromEntries(net.ops), tweetsSeen: net.byId.size, bookmarksSeen: net.bookmarks.size,
        shapes: Object.fromEntries(net.shapes)
      } : "net layer missing (net-hook.js did not run)",
      dom: { posts: posts.length, strategies: XDOM.health(), parsedFields: parsed, skeleton: sample ? XDOM.skeleton(sample) : null }
    };
  }
  async function copyDiagnostics() {
    const text = JSON.stringify(buildDiagnostics(), null, 1);
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {}
    if (!ok) {
      try { const ta = document.createElement("textarea"); ta.value = text; ta.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(ta); ta.select(); ok = document.execCommand("copy"); ta.remove(); } catch (e) {}
    }
    buildUI().toast(ok ? t("cs_diag_copied") : t("cs_diag_failed"));
    console.info("[X Bookmarks Pro] diagnostics", text);
    return ok;
  }

  /* ───────────────────────── Sync ───────────────────────── */
  let syncing = false, stopRequested = false;

  function requestSync(mode) {
    if (isBookmarksPath(location.pathname)) { runSync(mode); return; }
    B.storage.local.set({ pendingSync: { mode, at: Date.now() } }).then(() => location.assign("/i/bookmarks"));
  }

  const notifyDone = (ok, n) => { try { B.runtime.sendMessage({ type: "sync-finished", auto: true, ok, n: n || 0 }); } catch (e) {} };

  async function runSync(mode, opts = {}) {
    if (syncing) return;
    syncing = true; stopRequested = false;
    const u = buildUI();
    u.progress(t("cs_scanning", { n: 0 }), "", { running: true });
    try {
      const first = await waitFor(() => articles().length || (NET() && NET().bookmarks.size), 15000);
      if (!first) { u.hideProgress(); if (opts.auto) notifyDone(false); else u.toast(t("cs_none"), t("fab_diag"), copyDiagnostics, 12000); return; }

      const base = Date.now();
      const seen = new Set();
      let order = 0, idle = 0, added = 0, knownRun = 0;
      const needDom = new Set();   // posts the network gave us without media/quote: top them up from the rendered card
      const toTop = () => { window.scrollTo(0, 0); const sc = XDOM.scroller(document, window, articles()[0]); if (sc && sc.scrollTo) sc.scrollTo(0, 0); };
      toTop();
      await sleep(400);

      while (!stopRequested) {
        const batch = [];
        // 1) the Bookmarks list X downloaded for itself (complete + ordered, independent of the page layout)
        if (NET()) for (const n of NET().bookmarks.values()) {
          if (seen.has(n.id)) continue;
          seen.add(n.id);
          if (!(n.media && n.media.length) && !n.hasVideo && !n.video && !n.quoted) needDom.add(n.id);
          batch.push(Object.assign({}, n, { addedAt: base - order++ }));   // keeps X's "most recently bookmarked first" order
        }
        // 2) fallback: whatever is rendered right now
        const patches = [];
        for (const a of articles()) {
          const pid = XDOM.postId(a);
          if (!pid || (seen.has(pid) && !needDom.has(pid))) continue;
          const it = scrape(a);
          if (!it) continue;
          if (seen.has(it.id)) {                                   // already saved from the network: add only what is missing
            needDom.delete(it.id);
            const extra = { id: it.id };
            for (const f of ["media", "video", "quoted", "hasVideo", "poster"]) { const v = it[f]; if (v && !(Array.isArray(v) && !v.length)) extra[f] = v; }
            if (Object.keys(extra).length > 1) patches.push(extra);
            continue;
          }
          seen.add(it.id);
          it.addedAt = base - order++;
          batch.push(it);
        }
        if (patches.length) await upsert(patches);
        if (batch.length) {
          const r = await upsert(batch);
          added += r.added;
          // quick mode: stop once we're deep into already-known bookmarks
          knownRun = r.added === 0 ? knownRun + r.known : 0;
          idle = 0;
        } else idle++;

        u.progress(t("cs_scanning", { n: seen.size }), `+${added}`, { running: true });
        if (mode === "quick" && knownRun >= 30) break;

        // scroll whatever container actually holds the feed (window today, an inner element if X changes its layout)
        const arts = articles(), last = arts[arts.length - 1];
        const sc = XDOM.scroller(document, window, last);
        const isWin = !sc || sc === document.scrollingElement || sc === document.documentElement || sc === document.body;
        const pos = () => (isWin ? window.scrollY : sc.scrollTop);
        const before = pos();
        const step = Math.round((isWin ? window.innerHeight : sc.clientHeight) * 0.85);
        if (isWin) window.scrollBy({ top: step, behavior: "instant" }); else sc.scrollBy({ top: step, behavior: "instant" });
        await sleep(950);
        if (pos() === before && last && last.scrollIntoView) { last.scrollIntoView({ block: "end", behavior: "instant" }); await sleep(500); }   // last-resort nudge
        const atBottom = isWin
          ? window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 6
          : sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 6;
        if (idle >= 7 || (atBottom && idle >= 3)) break;
      }

      await B.storage.local.set({ meta: { lastSync: Date.now(), lastCount: seen.size, lastMode: mode } });
      toTop();
      const msg = stopRequested ? t("cs_stopped", { n: seen.size }) : t("cs_done", { n: seen.size, a: added });
      u.progress(msg, "", { running: false, stoppable: false });
      setTimeout(() => u.hideProgress(), 2500);
      if (opts.auto) notifyDone(true, seen.size);
      else u.toast(msg, t("cs_manager"), () => B.runtime.sendMessage({ type: "open-manager" }), 9000);
    } catch (e) {
      console.warn("[X Bookmarks Pro] sync error", e);
      u.hideProgress();
      if (opts.auto) notifyDone(false);
    } finally {
      syncing = false;
    }
  }

  /* ───────────────────────── Live capture of new bookmarks ───────────────────────── */
  // Primary: X's own CreateBookmark / DeleteBookmark request (works whatever the button looks like).
  const handledByNet = new Map();   // id → timestamp, so the DOM fallback below doesn't double-handle
  async function onNetAction(a) {
    handledByNet.set(a.id, Date.now());
    const k = "b:" + a.id;
    try {
      if (a.op === "CreateBookmark") {
        let it = NET() && NET().byId.get(a.id);
        if (!it) {                                           // not seen in any API response → try the page
          const art = articles().find((x) => (x.innerHTML || "").includes("/status/" + a.id));
          it = art && scrape(art);
        }
        if (!it) return;
        await upsert([Object.assign({}, it, { addedAt: Date.now() })], { explicit: true });
        buildUI().toast(t("cs_saved"), t("cs_manager"), () => B.runtime.sendMessage({ type: "open-manager" }));
      } else {
        const cur = (await B.storage.local.get(k))[k];
        if (cur) { cur.xRemoved = true; await B.storage.local.set({ [k]: cur }); }
        buildUI().toast(t("cs_keep"));
      }
    } catch (err) { console.warn("[X Bookmarks Pro]", err); }
  }
  if (NET()) NET().onAction(onNetAction);

  // Fallback: click on X's bookmark button (found by test id OR by its accessible label; the network path above covers the rest).
  document.addEventListener("click", (e) => {
    const ctl = XDOM.bookmarkControl(e.target);
    if (!ctl) return;
    const art = ctl.btn.closest && (ctl.btn.closest('article[data-testid="tweet"], article[role="article"], article') || null);
    const host = art || (() => { let n = ctl.btn; for (let i = 0; i < 25 && n; i++, n = n.parentElement) if (XDOM.postId(n)) return n; return null; })();
    if (!host) return;
    const it = scrape(host);
    if (!it) return;
    setTimeout(async () => {
      const seenAt = handledByNet.get(it.id);
      if (seenAt && Date.now() - seenAt < 5000) return;
      try {
        const k = "b:" + it.id;
        const cur = (await B.storage.local.get(k))[k];
        const adding = ctl.hint ? ctl.hint === "add" : !(cur && !cur.trashed && !cur.xRemoved);   // unknown label → decide from what we already have
        if (adding) {
          await upsert([Object.assign(it, { addedAt: Date.now() })], { explicit: true });
          buildUI().toast(t("cs_saved"), t("cs_manager"), () => B.runtime.sendMessage({ type: "open-manager" }));
        } else {
          if (cur) { cur.xRemoved = true; await B.storage.local.set({ [k]: cur }); }
          buildUI().toast(t("cs_keep"));
        }
      } catch (err) { console.warn("[X Bookmarks Pro]", err); }
    }, 350);
  }, true);

  /* ───────────────────────── Boot ───────────────────────── */
  async function boot() {
    const st = await B.storage.local.get(["cfg", "pendingSync"]);
    if (st.cfg) cfg = Object.assign(cfg, st.cfg);
    I18N.setLang(cfg.lang);
    buildUI();
    const p = st.pendingSync;
    const fresh = p && Date.now() - p.at < 120000;
    if (fresh && isBookmarksPath(location.pathname)) {
      await B.storage.local.remove("pendingSync");
      runSync(p.mode, { auto: !!p.auto });
    } else if (fresh && p.auto) {
      // landed somewhere else (e.g. login page) → give up quietly so the background window can close
      setTimeout(async () => {
        const c = await B.storage.local.get("pendingSync");
        if (c.pendingSync && !syncing && !isBookmarksPath(location.pathname)) {
          await B.storage.local.remove("pendingSync");
          notifyDone(false);
        }
      }, 7000);
    }
  }

  // shared with inline.js (same isolated world)
  window.__xbp = { scrape, upsert, articles, t, buildUI, isXDark, copyDiagnostics, getCfg: () => cfg, ready: boot() };
})();
