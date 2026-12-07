/* X Bookmarks Pro – shared pure helpers (no DOM, no chrome.* here) */
(function (root) {
  "use strict";

  /* ───────────── Text normalisation (Persian/Arabic aware) ───────────── */
  function norm(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")      // harakat + tatweel
      .replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/ة/g, "ه")
      .replace(/[\u06F0-\u06F9]/g, (d) => d.charCodeAt(0) - 0x06F0)
      .replace(/[\u0660-\u0669]/g, (d) => d.charCodeAt(0) - 0x0660)
      .replace(/\u200c/g, "");                            // ZWNJ
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));
  }

  const WORD = /[\p{L}\p{N}_]/u;

  /** Turn raw tweet text into safe HTML with links, @mentions, #hashtags and <mark> highlights. */
  function linkify(text, terms) {
    text = String(text || "");
    const re = /https?:\/\/[^\s]+|@\w{1,15}|#[\p{L}\p{N}_]+/gu;
    let out = "", last = 0, m;
    const hl = (plain) => {
      let html = escapeHtml(plain);
      if (terms && terms.length) {
        for (const t of terms) {
          if (!t) continue;
          const rx = new RegExp(escapeHtml(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
          html = html.replace(rx, (x) => `<mark>${x}</mark>`);
        }
      }
      return html;
    };
    while ((m = re.exec(text))) {
      const prev = m.index > 0 ? text[m.index - 1] : "";
      let tok = m[0];
      const isUrl = tok[0] === "h";
      if (!isUrl && prev && WORD.test(prev)) continue;           // email-like / mid-word
      let trail = "";
      if (isUrl) {
        const t = tok.match(/[.,;:!?)\]»”'"،؛]+$/);
        if (t) { trail = t[0]; tok = tok.slice(0, -trail.length); }
      }
      out += hl(text.slice(last, m.index));
      if (isUrl) {
        const label = tok.replace(/^https?:\/\//, "").replace(/^www\./, "");
        out += `<a href="${escapeHtml(tok)}" target="_blank" rel="noopener noreferrer" class="ln">${hl(label.length > 42 ? label.slice(0, 41) + "…" : label)}</a>`;
      } else if (tok[0] === "@") {
        out += `<a href="#" class="mn" data-act="q" data-q="from:${escapeHtml(tok.slice(1))}">${hl(tok)}</a>`;
      } else {
        out += `<a href="#" class="ht" data-act="q" data-q="${escapeHtml(tok)}">${hl(tok)}</a>`;
      }
      out += escapeHtml(trail);
      last = m.index + m[0].length;
    }
    out += hl(text.slice(last));
    return out;
  }

  function hashtagsOf(text) {
    const out = [];
    const re = /(^|[^\p{L}\p{N}_])#([\p{L}\p{N}_]+)/gu;
    let m;
    while ((m = re.exec(text || ""))) out.push(m[2].toLowerCase());
    return out;
  }

  /* ───────────── Search query language ─────────────
     from:handle  tag:name  col:name  has:media|video|link|note|tag
     is:starred|archived|trashed  before:YYYY-MM-DD  after:YYYY-MM-DD
     "exact phrase"  -excluded  #hashtag                                */
  function parseQuery(q) {
    const p = { terms: [], phrases: [], not: [], from: [], tag: [], col: [], has: [], is: [], before: null, after: null, raw: [] };
    const re = /(-?)(?:([a-zA-Z]+):)?(?:"([^"]+)"|([^\s"]+))/g;
    let m;
    while ((m = re.exec(q || ""))) {
      const neg = m[1] === "-";
      let key = (m[2] || "").toLowerCase();
      const val = m[3] || m[4] || "";
      if (!val) continue;
      const known = ["from", "tag", "col", "collection", "has", "is", "before", "after"];
      if (key && !known.includes(key)) { // not an operator, e.g. "http:foo"
        p.terms.push(norm(m[0].replace(/^-/, ""))); p.raw.push(m[0].replace(/^-/, "")); continue;
      }
      if (key === "collection") key = "col";
      if (!key) {
        if (val[0] === "#" && val.length > 1) { p.tag.push(norm(val.slice(1))); p.raw.push(val); continue; }
        if (neg) { p.not.push(norm(val)); continue; }
        if (m[3]) { p.phrases.push(norm(val)); p.raw.push(val); } else { p.terms.push(norm(val)); p.raw.push(val); }
        continue;
      }
      if (neg) { p.not.push(norm(val)); continue; }
      if (key === "before" || key === "after") {
        if (/^\d{4}-\d{2}-\d{2}$/.test(val)) p[key] = val;
        continue;
      }
      p[key === "from" ? "from" : key].push(norm(val.replace(/^@/, "")));
    }
    return p;
  }

  function haystack(it) {
    if (it._h) return it._h;
    Object.defineProperty(it, "_h", {
      value: norm([it.text, it.name, it.handle, it.note, (it.tags || []).join(" ")].join(" ")),
      enumerable: false, configurable: true
    });
    return it._h;
  }

  function hasLink(it) {
    return (it.links && it.links.length > 0) || /https?:\/\//.test(it.text || "");
  }

  /** ctx.colByName: Map(normalised name → id) */
  function matches(it, p, ctx) {
    const h = haystack(it);
    for (const t of p.terms) if (!h.includes(t)) return false;
    for (const t of p.phrases) if (!h.includes(t)) return false;
    for (const t of p.not) if (h.includes(t)) return false;
    for (const f of p.from) {
      if (!norm(it.handle).includes(f) && !norm(it.name).includes(f)) return false;
    }
    if (p.tag.length) {
      const mine = (it.tags || []).map(norm);
      const hts = hashtagsOf(it.text);
      for (const t of p.tag) {
        if (!mine.includes(t) && !hts.includes(t) && !mine.some((x) => x.startsWith(t))) return false;
      }
    }
    for (const c of p.col) {
      const ids = [];
      ctx && ctx.colByName && ctx.colByName.forEach((id, name) => { if (name.includes(c)) ids.push(id); });
      if (!ids.some((id) => (it.collections || []).includes(id))) return false;
    }
    for (const x of p.has) {
      if (x === "media" && !((it.media && it.media.length) || it.hasVideo)) return false;
      if (x === "photo" && !(it.media && it.media.length)) return false;
      if (x === "video" && !it.hasVideo) return false;
      if (x === "quote" && !it.quoted) return false;
      if (x === "link" && !hasLink(it)) return false;
      if (x === "note" && !it.note) return false;
      if (x === "tag" && !(it.tags && it.tags.length)) return false;
    }
    for (const x of p.is) {
      if (x === "starred" && !it.starred) return false;
      if (x === "archived" && !it.archived) return false;
      if (x === "trashed" && !it.trashed) return false;
    }
    if (p.before || p.after) {
      const d = (it.time || "").slice(0, 10);
      if (!d) return false;
      if (p.before && !(d < p.before)) return false;
      if (p.after && !(d > p.after)) return false;
    }
    return true;
  }

  function sortItems(list, key) {
    const by = {
      saved: (a, b) => (b.addedAt || 0) - (a.addedAt || 0),
      savedAsc: (a, b) => (a.addedAt || 0) - (b.addedAt || 0),
      tweet: (a, b) => String(b.time || "").localeCompare(String(a.time || "")),
      likes: (a, b) => ((b.stats && b.stats.likes) || 0) - ((a.stats && a.stats.likes) || 0),
      author: (a, b) => String(a.handle || "").localeCompare(String(b.handle || ""))
    };
    return list.sort(by[key] || by.saved);
  }

  /* ───────────── Count parsing ("1.2K", "3M", "1,234", "۱۲۰") ───────────── */
  function parseCount(s) {
    if (s == null) return 0;
    s = norm(String(s)).replace(/[,\s٬]/g, "");
    const m = s.match(/^([\d.]+)([kmb])?$/i);
    if (!m) return 0;
    const mult = { k: 1e3, m: 1e6, b: 1e9 }[(m[2] || "").toLowerCase()] || 1;
    return Math.round(parseFloat(m[1]) * mult) || 0;
  }

  /* ───────────── Exporters ───────────── */
  function toCSV(items, cols) {
    const cn = new Map((cols || []).map((c) => [c.id, c.name]));
    const esc = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
    const head = ["id", "url", "handle", "name", "text", "tweet_date", "saved_at", "likes", "reposts", "replies", "views", "tags", "collections", "starred", "archived", "note", "quoted_url", "media_urls"];
    const rows = items.map((i) => [
      i.id, i.url, i.handle, i.name, i.text, i.time, i.addedAt ? new Date(i.addedAt).toISOString() : "",
      (i.stats || {}).likes || 0, (i.stats || {}).reposts || 0, (i.stats || {}).replies || 0, (i.stats || {}).views || 0,
      (i.tags || []).join("; "), (i.collections || []).map((c) => cn.get(c) || c).join("; "),
      i.starred ? 1 : 0, i.archived ? 1 : 0, i.note || "",
      (i.quoted && i.quoted.url) || "", [...(i.media || []), ...((i.video && i.video.src) ? [i.video.src] : [])].join(" ")
    ].map(esc).join(","));
    return "\ufeff" + [head.map(esc).join(","), ...rows].join("\r\n");
  }

  function toMarkdown(items, cols) {
    const cn = new Map((cols || []).map((c) => [c.id, c.name]));
    return items.map((i) => {
      const lines = [];
      lines.push(`### ${i.name || i.handle} (@${i.handle})`);
      lines.push("");
      lines.push((i.text || "").split("\n").map((l) => "> " + l).join("\n"));
      lines.push("");
      if (i.quoted) {
        const q = i.quoted;
        lines.push("");
        lines.push(`> **Quoting ${q.name || q.handle || ""}${q.handle ? " (@" + q.handle + ")" : ""}**${q.url ? " – " + q.url : ""}`);
        if (q.text) lines.push((q.text).split("\n").map((l) => ">> " + l).join("\n"));
      }
      (i.media || []).forEach((m) => lines.push(`![](${m})`));
      if (i.video && i.video.src) lines.push(`- Video: ${i.video.src}`);
      lines.push("");
      lines.push(`- Link: ${i.url}`);
      if (i.time) lines.push(`- Date: ${i.time.slice(0, 10)}`);
      if (i.tags && i.tags.length) lines.push(`- Tags: ${i.tags.map((t) => "#" + t.replace(/\s+/g, "_")).join(" ")}`);
      if (i.collections && i.collections.length) lines.push(`- Collections: ${i.collections.map((c) => cn.get(c) || c).join(", ")}`);
      if (i.note) lines.push(`- Note: ${i.note.replace(/\n/g, " ")}`);
      return lines.join("\n");
    }).join("\n\n---\n\n") + "\n";
  }

  function toJSON(items, cols) {
    const clean = items.map((i) => {
      const o = {};
      for (const k of Object.keys(i)) if (k[0] !== "_") o[k] = i[k];
      return o;
    });
    return JSON.stringify({ app: "x-bookmarks-pro", version: 1, exportedAt: new Date().toISOString(), collections: cols || [], bookmarks: clean }, null, 2);
  }

  /** Merge an imported JSON backup into existing items/collections. Returns {items:[...to write], cols, added, merged}. */
  function mergeImport(data, existing, cols) {
    const out = { items: [], cols: cols.slice(), added: 0, merged: 0 };
    if (!data || !Array.isArray(data.bookmarks)) throw new Error("bad-file");
    const idMap = new Map();
    for (const c of data.collections || []) {
      const hit = out.cols.find((x) => x.id === c.id) || out.cols.find((x) => norm(x.name) === norm(c.name));
      if (hit) idMap.set(c.id, hit.id);
      else { out.cols.push({ id: c.id, name: c.name, color: c.color }); idMap.set(c.id, c.id); }
    }
    for (const b of data.bookmarks) {
      if (!b || !b.id) continue;
      const id = String(b.id);
      const mappedCols = (b.collections || []).map((c) => idMap.get(c) || c);
      const old = existing.get(id);
      if (old) {
        const merged = Object.assign({}, old);
        merged.tags = Array.from(new Set([...(old.tags || []), ...(b.tags || [])]));
        merged.collections = Array.from(new Set([...(old.collections || []), ...mappedCols]));
        if (!old.note && b.note) merged.note = b.note;
        merged.starred = old.starred || !!b.starred;
        out.items.push(merged); out.merged++;
      } else {
        const o = Object.assign({}, b, { id, collections: mappedCols });
        out.items.push(o); out.added++;
      }
    }
    return out;
  }

  /* ───────────── Stats ───────────── */
  function computeStats(items) {
    const s = { total: items.length, starred: 0, withMedia: 0, withNotes: 0, withVideo: 0, authors: new Map(), hashtags: new Map(), tags: new Map(), months: new Map() };
    for (const i of items) {
      if (i.starred) s.starred++;
      if ((i.media && i.media.length) || i.hasVideo) s.withMedia++;
      if (i.hasVideo) s.withVideo++;
      if (i.note) s.withNotes++;
      const a = s.authors.get(i.handle) || { handle: i.handle, name: i.name, avatar: i.avatar, n: 0 };
      a.n++; if (i.avatar) a.avatar = i.avatar;
      s.authors.set(i.handle, a);
      for (const h of new Set(hashtagsOf(i.text))) s.hashtags.set(h, (s.hashtags.get(h) || 0) + 1);
      for (const t of i.tags || []) s.tags.set(t, (s.tags.get(t) || 0) + 1);
      if (i.time) { const k = i.time.slice(0, 7); s.months.set(k, (s.months.get(k) || 0) + 1); }
    }
    return s;
  }

  /* ───────────── Theme (Material 3 style tonal palette from one hue) ───────────── */
  function themeTokens(hue, dark) {
    const h = hue;
    const c = (s, l) => `hsl(${h} ${s}% ${l}%)`;
    const light = {
      primary: c(72, 38), onPrimary: "#fff",
      primaryContainer: c(92, 90), onPrimaryContainer: c(85, 12),
      secondaryContainer: c(38, 88), onSecondaryContainer: c(40, 14),
      surface: c(25, 99), surfaceLow: c(22, 96), surfaceContainer: c(18, 94), surfaceHigh: c(16, 91),
      onSurface: c(10, 10), onSurfaceVariant: c(10, 30), outline: c(8, 46), outlineVariant: c(14, 82),
      error: "#ba1a1a", onError: "#fff", errorContainer: "#ffdad6", onErrorContainer: "#410002",
      scrim: "rgba(0,0,0,.40)", shadow: "rgba(0,0,0,.18)"
    };
    const darkT = {
      primary: c(95, 80), onPrimary: c(90, 18),
      primaryContainer: c(80, 28), onPrimaryContainer: c(100, 90),
      secondaryContainer: c(22, 26), onSecondaryContainer: c(40, 90),
      surface: c(12, 9), surfaceLow: c(12, 11), surfaceContainer: c(12, 13), surfaceHigh: c(11, 17),
      onSurface: c(10, 90), onSurfaceVariant: c(10, 76), outline: c(8, 58), outlineVariant: c(10, 28),
      error: "#ffb4ab", onError: "#690005", errorContainer: "#93000a", onErrorContainer: "#ffdad6",
      scrim: "rgba(0,0,0,.55)", shadow: "rgba(0,0,0,.5)"
    };
    return dark ? darkT : light;
  }

  /* ───────────── Dates ───────────── */
  function dateFmt(lang, cal, opts) {
    const loc = (lang === "fa" ? "fa-IR" : "en-US") + "-u-ca-" + (cal || "gregory");
    try { return new Intl.DateTimeFormat(loc, opts); } catch (e) { return new Intl.DateTimeFormat("en-US", opts); }
  }

  function relTime(ts, lang) {
    const diff = (ts - Date.now()) / 1000;
    const units = [["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60]];
    const rtf = new Intl.RelativeTimeFormat(lang === "fa" ? "fa" : "en", { numeric: "auto" });
    for (const [u, sec] of units) if (Math.abs(diff) >= sec) return rtf.format(Math.round(diff / sec), u);
    return rtf.format(0, "second");
  }

  const api = { norm, escapeHtml, linkify, hashtagsOf, parseQuery, matches, sortItems, parseCount, toCSV, toMarkdown, toJSON, mergeImport, computeStats, themeTokens, dateFmt, relTime, hasLink };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.BM = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
