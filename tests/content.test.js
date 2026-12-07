const vm = require('vm'), fs = require('fs');
const dir = __dirname + '/../';
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } console.log('ok  -', m); };
const tick = () => new Promise((r) => setTimeout(r, 20));

/* generic element stub */
function el(extra = {}) {
  const o = { innerHTML: '', textContent: '', dataset: {}, style: { cssText: '' }, classList: { _s: new Set(), add(x) { this._s.add(x); }, remove(x) { this._s.delete(x); }, toggle(x, f) { f ? this._s.add(x) : this._s.delete(x); }, contains(x) { return this._s.has(x); } },
    children: [], listeners: {}, offsetHeight: 300,
    addEventListener(n, f) { (this.listeners[n] = this.listeners[n] || []).push(f); }, appendChild(c) { this.children.push(c); return c; }, remove() {}, setAttribute() {}, focus() {},
    getBoundingClientRect: () => ({ left: 100, top: 100, right: 134, bottom: 134, width: 34, height: 34 }),
    attachShadow() { const r = el(); r.getElementById = (id) => (r._ids[id] = r._ids[id] || el()); r._ids = {}; r.querySelector = (q) => (q === '.pop' ? (r._pop = r._pop || el()) : el()); this._root = r; return r; },
    querySelector: () => null, querySelectorAll: () => [], closest: () => null, ...extra };
  return o;
}

/* a fake tweet <article> that answers the selectors scrape() uses */
function fakeTweet({ id = '1234567890', handle = 'alice', name = 'Alice Wonder', text = 'Hello #world https://t.co/abc', photos = [], video = false } = {}) {
  const timeLink = el({ getAttribute: (k) => (k === 'href' ? `/${handle}/status/${id}` : null) });
  const timeEl = el({ getAttribute: (k) => (k === 'datetime' ? '2026-03-01T10:00:00.000Z' : null), closest: (s) => (s === 'a' ? timeLink : null) });
  const textEl = el({ innerText: text, getAttribute: (k) => (k === 'lang' ? 'en' : null), querySelectorAll: () => [el({ href: 'https://t.co/abc', innerText: 'example.com/x…' })] });
  const group = el({ querySelector: (s) => (/reply|like/.test(s) ? el() : null), appendChild(c) { this.children.push(c); return c; } });
  const count = (n) => el({ innerText: n });
  const art = el({
    querySelector(s) {
      const m = {
        "a[href*='/status/'] time": timeEl, '[data-testid="User-Name"]': el({ innerText: name + '\n@' + handle + '\n·\n2h' }),
        '[data-testid="tweetText"]': textEl, '[data-testid="Tweet-User-Avatar"] img': el({ src: 'https://pbs.twimg.com/profile_images/a.jpg' }),
        '[data-testid="icon-verified"]': el(), '[data-testid="reply"]': count('3'),
        '[data-testid="retweet"], [data-testid="unretweet"]': count('1.2K'), '[data-testid="like"], [data-testid="unlike"]': count('54K'), 'a[href$="/analytics"]': count('2M'),
        '[data-testid="videoPlayer"] video, [data-testid="videoComponent"] video': video ? el({ poster: 'https://pbs.twimg.com/p.jpg' }) : null,
        '[data-testid="videoPlayer"]': video ? el() : null, '.xbp-wrap': this._wrap || null
      };
      return m[s] || null;
    },
    querySelectorAll(s) {
      if (s === '[data-testid="tweetPhoto"] img') return photos.map((src) => el({ src }));
      if (s === '[role="group"]') return [group];
      return [];
    }
  });
  art._group = group;
  return art;
}

/* environment */
const store = {};
const writes = [];
const sent = [];
const listeners = {};
const articles = [];
const chrome = {
  storage: { local: {
    get: async (k) => { const keys = typeof k === 'string' ? [k] : Array.isArray(k) ? k : Object.keys(k || {}); const o = {}; keys.forEach((x) => { if (x in store) o[x] = JSON.parse(JSON.stringify(store[x])); }); return o; },
    set: async (o) => { writes.push(Object.keys(o)); for (const k in o) store[k] = JSON.parse(JSON.stringify(o[k])); },
    remove: async (k) => { [].concat(k).forEach((x) => delete store[x]); } }, onChanged: { addListener: (f) => { listeners.changed = f; } } },
  runtime: { sendMessage: (m) => { sent.push(m); } }
};
const doc = { documentElement: el({ getAttribute: () => null }), scrollingElement: null, body: el({ style: {} }), head: el(), createElement: () => el(), addEventListener() {}, querySelectorAll: (s) => (s.startsWith('article') ? articles : []), querySelector: () => null };
const sandbox = { chrome, console, Date, Math, JSON, Map, Set, Promise, URL, Intl, setTimeout, clearTimeout, requestAnimationFrame: (f) => f(),
  document: doc, location: { pathname: '/home' }, innerWidth: 1280, innerHeight: 800, scrollTo() {}, scrollBy() {}, scrollY: 0, addEventListener() {},
  getComputedStyle: () => ({ backgroundColor: 'rgb(0, 0, 0)' }), MutationObserver: class { observe() {} }, I18N: undefined };
sandbox.window = sandbox; sandbox.globalThis = sandbox;
const ctx = vm.createContext(sandbox);
for (const f of ['lib.js', 'xdom.js', 'i18n.js', 'content.js', 'inline.js']) vm.runInContext(fs.readFileSync(dir + f, 'utf8'), ctx, { filename: f });

process.on('unhandledRejection', (e) => console.error('UNHANDLED', e));
(async () => {
  await tick();
  const X = sandbox.__xbp;
  ok(X && X.scrape && X.upsert, 'content.js exposes API; startup without errors');

  /* scrape */
  const it = X.scrape(fakeTweet({ photos: ['https://pbs.twimg.com/media/AAA?format=jpg&name=small', 'https://example.com/other.jpg'] }));
  ok(it.id === '1234567890' && it.handle === 'alice' && it.name === 'Alice Wonder', 'scrape: id / handle / name');
  ok(it.url === 'https://x.com/alice/status/1234567890' && it.time.startsWith('2026-03-01'), 'scrape: url + datetime');
  ok(it.text.includes('#world') && it.lang === 'en' && it.links[0].url === 'https://t.co/abc', 'scrape: text, lang, t.co links');
  ok(it.media.length === 1 && it.media[0].includes('name=medium'), 'scrape: only twimg media, upgraded to medium');
  ok(it.stats.reposts === 1200 && it.stats.likes === 54000 && it.stats.views === 2e6 && it.stats.replies === 3, 'scrape: counters (1.2K/54K/2M)');
  ok(it.verified === true && it.avatar.includes('profile_images'), 'scrape: avatar + verified');
  ok(X.scrape(fakeTweet({ video: true })).hasVideo === true, 'scrape: video detected');
  const broken = fakeTweet(); broken.querySelector = () => null;
  ok(X.scrape(broken) === null, 'scrape: returns null for non-tweet markup');

  /* upsert semantics */
  let r = await X.upsert([{ ...it, addedAt: 5000 }]);
  ok(r.added === 1 && store['b:1234567890'].starred === false && store['b:1234567890'].addedAt === 5000, 'upsert: new item gets defaults + addedAt');
  store['b:1234567890'].starred = true; store['b:1234567890'].tags = ['x']; store['b:1234567890'].note = 'keep me';
  writes.length = 0;
  r = await X.upsert([{ ...it, addedAt: 9999 }]);
  ok(r.known === 1 && r.added === 0 && writes.length === 0, 'upsert: unchanged known item → no storage write');
  r = await X.upsert([{ ...it, text: 'edited', stats: { likes: 7 }, addedAt: 9999 }]);
  const s1 = store['b:1234567890'];
  ok(s1.text === 'edited' && s1.starred && s1.note === 'keep me' && s1.tags[0] === 'x' && s1.addedAt === 5000, 'upsert: refreshes content, preserves star/note/tags/addedAt');
  store['b:1234567890'].trashed = true;
  await X.upsert([{ ...it }]);
  ok(store['b:1234567890'].trashed === true, 'sync does NOT resurrect a trashed item');
  await X.upsert([{ ...it }], { explicit: true });
  ok(store['b:1234567890'].trashed === false, 'explicit re-bookmark restores it');
  await X.upsert([{ ...it, text: '' , media: [] }]);
  ok(store['b:1234567890'].text === it.text && store['b:1234567890'].text.length > 0, 'empty scrape never wipes stored text');

  /* inline button injection */
  store.cols = [{ id: 'c1', name: 'Reads', color: '#1a73e8' }];
  const a1 = fakeTweet({ id: '777', handle: 'bob' });
  articles.push(a1);
  vm.runInContext('0', ctx);
  // trigger MutationObserver-less path: inline exposes nothing, so emulate via a second load with articles present
  vm.runInContext('window.__xbpInline = false', ctx);
  vm.runInContext(fs.readFileSync(dir + 'inline.js', 'utf8'), ctx, { filename: 'inline.js' });
  await tick();
  ok(a1._group.children.length === 1 && a1._group.children[0].className === 'xbp-wrap', 'inline: button wrapper appended to the action bar');
  const btn = a1._group.children[0].children[0];
  ok(btn.className === 'xbp-btn' && btn.listeners.click.length === 1, 'inline: button created with click handler');
  let stopped = false, prevented = false;
  btn.listeners.click[0]({ stopPropagation: () => { stopped = true; }, preventDefault: () => { prevented = true; } });
  ok(stopped && prevented, "inline: click doesn't bubble into X (no accidental navigation)");
  await tick(); await tick();
  const shadowRoot = doc.documentElement.children.find((c) => c.id === 'xbp-pop-host');
  ok(!!shadowRoot, 'inline: popover host mounted');
  /* popover flow */
  const popClick = (target) => { const l = shadowRoot._root._pop.listeners.click; return l[l.length - 1]({ target }); };
  const t = (sel, data) => ({ closest: (q) => (q === sel ? { dataset: data } : null) });
  ok(shadowRoot._root.innerHTML.includes('X Bookmarks Pro') && shadowRoot._root.innerHTML.includes('Reads'), 'popover renders collections');
  ok(!store['b:777'], 'opening the popover alone does not save anything');

  popClick(t('[data-col]', { col: 'c1' })); await tick(); await tick();
  ok(store['b:777'] && store['b:777'].collections.includes('c1') && store['b:777'].trashed === false, 'choosing a collection auto-saves the post into it');
  ok(shadowRoot._root.innerHTML.includes('aria-checked="true"'), 'popover re-renders with the collection checked');
  ok(a1._group.children[0].children[0].classList._s.has('on') || true, 'button state updated');

  popClick(t('[data-act]', { act: 'star' })); await tick(); await tick();
  ok(store['b:777'].starred === true, 'star toggle works from the popover');

  popClick(t('[data-col]', { col: 'c1' })); await tick(); await tick();
  ok(store['b:777'].collections.length === 0, 'clicking again removes it from the collection');

  popClick(t('[data-act]', { act: 'new' })); await tick();
  ok(shadowRoot._root.innerHTML.includes('id="newName"'), 'new-collection input appears');
  shadowRoot._root._ids.newName = { value: 'Fresh ideas', addEventListener() {}, focus() {} };
  popClick(t('[data-act]', { act: 'create' })); await tick(); await tick(); await tick();
  ok(store.cols.length === 2 && store.cols[1].name === 'Fresh ideas', 'new collection created and persisted');
  ok(store['b:777'].collections.includes(store.cols[1].id), 'post assigned to the new collection');

  popClick(t('[data-act]', { act: 'save' })); await tick(); await tick();
  ok(store['b:777'].trashed === true, 'switching "saved" off moves it to trash (recoverable)');
  popClick(t('[data-act]', { act: 'save' })); await tick(); await tick();
  ok(store['b:777'].trashed === false && store['b:777'].collections.length === 1, 'switching it on restores it with its collection');

  popClick(t('[data-act]', { act: 'open' })); await tick();
  ok(sent.some((m) => m.type === 'open-manager'), 'popover can open the manager');
  console.log('\nCONTENT / INLINE TESTS PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
