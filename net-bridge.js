/* X Bookmarks Pro – net bridge (isolated world, document_start).
   Buffers what net-hook.js sees so content.js (which loads later) can use it. */
(() => {
  "use strict";
  if (window.__xbpNet) return;
  const MAX = 5000;
  const net = {
    byId: new Map(),        // every post seen in any X API response (id → normalized post)
    bookmarks: new Map(),   // posts that came from the Bookmarks list, in arrival order
    ops: new Map(),         // API operation name → { count, tweets, list, lastStatus } (for diagnostics)
    shapes: new Map(),      // operation → data-free structure sample (for diagnostics)
    actions: [],            // pending CreateBookmark / DeleteBookmark events
    listeners: new Set(),
    onAction(fn) { net.listeners.add(fn); return () => net.listeners.delete(fn); }
  };
  const cap = (m) => { while (m.size > MAX) m.delete(m.keys().next().value); };
  const ok = (t) => t && typeof t.id === "string" && /^\d+$/.test(t.id) && typeof t.text === "string";

  window.addEventListener("message", (e) => {
    if (e.source !== window || e.origin !== location.origin) return;
    const d = e.data;
    if (!d || d.__xbp !== 1) return;
    if (d.kind === "tweets" && Array.isArray(d.tweets)) {
      for (const t of d.tweets) {
        if (!ok(t)) continue;
        net.byId.set(t.id, t);
        if (d.bookmarks && !net.bookmarks.has(t.id)) net.bookmarks.set(t.id, t);
      }
      cap(net.byId); cap(net.bookmarks);
    } else if (d.kind === "bookmark-action" && (d.op === "CreateBookmark" || d.op === "DeleteBookmark") && /^\d+$/.test(String(d.id))) {
      const a = { op: d.op, id: String(d.id), at: Date.now() };
      net.listeners.forEach((fn) => { try { fn(a); } catch (err) {} });
    } else if (d.kind === "op" && typeof d.op === "string") {
      const o = net.ops.get(d.op) || { count: 0, tweets: 0, list: false, lastStatus: 0 };
      o.count++; o.tweets += Number(d.tweets) || 0; o.list = o.list || !!d.list; o.lastStatus = Number(d.status) || 0;
      net.ops.set(d.op, o);
      while (net.ops.size > 60) net.ops.delete(net.ops.keys().next().value);
    } else if (d.kind === "shape" && typeof d.op === "string" && net.shapes.size < 10) {
      net.shapes.set(d.op, { found: Number(d.found) || 0, tweet: d.tweet || null, response: d.response || null });
    }
  });

  window.__xbpNet = net;
})();
