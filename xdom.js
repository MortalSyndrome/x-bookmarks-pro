/* X Bookmarks Pro – DOM adapter (isolated world).
   Every piece of information is read through an ORDERED LIST OF STRATEGIES: first the selectors that
   worked historically (data-testid …), then structural / semantic fallbacks that survive a redesign
   (links that point at /status/<id>, <time>, pbs.twimg.com image URLs, ARIA roles and labels, …).
   The strategy that won is remembered in `health` so diagnostics can show what broke. */
(function (root) {
  "use strict";

  const ARTICLE_SEL = 'article[data-testid="tweet"], article[role="article"]';
  const STATUS_HREF = /^(?:https?:\/\/[^/]+)?\/([^/?#]+)\/status(?:es)?\/(\d+)(?:[/?#].*)?$/;
  const PROFILE_HREF = /^(?:https?:\/\/(?:www\.)?(?:x|twitter)\.com)?\/([A-Za-z0-9_]{1,15})\/?$/;
  const RESERVED = new Set(["home", "explore", "i", "notifications", "messages", "search", "settings", "compose", "hashtag", "intent", "share", "login", "logout", "tos", "privacy", "about", "jobs"]);
  const BOOKMARK_RE = /bookmark|نشانک|بوکمارک/i;

  const health = {};
  const safe = (fn, d) => { try { const v = fn(); return v === undefined ? d : v; } catch (e) { return d; } };
  const q = (el, sel) => safe(() => el.querySelector(sel), null);
  const qa = (el, sel) => safe(() => Array.from(el.querySelectorAll(sel)), []);
  const hrefOf = (a) => safe(() => a.getAttribute("href") || "", "");
  const txt = (n) => safe(() => String(n.innerText != null ? n.innerText : n.textContent || ""), "");
  const BM = () => root.BM;

  /** Try each strategy in order; remember which one won (-1 = none). */
  function first(field, fns) {
    for (let i = 0; i < fns.length; i++) {
      const v = safe(fns[i], null);
      if (Array.isArray(v) ? v.length : v) { health[field] = i; return v; }
    }
    health[field] = -1;
    return null;
  }

  /* ───────── Finding posts ───────── */
  function hasStatusTime(n) { return !!q(n, "a[href*='/status/'] time"); }

  /** Last resort: group by <time> links that point at /status/<id>, climbing to the largest ancestor holding a single post. */
  function structuralPosts(doc) {
    const out = [], seen = new Set();
    const timeIds = (scope) => {
      const ids = new Set();
      qa(scope, "a[href*='/status/'] time").forEach((t) => { const a = t.closest("a"); const m = a && STATUS_HREF.exec(hrefOf(a)); if (m) ids.add(m[2]); });
      return ids;
    };
    for (const t of qa(doc, "a[href*='/status/'] time")) {
      const a = t.closest("a");
      if (!a || !STATUS_HREF.test(hrefOf(a))) continue;
      let node = a, best = null;
      for (let i = 0; i < 25 && node.parentElement; i++) {
        const p = node.parentElement;
        if (p === doc.body || p === doc.documentElement || safe(() => p.matches("main,[role='main'],[role='feed']"), false)) break;
        if (timeIds(p).size > 1) break;
        node = p; best = p;
      }
      const c = best || a.parentElement;
      if (c && !seen.has(c)) { seen.add(c); out.push(c); }
    }
    return out;
  }

  function findPosts(doc) {
    doc = doc || root.document;
    const tries = [
      () => Array.from(doc.querySelectorAll(ARTICLE_SEL)),
      () => Array.from(doc.querySelectorAll("article")),
      () => Array.from(doc.querySelectorAll('[data-testid="cellInnerDiv"]')).filter(hasStatusTime),
      () => structuralPosts(doc)
    ];
    for (let i = 0; i < tries.length; i++) {
      const l = safe(tries[i], []);
      if (l.length) { health.posts = i; return l; }
    }
    health.posts = -1;
    return [];
  }

  /* ───────── Reading one post ───────── */
  function statusLink(el) {
    return first("link", [
      () => { const t = q(el, "a[href*='/status/'] time"); return t && t.closest("a"); },
      () => qa(el, "a[href*='/status/']").find((x) => /\/status\/\d+$/.test(hrefOf(x))),
      () => qa(el, "a[href]").find((x) => STATUS_HREF.test(hrefOf(x)) && q(x, "time")),
      () => qa(el, "a[href]").find((x) => STATUS_HREF.test(hrefOf(x)))
    ]);
  }

  function postId(el) {
    const l = statusLink(el);
    const m = l && STATUS_HREF.exec(hrefOf(l));
    return m ? m[2] : null;
  }

  const notChrome = (n) => !safe(() => n.closest('[role="group"],time,[data-testid="User-Name"]'), null);
  const longest = (list) => list.reduce((b, n) => (!b || txt(n).trim().length > txt(b).trim().length ? n : b), null);

  function textEl(el) {
    return first("text", [
      () => q(el, '[data-testid="tweetText"]'),
      () => q(el, "div[lang][dir]"),
      () => longest(qa(el, "[lang]").filter(notChrome).filter((n) => txt(n).trim())),
      () => longest(qa(el, "[dir]").filter(notChrome).filter((n) => !q(n, "[dir]") && txt(n).trim()))
    ]);
  }

  const upgradeImg = (src) => {
    try { const u = new URL(src); if (u.searchParams.has("name")) u.searchParams.set("name", "medium"); return u.toString(); }
    catch (e) { return src; }
  };
  const cnt = (el, sel) => { const n = q(el, sel); return n ? BM().parseCount(txt(n).trim()) : 0; };
  function aria(el, re) {
    for (const n of qa(el, "[aria-label]")) { const m = re.exec(n.getAttribute("aria-label") || ""); if (m) return BM().parseCount(m[1]); }
    return 0;
  }

  function profileAnchors(el) {
    return qa(el, "a[href]").filter((a) => { const m = PROFILE_HREF.exec(hrefOf(a)); return m && !RESERVED.has(m[1].toLowerCase()); });
  }

  /* The quoted post card inside a post. */
  function quoteBox(el) {
    return first("quote", [
      () => q(el, '[data-testid="quoteTweet"]'),
      () => qa(el, '[role="link"]').find((n) => q(n, '[data-testid="User-Name"]') && (q(n, "[lang]") || q(n, "time"))),
      () => qa(el, '[role="link"]').find((n) => q(n, "[lang]") && /@\w/.test(txt(n)) && !q(n, "a[href^='/']"))
    ]);
  }

  function parseQuote(box) {
    if (!box) return null;
    const un = q(box, '[data-testid="User-Name"]');
    const head = txt(un || box).trim();
    const hm = /@([A-Za-z0-9_]{1,15})/.exec(head);                   // works with or without line breaks between name and @handle
    const handle = hm ? hm[1] : "";
    const before = hm ? head.slice(0, hm.index) : head.split("\n")[0];
    const name = before.split("\n").map((l) => l.trim()).filter((l) => l && l !== "·")[0] || handle;
    const te = q(box, '[data-testid="tweetText"]') || longest(qa(box, "[lang]").filter((n) => txt(n).trim()));
    const text = te ? txt(te).trim().slice(0, 4000) : "";
    const media = qa(box, 'img[src*="pbs.twimg.com/media"]').map((i) => i.src).map(upgradeImg);
    const av = q(box, 'img[src*="pbs.twimg.com/profile_images"]');
    const timeEl = q(box, "time");
    if (!handle && !text && !media.length) return null;
    return {
      id: "", handle, name, avatar: av ? av.src : "", text, time: timeEl ? timeEl.getAttribute("datetime") || "" : "",
      media: Array.from(new Set(media)), hasVideo: !!q(box, "video, [data-testid=\"videoPlayer\"]"), url: handle ? `https://x.com/${handle}` : ""
    };
  }

  function parsePost(el) {
    const link = statusLink(el);
    if (!link) return null;
    const m = STATUS_HREF.exec(hrefOf(link));
    if (!m) return null;
    const id = m[2];
    const timeEl = q(el, "a[href*='/status/'] time") || q(link, "time") || q(el, "time[datetime]");

    const un = q(el, '[data-testid="User-Name"]');
    let handle = m[1];
    if (handle === "i") {
      const ua = un && qa(un, "a[href^='/']").find((x) => /^\/[^/]+$/.test(hrefOf(x)));
      const pa = ua || profileAnchors(el)[0];
      if (pa) handle = hrefOf(pa).replace(/^https?:\/\/[^/]+/, "").slice(1).replace(/\/$/, "");
    }
    let name = un ? (txt(un).split("\n")[0] || handle).trim() : "";
    if (!name) {
      const a = profileAnchors(el).find((x) => txt(x).trim() && !txt(x).trim().startsWith("@"));
      name = a ? txt(a).split("\n")[0].trim() : handle;
    }

    const te = textEl(el);
    const text = te ? txt(te).trim().slice(0, 12000) : "";
    const lang = te ? safe(() => te.getAttribute("lang"), "") || "" : "";

    const qBox = quoteBox(el);
    const inQuote = (n) => !!(qBox && safe(() => qBox.contains(n), false));
    const media = first("media", [
      () => qa(el, '[data-testid="tweetPhoto"] img'),
      () => qa(el, 'img[src*="pbs.twimg.com/media"]')
    ]) || [];
    const mediaUrls = media.filter((i) => !inQuote(i)).map((i) => i.src).filter((s) => /pbs\.twimg\.com\/media/.test(s)).map(upgradeImg);
    const video = first("video", [
      () => q(el, '[data-testid="videoPlayer"] video, [data-testid="videoComponent"] video'),
      () => qa(el, "video").find((v) => !inQuote(v))
    ]);
    const hasVideo = !!(video || q(el, '[data-testid="videoPlayer"]') || q(el, 'img[src*="ext_tw_video_thumb"], img[src*="amplify_video_thumb"]'));

    const links = [];
    if (te) {
      qa(te, "a[href^='https://t.co/']").forEach((x) => links.push({ url: x.href, label: txt(x).trim() }));
      if (!links.length) qa(te, "a[href^='http']").forEach((x) => { if (!/^https?:\/\/(?:www\.)?(?:x|twitter)\.com\//.test(x.href)) links.push({ url: x.href, label: txt(x).trim() }); });
    }
    const card = q(el, '[data-testid="card.wrapper"] a[href]') || qa(el, "a[href^='https://t.co/']").find((x) => !te || !te.contains(x));
    if (card && !links.some((l) => l.url === card.href)) links.push({ url: card.href, label: "" });

    const av = first("avatar", [
      () => q(el, '[data-testid="Tweet-User-Avatar"] img'),
      () => q(el, 'img[src*="pbs.twimg.com/profile_images"]')
    ]);

    const quoted = parseQuote(qBox);
    return {
      id, handle, name,
      avatar: av ? av.src : "",
      verified: !!(q(el, '[data-testid="icon-verified"]') || q(el, 'svg[aria-label*="erified"], [aria-label*="erified"]')),
      text, lang,
      time: timeEl ? timeEl.getAttribute("datetime") || "" : "",
      url: `https://x.com/${handle}/status/${id}`,
      media: Array.from(new Set(mediaUrls)),
      hasVideo,
      poster: video ? video.poster || "" : "",
      links,
      ...(quoted ? { quoted } : {}),
      stats: {
        replies: cnt(el, '[data-testid="reply"]') || aria(el, /([\d.,KMkm]+)\s+repl/i),
        reposts: cnt(el, '[data-testid="retweet"], [data-testid="unretweet"]') || aria(el, /([\d.,KMkm]+)\s+(?:repost|retweet)/i),
        likes: cnt(el, '[data-testid="like"], [data-testid="unlike"]') || aria(el, /([\d.,KMkm]+)\s+like/i),
        views: cnt(el, 'a[href$="/analytics"]') || aria(el, /([\d.,KMkm]+)\s+view/i)
      }
    };
  }

  /* ───────── Action bar + bookmark button ───────── */
  function actionBar(el) {
    return first("bar", [
      () => qa(el, '[role="group"]').reverse().find((g) => q(g, '[data-testid="reply"], [data-testid="like"], [data-testid="unlike"]')),
      () => qa(el, '[role="group"]').reverse().find((g) => qa(g, 'button,[role="button"]').length >= 3),
      () => qa(el, '[role="toolbar"]').reverse()[0]
    ]);
  }

  /** Is `target` (or an ancestor) X's own bookmark control? → { btn, hint: "add" | "remove" | "" } */
  function bookmarkControl(target) {
    if (!target || safe(() => target.closest(".xbp-wrap, #xbp-host, #xbp-pop-host"), null)) return null;
    let n = target;
    for (let i = 0; i < 6 && n && n.getAttribute; i++, n = n.parentElement) {
      const tid = n.getAttribute("data-testid");
      if (tid === "bookmark") return { btn: n, hint: "add" };
      if (tid === "removeBookmark") return { btn: n, hint: "remove" };
    }
    n = target;
    for (let i = 0; i < 6 && n && n.getAttribute; i++, n = n.parentElement) {
      const isBtn = n.tagName === "BUTTON" || n.getAttribute("role") === "button";
      if (!isBtn) continue;
      if (BOOKMARK_RE.test((n.getAttribute("aria-label") || "") + " " + (n.getAttribute("data-testid") || ""))) {
        const p = n.getAttribute("aria-pressed");
        return { btn: n, hint: p === "true" ? "remove" : p === "false" ? "add" : "" };
      }
    }
    return null;
  }

  /* ───────── Scrolling container (X may scroll an inner element instead of the window) ───────── */
  function scroller(doc, win, anchorEl) {
    const can = (n) => { try { return /(auto|scroll|overlay)/.test(win.getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 50; } catch (e) { return false; } };
    let n = anchorEl && anchorEl.parentElement;
    while (n && n !== doc.body && n !== doc.documentElement) { if (can(n)) return n; n = n.parentElement; }
    return doc.scrollingElement || doc.documentElement;
  }

  /* ───────── Diagnostics: data-free structure of a post ───────── */
  function skeleton(el, limit) {
    const budget = { left: limit || 160 };
    const kind = (h) => (!h ? "" : STATUS_HREF.test(h) ? "status" : /\/hashtag\//.test(h) ? "hashtag" : /^\/[A-Za-z0-9_]{1,15}$/.test(h.replace(/^https?:\/\/[^/]+/, "")) ? "profile" : /^https?:\/\/t\.co\//.test(h) ? "t.co" : "other");
    function walk(n, d) {
      if (budget.left-- <= 0 || d > 14) return null;
      const o = { t: String(n.tagName || "").toLowerCase() };
      const role = safe(() => n.getAttribute("role"), null), tid = safe(() => n.getAttribute("data-testid"), null);
      if (role) o.role = role;
      if (tid) o.tid = tid;
      if (safe(() => n.hasAttribute("aria-label"), false)) o.aria = 1;
      if (safe(() => n.hasAttribute("lang"), false)) o.lang = 1;
      if (safe(() => n.hasAttribute("dir"), false)) o.dir = 1;
      if (o.t === "a") o.href = kind(hrefOf(n));
      if (o.t === "img") { const s = safe(() => n.src, ""); o.img = /profile_images/.test(s) ? "avatar" : /\/media\//.test(s) ? "media" : /thumb/.test(s) ? "thumb" : "other"; }
      if (o.t === "svg") return o;
      const kids = Array.from(n.children || []).map((c) => walk(c, d + 1)).filter(Boolean);
      if (kids.length) o.c = kids;
      else { const L = txt(n).trim().length; if (L) o.len = L < 10 ? "<10" : L < 100 ? "<100" : ">=100"; }
      return o;
    }
    return walk(el, 0);
  }

  const api = { ARTICLE_SEL, findPosts, parsePost, postId, statusLink, actionBar, bookmarkControl, scroller, skeleton, health: () => Object.assign({}, health), isBookmarksPath: (p) => /^\/(i\/)?bookmarks(\/|$)/.test(String(p || "")) };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.XDOM = api;
})(typeof window !== "undefined" ? window : globalThis);
