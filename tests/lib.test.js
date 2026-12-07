const BM = require('../lib.js');
const assert = require('assert');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// normalisation
ok(BM.norm('كتاب ي') === 'کتاب ی', 'arabic→persian');
ok(BM.norm('می‌خواهم') === BM.norm('میخواهم'), 'zwnj');
ok(BM.norm('۱۲۳') === '123', 'digits');

// query parser
let p = BM.parseQuery('hello "exact phrase" -spam from:@Elon tag:ai #js has:media is:starred before:2025-01-01 after:2024-01-01 col:"My Reads"');
ok(p.terms.includes('hello') && p.phrases[0] === 'exact phrase' && p.not[0] === 'spam', 'terms');
ok(p.from[0] === 'elon' && p.tag.includes('ai') && p.tag.includes('js'), 'from/tag');
ok(p.has[0] === 'media' && p.is[0] === 'starred' && p.before === '2025-01-01' && p.after === '2024-01-01' && p.col[0] === 'my reads', 'ops');
p = BM.parseQuery('https://x.com'); ok(p.terms.length === 1, 'url as term');

// matching
const items = [
  { id: '1', handle: 'alice', name: 'Alice', text: 'Learning #rust is fun https://rust-lang.org', time: '2024-06-01T10:00:00Z', tags: ['dev'], collections: ['c1'], media: [], note: 'check later', starred: true, stats: { likes: 10 } },
  { id: '2', handle: 'bob', name: 'باب', text: 'امروز هوا خیلی خوب است #سلام', time: '2023-02-01T10:00:00Z', tags: [], collections: [], media: ['x'], stats: { likes: 99 } },
  { id: '3', handle: 'carol', name: 'Carol', text: 'spam spam', time: '2025-03-01T10:00:00Z', hasVideo: true, tags: ['ai'], collections: [], media: [] }
];
const ctx = { colByName: new Map([['my reads', 'c1']]) };
const q = (s) => items.filter((i) => BM.matches(i, BM.parseQuery(s), ctx)).map((i) => i.id).join(',');
ok(q('rust') === '1', 'plain');
ok(q('#rust') === '1', 'hashtag');
ok(q('#سلام') === '2', 'persian hashtag');
ok(q('خوب') === '2', 'persian text');
ok(q('from:bob') === '2', 'from');
ok(q('has:media') === '2,3', 'has media');
ok(q('has:video') === '3', 'has video');
ok(q('has:link') === '1', 'has link');
ok(q('has:note') === '1', 'has note');
ok(q('is:starred') === '1', 'starred');
ok(q('-spam') === '1,2', 'exclude');
ok(q('before:2024-01-01') === '2', 'before');
ok(q('after:2024-12-31') === '3', 'after');
ok(q('col:"my reads"') === '1', 'collection');
ok(q('tag:ai') === '3', 'tag');
ok(q('"is fun"') === '1', 'phrase');
ok(q('') === '1,2,3', 'empty');

// sorting
ok(BM.sortItems(items.slice(), 'likes')[0].id === '2', 'sort likes');
ok(BM.sortItems(items.slice(), 'tweet')[0].id === '3', 'sort tweet');

// counts
ok(BM.parseCount('1.2K') === 1200 && BM.parseCount('3M') === 3e6 && BM.parseCount('1,234') === 1234 && BM.parseCount('') === 0, 'counts');

// linkify – XSS safe + features
const h = BM.linkify('<img src=x onerror=1> @bob #tag https://a.com/x?y=1). mail a@b.com', ['tag']);
ok(!h.includes('<img'), 'escaped');
ok(h.includes('data-q="from:bob"') && h.includes('data-q="#tag"') && h.includes('href="https://a.com/x?y=1"'), 'links');
ok(!h.includes('@b.com</a>'), 'email not mention');
ok(h.includes('<mark>'), 'highlight');

// exports
const cols = [{ id: 'c1', name: 'My Reads' }];
const csv = BM.toCSV(items, cols); ok(csv.startsWith('\ufeff"id"') && csv.includes('My Reads'), 'csv');
const md = BM.toMarkdown(items, cols); ok(md.includes('### Alice (@alice)') && md.includes('#dev'), 'md');
const js = JSON.parse(BM.toJSON(items, cols)); ok(js.bookmarks.length === 3 && js.collections.length === 1, 'json');

// import merge
const existing = new Map([['1', { ...items[0], tags: ['x'] }]]);
const r = BM.mergeImport({ collections: [{ id: 'cc', name: 'my reads' }, { id: 'new', name: 'Fresh' }], bookmarks: [{ id: '1', tags: ['dev'], collections: ['cc'] }, { id: '9', text: 'new', collections: ['new'] }] }, existing, cols);
ok(r.added === 1 && r.merged === 1 && r.cols.length === 2, 'merge counts');
ok(r.items.find((i) => i.id === '1').tags.sort().join() === 'dev,x', 'tags union');
ok(r.items.find((i) => i.id === '1').collections.includes('c1'), 'collection remapped by name');
let threw = false; try { BM.mergeImport({}, existing, cols); } catch (e) { threw = true; } ok(threw, 'bad file throws');

// stats
const st = BM.computeStats(items);
ok(st.total === 3 && st.starred === 1 && st.withMedia === 2 && st.authors.size === 3 && st.hashtags.get('rust') === 1, 'stats');

// theme + dates
const t = BM.themeTokens(210, true); ok(t.primary.startsWith('hsl(210') && t.surface, 'theme');
ok(/۱۴/.test(BM.dateFmt('fa', 'persian', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date('2025-06-01'))), 'jalali year 1404');
ok(typeof BM.relTime(Date.now() - 3600e3, 'fa') === 'string', 'reltime');
console.log(n + ' assertions passed');
