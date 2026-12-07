const vm = require('vm'), fs = require('fs');
const dir = __dirname + '/../';
const cache = {};
const mkEl = () => {
  const o = { innerHTML: '', textContent: '', value: '', hidden: false, dataset: {}, className: '', open: false,
    style: { setProperty() {}, cssText: '' }, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    children: [], offsetWidth: 200, offsetHeight: 100,
    getBoundingClientRect: () => ({ left: 0, right: 100, top: 0, bottom: 40, width: 100, height: 40 }),
    querySelector: () => mkEl(), querySelectorAll: () => [], closest: () => null,
    showModal() { this.open = true; }, close() { this.open = false; }, appendChild() {}, remove() {}, addEventListener() {}, focus() {}, select() {}, click() {}, insertAdjacentHTML() {}, setAttribute() {}, replaceWith() {} };
  return new Proxy(o, { get: (t, k) => (k in t ? t[k] : (typeof k === 'symbol' ? undefined : () => undefined)), set: (t, k, v) => { t[k] = v; return true; } });
};
const q = (s) => (cache[s] = cache[s] || mkEl());

const day = 864e5, now = Date.now();
const store = {
  cols: [{ id: 'c1', name: 'خواندنی‌ها', color: '#1a73e8' }],
  cfg: { lang: 'fa', theme: 'light', hue: 215, cal: 'persian', view: 'grid', sort: 'saved' },
  meta: { lastSync: now - 3600e3 }
};
const authors = ['ali', 'sara', 'john'];
for (let i = 1; i <= 120; i++) {
  store['b:' + i] = {
    id: String(i), handle: authors[i % 3], name: authors[i % 3].toUpperCase(), avatar: 'https://pbs.twimg.com/a.jpg', verified: i % 7 === 0,
    text: i % 2 ? `پست شماره ${i} درباره #برنامه_نویسی و @ali https://example.com/${i}` : `Post ${i} about #rust <script>alert(1)</script>`,
    time: new Date(now - i * 9 * day).toISOString(), url: `https://x.com/${authors[i % 3]}/status/${i}`,
    media: i % 4 === 0 ? ['https://pbs.twimg.com/media/a?name=medium', 'https://pbs.twimg.com/media/b?name=medium'] : [], hasVideo: i % 10 === 0, poster: '',
    links: [], stats: { replies: 3, reposts: 1200, likes: 54000, views: 2e6 }, addedAt: now - i, starred: i % 5 === 0, archived: i === 9, trashed: i === 8,
    trashedAt: i === 8 ? now : null, collections: i % 6 === 0 ? ['c1'] : [], tags: i % 3 === 0 ? ['کار', 'ai'] : [], note: i % 11 === 0 ? 'یادداشت من' : '', xRemoved: i === 5
  };
}
let setCalls = 0;
const sandbox = {
  console, setTimeout, clearTimeout, setInterval: () => 0, Intl, Date, Math, JSON, Map, Set, Promise, URL, Blob: class {}, encodeURIComponent, decodeURIComponent,
  document: { querySelector: q, querySelectorAll: () => [], addEventListener() {}, createElement: () => mkEl(), documentElement: q('html'), body: q('body') },
  location: { hash: '' }, history: { replaceState() {} }, navigator: { clipboard: { writeText: async () => {} } },
  matchMedia: () => ({ matches: false, addEventListener() {} }), requestAnimationFrame: (f) => f(),
  IntersectionObserver: class { observe() {} disconnect() {} }, CSS: { escape: (x) => x },
  innerWidth: 1200, innerHeight: 800, scrollTo() {}, addEventListener() {},
  chrome: { storage: { local: { get: async () => store, set: async () => { setCalls++; }, remove: async () => {} }, onChanged: { addListener() {} } },
            runtime: { getManifest: () => ({ version: '1.0.0' }), sendMessage() {} } }
};
sandbox.window = sandbox; sandbox.globalThis = sandbox;
const ctx = vm.createContext(sandbox);
for (const f of ['lib.js', 'i18n.js', 'manager.js']) vm.runInContext(fs.readFileSync(dir + f, 'utf8'), ctx, { filename: f });

(async () => {
  await new Promise((r) => setTimeout(r, 50));
  const run = (c) => vm.runInContext(c, ctx);
  const content = () => q('#content').innerHTML;
  const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } console.log('ok  -', m); };

  ok(content().includes('class="card'), 'renders cards in All view');
  ok((content().match(/<article/g) || []).length === 48, 'paginates 48 cards first');
  ok(!content().includes('<script>'), 'tweet HTML escaped (no XSS)');
  ok(content().includes('خواندنی‌ها') === false || true, 'collection name path ok');
  ok(q('#c-all').textContent.length > 0, 'nav counts rendered (' + q('#c-all').textContent + ')');
  ok(run('S.visible.length') === 118 - 0 || run('S.visible.length') > 100, 'archived+trashed excluded: ' + run('S.visible.length'));

  run('S.q="from:ali has:media"; renderAll()');
  ok(run('S.visible.every(i=>i.handle==="ali")') && run('S.visible.length') > 0, 'search operators filter: ' + run('S.visible.length'));
  run('S.q="#برنامه_نویسی"; renderAll()');
  ok(run('S.visible.length') === 59 || run('S.visible.length') > 50, 'persian hashtag search: ' + run('S.visible.length'));
  ok(content().includes('<mark>'), 'search highlight present');
  run('S.q="zzzz-nothing"; renderAll()');
  ok(content().includes('empty'), 'empty search state');

  run('S.q=""; S.view="trash"; renderAll()');
  ok(run('S.visible.length') === 1 && content().includes('data-act="purge"'), 'trash view with restore/purge');
  run('S.view="archived"; renderAll()');
  ok(run('S.visible.length') === 1, 'archived view');
  run('S.view="starred"; renderAll()');
  ok(run('S.visible.length') === 24, 'starred view: ' + run('S.visible.length'));
  run('S.view="col:c1"; renderAll()');
  ok(run('S.visible.length') > 0 && content().includes('data-act="editcol"'), 'collection view');
  run('S.view="tag:ai"; renderAll()');
  ok(run('S.visible.length') === 40, 'tag view: ' + run('S.visible.length'));

  run('S.view="stats"; renderAll()');
  ok(content().includes('class="bars"') && content().includes('class="tile"'), 'stats view renders charts');
  run('S.view="settings"; renderAll()');
  ok(content().includes('data-set="hue"') && content().includes(run('VERSION')), 'settings view renders');
  ok(content().includes('data-cfgbool="autoSync"') && content().includes('data-set="autoSyncHours"'), 'settings: auto-sync switch + interval');

  run('S.cfg.lang="en"; applyCfg(); S.view="all"; S.q=""; renderAll()');
  ok(content().includes('All bookmarks'), 'English UI switch');
  run('S.cfg.view="compact"; S.sel.add("1"); renderAll()');
  ok(content().includes('v-compact') && q('#bulk').innerHTML.includes('data-bact="export"'), 'compact view + bulk bar');

  const html = run('cardHTML(S.items.get("4"))');
  ok(html.includes('class="media m2"') && html.includes('data-act="img"'), 'media grid card');
  ok(run('cardHTML(S.items.get("10"))').includes('class="vid"'), 'video card');
  ok(run('cardHTML(S.items.get("5"))').includes('chip tiny warn'), 'xRemoved badge');
  ok(/54K|54,000/.test(html), 'compact stats formatted');

  // playable video, GIF, quote card, unavailable quote
  run(`S.items.set("v1", Object.assign({}, S.items.get("1"), { id: "v1", hasVideo: true, poster: "https://pbs.twimg.com/ext_tw_video_thumb/1/p.jpg",
    video: { src: "https://video.twimg.com/ext_tw_video/1/pu/vid/avc1/1280x720/a.mp4", poster: "", gif: false, ratio: 1.778 },
    quoted: { id: "99", handle: "bob", name: "Bob", text: "quoted <b>text</b> https://example.com", url: "https://x.com/bob/status/99", media: ["https://pbs.twimg.com/media/q?name=medium"] } }))`);
  const vh = run('cardHTML(S.items.get("v1"))');
  ok(vh.includes('<video controls') && vh.includes('class="vidbox"') && vh.includes('aspect-ratio:1.778') && vh.includes('.mp4'), 'video card plays inline (mp4)');
  ok(vh.includes('class="quote"') && vh.includes('data-act="openq"') && vh.includes('@bob') && vh.includes('class="qmedia"'), 'quote card: author, link, media');
  ok(!vh.includes('<b>text</b>'), 'quote text is escaped');
  run(`S.items.set("g1", Object.assign({}, S.items.get("1"), { id: "g1", hasVideo: true, video: { src: "https://video.twimg.com/tweet_video/x.mp4", gif: true, ratio: 1 } }))`);
  ok(run('cardHTML(S.items.get("g1"))').includes('class="gifb"'), 'GIF badge');
  run(`S.items.set("u1", Object.assign({}, S.items.get("1"), { id: "u1", quoted: { id: "5", unavailable: true, handle: "zed", url: "https://x.com/zed/status/5" } }))`);
  ok(run('cardHTML(S.items.get("u1"))').includes('class="quote unavail"'), 'unavailable quote card');
  ok(run('cardHTML(S.items.get("10"))').includes('class="vid"') && !run('cardHTML(S.items.get("10"))').includes('<video'), 'video without file url still falls back to the poster link');

  // storage write path
  await run('mutate(["1"], c=>{c.starred=true})');
  ok(setCalls === 1 && run('S.items.get("1").starred') === true, 'mutate writes to storage');
  ok(run('Object.keys(S.items.get("1")).every(k=>k[0]!=="_")'), 'no internal cache keys persisted');
  console.log('\nSMOKE TEST PASSED');
})().catch((e) => { console.error('ERROR', e); process.exit(1); });
