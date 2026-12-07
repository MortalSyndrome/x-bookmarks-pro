/* X Bookmarks Pro – network hook (runs in the PAGE world at document_start).
   It listens to the JSON X already downloads for its own UI and hands normalized posts to the
   extension. It only READS responses; it never sends requests of its own.

   v1.3 – schema-agnostic: posts are recognised by their *shape* (numeric rest_id + text), and every
   field is looked up with a list of known locations followed by a deep search, so renamed or moved
   keys, new wrappers and new endpoints keep working. */
(function (root) {
  "use strict";

  /* ───────── Pure helpers (unit-tested in Node) ───────── */
  const isObj = (v) => v && typeof v === "object";
  const str = (v) => (typeof v === "string" ? v : "");
  const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

  const SKIP_NESTED = new Set(["quoted_status_result", "retweeted_status_result", "quoted_status", "retweeted_status", "card", "tweet_card", "legacy_card", "edit_control"]);
  const USER_KEYS = ["user_results", "user_result", "author_results", "author_result", "user", "author"];
  const SKIP_FOR_TWEET = new Set([...SKIP_NESTED, ...USER_KEYS]);

  /** Breadth-first search (shallowest match wins). Returns the first node for which test(node) is truthy. */
  function bfsFind(start, test, skip, maxDepth) {
    if (!isObj(start)) return null;
    const limit = maxDepth || 8;
    let level = [start];
    for (let d = 0; d <= limit && level.length; d++) {
      const next = [];
      for (const n of level) {
        if (!Array.isArray(n)) { try { if (test(n)) return n; } catch (e) {} }
        for (const k of Object.keys(n)) {
          if (skip && skip.has(k)) continue;
          const v = n[k];
          if (isObj(v)) next.push(v);
        }
      }
      level = next;
    }
    return null;
  }
  /** First own value stored under any of `names` (any type), searching shallowest-first. */
  function findAny(start, names, skip, maxDepth) {
    const hit = bfsFind(start, (n) => names.some((k) => n[k] !== undefined && n[k] !== null), skip, maxDepth);
    if (!hit) return undefined;
    for (const k of names) if (hit[k] !== undefined && hit[k] !== null) return hit[k];
    return undefined;
  }

  function unwrapTweet(r) {
    if (!isObj(r)) return null;
    if (r.__typename === "TweetWithVisibilityResults" && isObj(r.tweet)) return r.tweet;
    if (isObj(r.tweet) && !r.legacy && !r.rest_id) return r.tweet;
    if (isObj(r.result) && !r.rest_id && !r.legacy) return unwrapTweet(r.result);
    return r;
  }

  function userRootOf(t) {
    const direct = t && t.core && t.core.user_results && t.core.user_results.result;
    let r = isObj(direct) ? direct : null;
    if (!r) {
      const holder = bfsFind(t, (n) => USER_KEYS.some((k) => isObj(n[k])), SKIP_NESTED, 4);
      if (holder) { const k = USER_KEYS.find((x) => isObj(holder[x])); const v = holder[k]; r = isObj(v.result) ? v.result : v; }
    }
    if (!isObj(r)) return {};
    return r.__typename === "UserWithVisibilityResults" && isObj(r.user) ? r.user : r;
  }

  function userOf(t) {
    const r = userRootOf(t);
    const leg = r.legacy || {}, core = r.core || {};
    const handle = str(core.screen_name) || str(leg.screen_name) || str(findAny(r, ["screen_name"], null, 4));
    const name = str(core.name) || str(leg.name) || str(findAny(r, ["name"], null, 4));
    let avatar = str((r.avatar || {}).image_url) || str(leg.profile_image_url_https);
    if (!avatar) {
      const holder = bfsFind(r, (n) => Object.keys(n).some((k) => /image_url|profile_image/i.test(k) && typeof n[k] === "string"), null, 4);
      if (holder) avatar = str(holder[Object.keys(holder).find((k) => /image_url|profile_image/i.test(k) && typeof holder[k] === "string")]);
    }
    const verified = !!(r.is_blue_verified || leg.verified || (r.verification || {}).verified || findAny(r, ["is_blue_verified", "verified"], null, 4));
    return { handle, name, avatar, verified };
  }

  const mediaUrl = (u, name) => {
    const m = /^(https:\/\/pbs\.twimg\.com\/media\/[^./?]+)\.(\w+)$/.exec(u || "");
    return m ? `${m[1]}?format=${m[2]}&name=${name}` : u;
  };

  function textOf(t) {
    const note = t.note_tweet && t.note_tweet.note_tweet_results && t.note_tweet.note_tweet_results.result;
    return { note, text: str(note && note.text) || str(findAny(t, ["full_text"], SKIP_FOR_TWEET, 5)) || str(findAny(t, ["text"], SKIP_FOR_TWEET, 3)) };
  }

  /** Does this object look like a post (numeric rest_id + some text field)? */
  function looksLikeTweet(raw) {
    const t = unwrapTweet(raw);
    if (!isObj(t) || Array.isArray(t)) return false;
    if (t.__typename === "User" || t.__typename === "UserUnavailable") return false;
    if (!/^\d+$/.test(str(t.rest_id) || str((t.legacy || {}).id_str))) return false;
    if (isObj(t.note_tweet)) return true;
    return typeof findAny(t, ["full_text"], SKIP_FOR_TWEET, 5) === "string";
  }


  /* ───────── Media: structural paths first, then a URL scan of the whole post (survives moved/renamed keys) ───────── */
  const normPhoto = (u) => {
    const m = /^(https:\/\/pbs\.twimg\.com\/media\/[^./?#]+)(?:\.(\w+))?(?:\?(.*))?$/.exec(u || "");
    if (!m) return null;
    const fmt = m[2] || ((/(?:^|&)format=(\w+)/.exec(m[3] || "") || [])[1]) || "jpg";
    return { key: m[1], url: `${m[1]}?format=${fmt}&name=medium` };
  };

  function pickMp4(list) {
    const byUrl = new Map();
    for (const v of list) { const p = byUrl.get(v.url); if (!p || (v.bitrate && !p.bitrate)) byUrl.set(v.url, v); }
    const arr = [...byUrl.values()];
    if (!arr.length) return null;
    const px = (u) => { const m = /\/(\d{2,4})x(\d{2,4})\//.exec(u); return m ? m[1] * m[2] : 0; };
    const withRate = arr.filter((v) => v.bitrate);
    if (withRate.length) {                                  // best quality that is still light enough for a card
      const ok = withRate.filter((v) => v.bitrate <= 2300000);
      return ok.length ? ok.reduce((a, b) => (b.bitrate > a.bitrate ? b : a)) : withRate.reduce((a, b) => (b.bitrate < a.bitrate ? b : a));
    }
    const withPx = arr.filter((v) => px(v.url));
    if (withPx.length) {
      const ok = withPx.filter((v) => px(v.url) <= 1280 * 720);
      return ok.length ? ok.reduce((a, b) => (px(b.url) > px(a.url) ? b : a)) : withPx.reduce((a, b) => (px(b.url) < px(a.url) ? b : a));
    }
    return arr[0];
  }

  /** Collect photos / mp4 variants / poster from everything inside the post, except quoted posts, cards and users. */
  function scanMedia(t) {
    const photos = [], mp4 = [], thumbs = [];
    let gif = false, ratio = 0, hasVideoType = false;
    (function walk(n, d) {
      if (d > 14 || !isObj(n)) return;
      if (Array.isArray(n)) { for (const x of n) walk(x, d + 1); return; }
      if (typeof n.url === "string" && /video\/mp4/.test(str(n.content_type))) mp4.push({ url: n.url, bitrate: num(n.bitrate) });
      if (n.type === "animated_gif") { gif = true; hasVideoType = true; }
      if (n.type === "video") hasVideoType = true;
      if (Array.isArray(n.aspect_ratio) && n.aspect_ratio.length === 2 && num(n.aspect_ratio[1])) ratio = num(n.aspect_ratio[0]) / num(n.aspect_ratio[1]);
      for (const k of Object.keys(n)) {
        if (SKIP_FOR_TWEET.has(k)) continue;
        const v = n[k];
        if (typeof v === "string") {
          if (/^https:\/\/pbs\.twimg\.com\/media\//.test(v)) photos.push(v);
          else if (/^https:\/\/pbs\.twimg\.com\/(?:ext_tw_video_thumb|amplify_video_thumb|tweet_video_thumb)\//.test(v)) thumbs.push(v);
          else if (/^https:\/\/video\.twimg\.com\/[^\s"]+\.mp4(?:\?|$)/.test(v)) mp4.push({ url: v, bitrate: 0 });
        } else if (isObj(v)) walk(v, d + 1);
      }
    })(t, 0);
    const seen = new Set(), media = [];
    for (const u of photos) { const p = normPhoto(u); if (p && !seen.has(p.key)) { seen.add(p.key); media.push(p.url); } }
    const best = pickMp4(mp4);
    if (best && /\/tweet_video\//.test(best.url)) gif = true;
    let vr = ratio;
    if (!vr && best) { const m = /\/(\d{2,4})x(\d{2,4})\//.exec(best.url); if (m) vr = m[1] / m[2]; }
    return {
      media, poster: thumbs[0] || "",
      hasVideo: !!(best || thumbs.length || hasVideoType),
      video: best ? { src: best.url, poster: thumbs[0] || "", gif: !!gif, ratio: vr ? Math.round(vr * 1000) / 1000 : 0 } : undefined
    };
  }

  /** The post this one quotes (nested one level deep). */
  function quotedOf(t, L, mainId) {
    const SK = new Set([...USER_KEYS, "retweeted_status_result", "card", "tweet_card", "legacy_card"]);
    const node = findAny(t, ["quoted_status_result", "quoted_tweet_results", "quoted_post_results", "quoted_status"], SK, 3);
    const permalink = str(L.quoted_status_permalink && (L.quoted_status_permalink.expanded || L.quoted_status_permalink.url));
    const pm = /(?:x|twitter)\.com\/([^/]+)\/status\/(\d+)/.exec(permalink);
    const qid = str(L.quoted_status_id_str) || str(findAny(t, ["quoted_status_id_str", "quoted_tweet_id"], SK, 3)) || (pm ? pm[2] : "");
    let q = null;
    if (isObj(node)) {
      const r = isObj(node.result) ? node.result : node;
      const inner = unwrapTweet(r);
      if (looksLikeTweet(inner)) {
        const n = normalizeTweet(inner, { nested: true });
        if (n) {
          q = { id: n.id, handle: n.handle, name: n.name, avatar: n.avatar, verified: n.verified, text: n.text, lang: n.lang, time: n.time, url: n.url, media: n.media, hasVideo: n.hasVideo, poster: n.poster, links: n.links };
          if (n.video) q.video = n.video;
        }
      }
    }
    if (!q && (qid || isObj(node))) q = { id: qid, unavailable: true };
    if (q && q.unavailable) {
      if (pm) { q.handle = pm[1]; q.id = q.id || pm[2]; }
      if (q.id) q.url = `https://x.com/${q.handle || "i"}/status/${q.id}`;
    }
    return q && (q.id || q.text || q.handle) ? q : null;
  }

  /** Turn one GraphQL tweet result into the extension's bookmark shape (or null). */
  function normalizeTweet(result, opts) {
    const t = unwrapTweet(result);
    if (!isObj(t) || !looksLikeTweet(t)) return null;
    const L = isObj(t.legacy) ? t.legacy : (bfsFind(t, (n) => typeof n.full_text === "string" || "favorite_count" in n, SKIP_FOR_TWEET, 4) || {});
    const { note, text: rawText } = textOf(t);
    const id = str(t.rest_id) || str(L.id_str);
    if (!/^\d+$/.test(id)) return null;

    const user = userOf(t);
    let text = rawText;
    const entSrc = (note && note.entity_set) || L.entities || bfsFind(t, (n) => Array.isArray(n.urls), SKIP_FOR_TWEET, 4) || {};
    const links = [];
    for (const u of entSrc.urls || []) {
      const real = str(u.expanded_url) || str(u.url);
      if (u.url && real) text = text.split(u.url).join(real);
      if (real) links.push({ url: real, label: str(u.display_url) });
    }
    let mediaList = (L.extended_entities && L.extended_entities.media) || (L.entities && L.entities.media);
    if (!Array.isArray(mediaList)) mediaList = findAny(t, ["media"], SKIP_FOR_TWEET, 5);
    if (!Array.isArray(mediaList)) mediaList = [];
    for (const m of mediaList) if (isObj(m) && m.url) text = text.split(m.url).join("");   // t.co link to the attached media
    const sm = scanMedia(t);
    const media = sm.media.slice();
    const hasVideo = sm.hasVideo;
    const poster = sm.poster;
    const video = sm.video;

    // a quote shows up as a link to the quoted post at the end of the text: show it as a card instead
    const quoted = opts && opts.nested ? null : quotedOf(t, L, id);
    if (quoted && quoted.id) {
      text = text.replace(new RegExp(`\\s*https?://(?:www\\.)?(?:x|twitter)\\.com/[^\\s/]+/status/${quoted.id}\\S*`, "g"), "");
      for (let i = links.length - 1; i >= 0; i--) if (links[i].url.includes("/status/" + quoted.id)) links.splice(i, 1);
    }
    text = text.replace(/[ \t]+\n/g, "\n").trim().slice(0, 12000);

    let time = "";
    const created = L.created_at || findAny(t, ["created_at"], SKIP_FOR_TWEET, 4);
    if (created) { const d = new Date(created); if (!isNaN(d)) time = d.toISOString(); }

    const n = (...names) => num(names.map((k) => L[k]).find((v) => v !== undefined) ?? findAny(t, names, SKIP_FOR_TWEET, 4));
    const views = t.views && t.views.count !== undefined ? t.views.count : findAny(t, ["view_count", "views_count"], SKIP_FOR_TWEET, 4);

    return {
      id,
      handle: user.handle || "i",
      name: user.name || user.handle || "",
      avatar: user.avatar,
      verified: user.verified,
      text,
      lang: str(L.lang) || str(findAny(t, ["lang"], SKIP_FOR_TWEET, 3)),
      time,
      url: `https://x.com/${user.handle || "i"}/status/${id}`,
      media: Array.from(new Set(media)),
      hasVideo,
      poster,
      links,
      ...(video ? { video } : {}),
      ...(quoted ? { quoted, quotedId: quoted.id || "" } : {}),
      stats: {
        replies: n("reply_count"),
        reposts: n("retweet_count", "repost_count") + n("quote_count"),
        likes: n("favorite_count", "like_count"),
        views: num(views)
      }
    };
  }

  /** Walk a response; call cb(raw, normalized) for every top-level post (quoted posts are not descended into). */
  function walkTweets(json, cb) {
    (function walk(node, depth) {
      if (!isObj(node) || depth > 60) return;
      if (Array.isArray(node)) { for (const n of node) walk(n, depth + 1); return; }
      if (looksLikeTweet(node)) { const it = normalizeTweet(node); if (it) { cb(unwrapTweet(node), it); return; } }
      for (const k of Object.keys(node)) { const v = node[k]; if (isObj(v)) walk(v, depth + 1); }
    })(json, 0);
  }

  function extractTweets(json) {
    const out = [], seen = new Set();
    walkTweets(json, (raw, it) => { if (!seen.has(it.id)) { seen.add(it.id); out.push(it); } });
    return out;
  }

  /** Structure of a JSON value with all data stripped (keys + types only) – used for privacy-safe diagnostics. */
  function shapeOf(n, d, budget) {
    d = d || 0; budget = budget || { left: 500 };
    if (budget.left-- <= 0) return "…";
    if (Array.isArray(n)) return n.length ? [shapeOf(n[0], d + 1, budget), "len=" + n.length] : [];
    if (isObj(n)) {
      if (d >= 8) return "{…}";
      const o = {};
      for (const k of Object.keys(n).slice(0, 40)) o[k] = shapeOf(n[k], d + 1, budget);
      return o;
    }
    return n === null ? "null" : typeof n === "string" ? (/^\d+$/.test(n) ? "str#" : "str") : typeof n;
  }

  /* Operation names. GraphQL: /graphql/<hash>/<Op>  (also tolerates /graphql/<Op>). */
  const opOf = (url) => {
    const s = String(url || "");
    let m = /\/graphql\/[^/?#]+\/([A-Za-z][A-Za-z0-9_]*)/.exec(s);
    if (m) return m[1];
    m = /\/graphql\/([A-Za-z][A-Za-z0-9_]*)(?:[?#]|$)/.exec(s);
    return m ? m[1] : "";
  };
  const isApiUrl = (url) => /\/graphql\b/i.test(String(url || "")) || /\/i\/api\//.test(String(url || ""));
  const isBookmarksPath = (p) => /^\/(i\/)?bookmarks(\/|$)/.test(String(p || ""));

  /** "CreateBookmark" | "DeleteBookmark" | "" – tolerant to renamed mutations. */
  function bookmarkMutation(op) {
    const s = String(op || "");
    if (!/bookmark/i.test(s) || /folder/i.test(s)) return "";
    if (/^(delete|remove|destroy|un)/i.test(s) || /(delete|remove|destroy)/i.test(s)) return "DeleteBookmark";
    if (/^(create|add|put|save|set)/i.test(s) || /(create|add|put|save)/i.test(s)) return "CreateBookmark";
    return "";
  }
  const isBookmarkListOp = (op) => /bookmark/i.test(String(op || "")) && !bookmarkMutation(op);

  /** Find the post id inside a request payload ({variables:{tweet_id}} today, anything numeric tomorrow). */
  function tweetIdFrom(payload) {
    const names = ["tweet_id", "tweetId", "tweet_rest_id", "rest_id", "post_id", "postId", "id"];
    for (const k of names) {
      const v = findAny(payload, [k], null, 4);
      if ((typeof v === "string" || typeof v === "number") && /^\d{5,}$/.test(String(v))) return String(v);
    }
    return null;
  }

  const api = { scanMedia, pickMp4, normalizeTweet, extractTweets, walkTweets, looksLikeTweet, shapeOf, opOf, isApiUrl, isBookmarksPath, bookmarkMutation, isBookmarkListOp, tweetIdFrom };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  /* ───────── Page-world wiring ───────── */
  if (!root || root.__xbpNetHook) return;
  root.__xbpNetHook = true;
  const post = (msg) => { try { root.postMessage(Object.assign({ __xbp: 1 }, msg), root.location.origin); } catch (e) {} };
  const shapeSent = new Set();

  function handleResponse(url, text, status) {
    if (!text || text.length > 20e6) return;
    const op = opOf(url) || String(url).split("?")[0].split("/").pop() || "api";
    if (text.charCodeAt(0) !== 123 && text.charCodeAt(0) !== 91) return;      // not JSON
    let json = null;
    const maybe = /rest_id|full_text|"text"/.test(text);
    if (maybe) { try { json = JSON.parse(text); } catch (e) { return; } }
    const tweets = json ? extractTweets(json) : [];
    const onBm = isBookmarksPath(root.location && root.location.pathname);
    const isList = isBookmarkListOp(op) || (onBm && tweets.length > 0 && !bookmarkMutation(op) && !/^(Home|Search|Explore|Trend|Notification|UserTweets|UserMedia)/i.test(op));
    post({ kind: "op", op, tweets: tweets.length, bytes: text.length, status: status || 0, list: isList });
    if (tweets.length) post({ kind: "tweets", op, bookmarks: isList, tweets });
    // privacy-safe structure samples for the in-app diagnostics (one per operation)
    if (json && !shapeSent.has(op) && shapeSent.size < 8 && (onBm || isBookmarkListOp(op))) {
      shapeSent.add(op);
      let rawShape = null;
      walkTweets(json, (raw) => { if (!rawShape) rawShape = shapeOf(raw); });
      post({ kind: "shape", op, found: tweets.length, tweet: rawShape, response: tweets.length ? null : shapeOf(json) });
    }
  }

  function handleRequest(url, body) {
    let op = opOf(url);
    let payload = null;
    if (typeof body === "string") { try { payload = JSON.parse(body); } catch (e) {} }
    else if (body && typeof body.get === "function") { try { payload = { variables: body.get("variables") && JSON.parse(body.get("variables")) }; } catch (e) {} }
    if (!op && payload && typeof payload.operationName === "string") op = payload.operationName;
    if (!op) op = String(url).split("?")[0].split("/").pop();
    const kind = bookmarkMutation(op);
    if (!kind) return;
    if (!payload) { try { const v = new URL(url, root.location.origin).searchParams.get("variables"); if (v) payload = { variables: JSON.parse(v) }; } catch (e) {} }
    const id = payload && tweetIdFrom(payload);
    if (id) post({ kind: "bookmark-action", op: kind, id: String(id), rawOp: op });
  }

  const origFetch = root.fetch;
  if (typeof origFetch === "function") {
    root.fetch = function (input, init) {
      let url = "";
      try { url = typeof input === "string" ? input : (input && (input.url || input.href)) || String(input || ""); } catch (e) {}
      const watch = isApiUrl(url);
      if (watch) {
        try {
          let body = init && init.body != null ? init.body : null;
          if (body == null && input && typeof input === "object" && typeof input.clone === "function" && input.method && input.method !== "GET") body = input.clone().text();
          Promise.resolve(body).then((b) => handleRequest(url, b)).catch(() => {});
        } catch (e) {}
      }
      const p = origFetch.apply(this, arguments);
      if (watch) {
        try {
          p.then((res) => {
            try {
              const ct = (res.headers && res.headers.get && res.headers.get("content-type")) || "";
              if (ct && !/json|text|javascript/i.test(ct)) return;
              res.clone().text().then((t) => handleResponse(url, t, res.status)).catch(() => {});
            } catch (e) {}
          }).catch(() => {});
        } catch (e) {}
      }
      return p;
    };
  }

  const XO = root.XMLHttpRequest && root.XMLHttpRequest.prototype;
  if (XO) {
    const open = XO.open, send = XO.send;
    XO.open = function (method, url) { try { this.__xbpUrl = String(url); } catch (e) {} return open.apply(this, arguments); };
    XO.send = function (body) {
      try {
        const url = this.__xbpUrl;
        if (isApiUrl(url)) {
          handleRequest(url, body);
          this.addEventListener("load", () => {
            try {
              if (!this.responseType || this.responseType === "text") handleResponse(url, this.responseText, this.status);
              else if (this.responseType === "json" && this.response) handleResponse(url, JSON.stringify(this.response), this.status);
            } catch (e) {}
          });
        }
      } catch (e) {}
      return send.apply(this, arguments);
    };
  }
})(typeof window !== "undefined" ? window : null);
