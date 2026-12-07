/* X Bookmarks Pro – inline "save to collection" button on every post (runs on x.com) */
(async () => {
  "use strict";
  const X = window.__xbp;
  if (!X || window.__xbpInline) return;
  window.__xbpInline = true;
  await X.ready;
  if (typeof browser === "undefined" && typeof chrome !== "undefined") globalThis.browser = chrome;
  const B = globalThis.browser || globalThis.chrome;
  const { scrape, upsert, articles, t, buildUI, isXDark, getCfg } = X;
  const esc = BM.escapeHtml;

  const PALETTE = ["#d93025", "#f9ab00", "#188038", "#1a73e8", "#8e24aa", "#e8710a", "#00897b", "#c2185b"];
  const P = {
    add: "M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-1 9h-4v4h-2v-4H9V9h4V5h2v4h4v2z",
    done: "M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8.53 12L8 10.5l1.4-1.41 2.07 2.08 4.13-4.16L17 8.43 11.47 14zM4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6z",
    star: "M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z",
    starO: "M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z",
    check: "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
    plus: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",
    open: "M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"
  };
  const svg = (p, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="currentColor"><path d="${p}"/></svg>`;

  /* ───────── Theme for the injected button ───────── */
  const style = document.createElement("style");
  style.id = "xbp-inline-style";
  document.head.appendChild(style);
  function applyButtonTheme() {
    const k = BM.themeTokens(getCfg().hue, isXDark());
    style.textContent = `
.xbp-wrap{display:flex;align-items:center;justify-content:center;min-width:34px}
.xbp-wrap.xbp-float{position:absolute;top:6px;inset-inline-end:8px;z-index:5;min-width:0}
.xbp-btn{width:34px;height:34px;border-radius:50%;border:0;background:transparent;color:var(--x-fg-secondary,rgb(113,118,123));cursor:pointer;
  display:inline-grid;place-items:center;transition:background .15s,color .15s;padding:0;outline-offset:2px}
.xbp-btn:hover,.xbp-btn:focus-visible{background:color-mix(in srgb,${k.primary} 14%,transparent);color:${k.primary}}
.xbp-btn.on{color:${k.primary}}
.xbp-btn svg{display:block}`;
  }
  applyButtonTheme();

  /* ───────── Helpers ───────── */
  const tweetId = (a) => XDOM.postId(a);
  const getItem = async (id) => (await B.storage.local.get("b:" + id))["b:" + id] || null;
  const putItem = (it) => B.storage.local.set({ ["b:" + it.id]: it });
  const getCols = async () => (await B.storage.local.get("cols")).cols || [];

  /* ───────── Inject buttons ───────── */
  function inject() {
    const fresh = [];
    for (const a of articles()) {
      if (a.querySelector(".xbp-wrap")) continue;
      if (!tweetId(a)) continue;                       // ads, "who to follow" cards … have no post id
      const bar = XDOM.actionBar(a);                   // normal case: sits in the action bar next to reply / like
      const w = document.createElement("div");
      w.className = "xbp-wrap";
      const b = document.createElement("button");
      b.type = "button"; b.className = "xbp-btn";
      b.title = t("in_btn_title"); b.setAttribute("aria-label", t("in_btn_title"));
      b.innerHTML = svg(P.add);
      b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); openPop(b, a); });
      ["mousedown", "pointerdown", "pointerup", "mouseup"].forEach((ev) => b.addEventListener(ev, (e) => e.stopPropagation()));
      w.appendChild(b);
      if (bar) bar.appendChild(w);
      else {                                           // X changed its layout: float in the corner so the feature never disappears
        w.classList.add("xbp-float");
        try { if (getComputedStyle(a).position === "static") a.style.position = "relative"; } catch (e) {}
        a.appendChild(w);
      }
      fresh.push(a);
    }
    if (fresh.length) refreshStates(fresh);
  }

  function paintButton(a, it) {
    const b = a.querySelector(".xbp-btn"); if (!b) return;
    const saved = !!(it && !it.trashed);
    b.classList.toggle("on", saved);
    b.innerHTML = svg(saved ? P.done : P.add);
  }

  async function refreshStates(arts) {
    const ids = arts.map((a) => { const id = tweetId(a); if (id) a.dataset.xbpId = id; return id; }).filter(Boolean);
    if (!ids.length) return;
    const got = await B.storage.local.get(ids.map((i) => "b:" + i));
    arts.forEach((a) => { if (a.dataset.xbpId) paintButton(a, got["b:" + a.dataset.xbpId]); });
  }

  B.storage.onChanged.addListener((ch, area) => {
    if (area !== "local") return;
    if (ch.cfg) { Object.assign(getCfg(), ch.cfg.newValue || {}); applyButtonTheme(); }
    const changed = Object.keys(ch).filter((k) => k.startsWith("b:"));
    if (!changed.length) return;
    document.querySelectorAll('[data-xbp-id]').forEach((a) => {
      const k = "b:" + a.dataset.xbpId;
      if (ch[k]) paintButton(a, ch[k].newValue);
    });
  });

  let timer = null;
  new MutationObserver(() => { if (!timer) timer = setTimeout(() => { timer = null; inject(); }, 250); })
    .observe(document.body, { childList: true, subtree: true });
  inject();

  /* ───────── Popover (Shadow DOM, Material 3) ───────── */
  let host = null, root = null, wrap = null, state = null, anchor = null;

  function ensureHost() {
    if (host) return;
    host = document.createElement("div");
    host.id = "xbp-pop-host";
    host.style.cssText = "all:initial;position:fixed;z-index:2147483001;left:0;top:0;";
    root = host.attachShadow({ mode: "open" });
    document.documentElement.appendChild(host);
    // keep X's keyboard shortcuts & click handlers out of our UI
    ["keydown", "keyup", "keypress"].forEach((ev) => root.addEventListener(ev, (e) => e.stopPropagation()));
    root.addEventListener("click", (e) => e.stopPropagation());
    document.addEventListener("pointerdown", (e) => {
      if (wrap && !e.composedPath().includes(host) && !(anchor && e.composedPath().includes(anchor))) closePop();
    }, true);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePop(); }, true);
    window.addEventListener("scroll", () => closePop(), { passive: true });
    window.addEventListener("resize", () => closePop());
  }

  function closePop() { if (wrap) { wrap.remove(); wrap = null; state = null; } }

  async function openPop(btn, article) {
    ensureHost();
    if (wrap && anchor === btn) { closePop(); return; }
    closePop();
    const it = scrape(article);
    if (!it) return;
    anchor = btn;
    const [saved, cols] = await Promise.all([getItem(it.id), getCols()]);
    state = { it, saved, cols, article, adding: false };
    render();
    position();
  }

  async function ensureSaved() {
    if (!state.saved || state.saved.trashed) {
      await upsert([Object.assign({}, state.it, { addedAt: Date.now() })], { explicit: true });
      state.saved = await getItem(state.it.id);
    }
    return state.saved;
  }

  async function mutateSaved(fn) {
    const cur = await ensureSaved();
    const next = Object.assign({}, cur); fn(next);
    await putItem(next);
    state.saved = next;
    paintButton(state.article, next);
  }

  async function toggleSave() {
    if (state.saved && !state.saved.trashed) {
      await mutateSaved((c) => { c.trashed = true; c.trashedAt = Date.now(); });
    } else {
      await ensureSaved();
      paintButton(state.article, state.saved);
    }
    render();
  }

  async function toggleCol(id) {
    const col = state.cols.find((c) => c.id === id); if (!col) return;
    let added = false;
    await mutateSaved((c) => {
      const set = new Set(c.collections || []);
      if (set.has(id)) set.delete(id); else { set.add(id); added = true; }
      c.collections = [...set];
    });
    render();
    buildUI().toast(t(added ? "in_added" : "in_removed", { c: col.name }), t("cs_manager"), () => B.runtime.sendMessage({ type: "open-manager" }));
  }

  async function createCol(name) {
    name = name.trim().slice(0, 40); if (!name) return;
    const col = { id: "c" + Date.now().toString(36), name, color: PALETTE[state.cols.length % PALETTE.length] };
    state.cols = [...state.cols, col];
    await B.storage.local.set({ cols: state.cols });
    state.adding = false;
    await toggleCol(col.id);
  }

  async function toggleStar() {
    await mutateSaved((c) => { c.starred = !c.starred; });
    render();
  }

  function render() {
    if (!state) return;
    const cfg = getCfg(), dark = isXDark(), k = BM.themeTokens(cfg.hue, dark), rtl = cfg.lang === "fa";
    const saved = state.saved && !state.saved.trashed ? state.saved : null;
    const sel = new Set(saved ? saved.collections || [] : []);
    const oldInput = root.getElementById && root.getElementById("newName");
    const keep = oldInput ? oldInput.value : "";

    const rows = state.cols.map((c) => `
      <button class="row" data-col="${esc(c.id)}" role="menuitemcheckbox" aria-checked="${sel.has(c.id)}">
        <span class="cb ${sel.has(c.id) ? "on" : ""}">${sel.has(c.id) ? svg(P.check, 14) : ""}</span>
        <i class="dot" style="background:${esc(c.color)}"></i><span class="lbl">${esc(c.name)}</span>
      </button>`).join("");

    const add = state.adding
      ? `<div class="newrow"><input id="newName" maxlength="40" placeholder="${esc(t("col_name"))}" autocomplete="off" value="${esc(keep)}"><button class="tb" data-act="create">${esc(t("dlg_create"))}</button></div>`
      : `<button class="row" data-act="new"><span class="plus">${svg(P.plus, 18)}</span><span class="lbl">${esc(t("col_new"))}</span></button>`;

    root.innerHTML = `
<style>
*{box-sizing:border-box}
.pop{position:fixed;width:300px;max-height:min(480px,calc(100vh - 16px));overflow:auto;border-radius:20px;background:${k.surfaceHigh};color:${k.onSurface};
  box-shadow:0 8px 24px ${k.shadow},0 1px 4px ${k.shadow};padding:8px 0;direction:${rtl ? "rtl" : "ltr"};
  font:400 14px/20px Roboto,"Segoe UI",Vazirmatn,Tahoma,system-ui,sans-serif;animation:pop .18s cubic-bezier(.2,0,0,1)}
@keyframes pop{from{opacity:0;transform:scale(.94)}}
.head{display:flex;align-items:center;gap:8px;padding:4px 8px 4px 16px;padding-inline:16px 8px}
.head b{flex:1;font-weight:500;font-size:14px}
.ib{width:36px;height:36px;border:0;border-radius:50%;background:transparent;color:${saved && saved.starred ? "#f9ab00" : k.onSurfaceVariant};cursor:pointer;display:grid;place-items:center}
.ib:hover{background:color-mix(in srgb,${k.onSurface} 8%,transparent)}
.sw{display:flex;align-items:center;gap:12px;width:100%;border:0;background:none;color:inherit;font:inherit;text-align:start;cursor:pointer;padding:10px 16px}
.sw:hover,.row:hover{background:color-mix(in srgb,${k.onSurface} 8%,transparent)}
.sw .txt{flex:1}
.sw small{display:block;font-size:12px;line-height:16px;color:${k.onSurfaceVariant}}
.track{position:relative;width:44px;height:26px;border-radius:13px;flex:none;border:2px solid ${k.outline};background:${k.surfaceContainer};transition:all .2s}
.track i{position:absolute;top:50%;inset-inline-start:4px;width:12px;height:12px;border-radius:50%;background:${k.outline};transform:translateY(-50%);transition:all .2s cubic-bezier(.2,0,0,1)}
.track.on{background:${k.primary};border-color:${k.primary}}
.track.on i{inset-inline-start:20px;width:18px;height:18px;background:${k.onPrimary}}
.sec{padding:10px 16px 4px;font-size:12px;font-weight:500;letter-spacing:.08em;color:${k.primary}}
.list{max-height:230px;overflow:auto}
.row{display:flex;align-items:center;gap:12px;width:100%;border:0;background:none;color:inherit;font:inherit;text-align:start;cursor:pointer;padding:0 16px;height:44px}
.row .lbl{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cb{width:18px;height:18px;border-radius:2px;border:2px solid ${k.onSurfaceVariant};display:grid;place-items:center;flex:none;color:${k.onPrimary}}
.cb.on{background:${k.primary};border-color:${k.primary}}
.dot{width:12px;height:12px;border-radius:50%;flex:none;display:inline-block}
.plus{width:18px;display:grid;place-items:center;color:${k.primary}}
.row[data-act=new]{color:${k.primary};font-weight:500}
.newrow{display:flex;align-items:center;gap:8px;padding:6px 12px 6px 16px;padding-inline:16px 12px}
.newrow input{flex:1;min-width:0;height:40px;padding:0 12px;border:1px solid ${k.outline};border-radius:4px;background:transparent;color:${k.onSurface};font:inherit;outline:none}
.newrow input:focus{border-color:${k.primary};box-shadow:0 0 0 1px ${k.primary}}
.tb{border:0;background:none;color:${k.primary};font:500 14px/20px inherit;padding:8px 12px;border-radius:16px;cursor:pointer}
.tb:hover{background:color-mix(in srgb,${k.primary} 10%,transparent)}
hr{border:0;border-top:1px solid ${k.outlineVariant};margin:6px 0}
.foot{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 8px 2px 16px;padding-inline:16px 8px}
.foot span{font-size:11px;line-height:14px;color:${k.onSurfaceVariant};flex:1}
.none{padding:6px 16px 10px;color:${k.onSurfaceVariant};font-size:13px}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>
<div class="pop" role="menu">
  <div class="head"><b>X Bookmarks Pro</b>
    <button class="ib" data-act="star" title="${esc(t(saved && saved.starred ? "act_unstar" : "act_star"))}" aria-label="${esc(t("act_star"))}">${svg(saved && saved.starred ? P.star : P.starO, 22)}</button>
  </div>
  <button class="sw" data-act="save" role="switch" aria-checked="${!!saved}">
    <span class="txt">${esc(t("in_save"))}<small>${esc(t("in_local_hint"))}</small></span>
    <span class="track ${saved ? "on" : ""}"><i></i></span>
  </button>
  <hr>
  <div class="sec">${esc(t("cols_label"))}</div>
  <div class="list">${rows || `<div class="none">${esc(t("cols_none"))}</div>`}</div>
  ${add}
  <hr>
  <div class="foot"><span></span><button class="tb" data-act="open">${esc(t("fab_open"))}</button></div>
</div>`;
    wrap = root.querySelector(".pop");
    wrap.addEventListener("click", onClick);
    const inp = root.getElementById("newName");
    if (inp) {
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); createCol(inp.value); } });
      inp.focus();
    }
    position();
  }

  function onClick(e) {
    const col = e.target.closest("[data-col]");
    if (col) return void toggleCol(col.dataset.col);
    const a = e.target.closest("[data-act]");
    if (!a) return;
    switch (a.dataset.act) {
      case "save": return void toggleSave();
      case "star": return void toggleStar();
      case "new": state.adding = true; render(); return;
      case "create": return void createCol((root.getElementById("newName") || {}).value || "");
      case "open": B.runtime.sendMessage({ type: "open-manager" }); closePop(); return;
    }
  }

  function position() {
    if (!wrap || !anchor) return;
    const r = anchor.getBoundingClientRect();
    const w = 300, h = wrap.offsetHeight || 320;
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(8, Math.min(left, innerWidth - w - 8));
    let top = r.bottom + 6;
    if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 6);
    wrap.style.left = left + "px";
    wrap.style.top = top + "px";
  }
})();
