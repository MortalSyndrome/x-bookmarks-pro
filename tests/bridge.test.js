const vm = require('vm'), fs = require('fs');
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } console.log('ok  -', m); };
const handlers = [];
const win = { location: { origin: 'https://x.com' }, addEventListener: (n, f) => { if (n === 'message') handlers.push(f); } };
win.window = win;
const ctx = vm.createContext(win);
vm.runInContext(fs.readFileSync(__dirname + '/../net-bridge.js', 'utf8'), ctx);
const globalWin = vm.runInContext('window', ctx);   // inside a vm context, `window` is the context's global proxy
const send = (data, over = {}) => handlers.forEach((h) => h(Object.assign({ source: globalWin, origin: 'https://x.com', data }, over)));
const t = (id) => ({ id, text: 'hi', stats: {} });

send({ __xbp: 1, kind: 'tweets', op: 'Bookmarks', bookmarks: true, tweets: [t('1'), t('2')] });
send({ __xbp: 1, kind: 'tweets', op: 'HomeTimeline', bookmarks: false, tweets: [t('3')] });
ok(win.__xbpNet.bookmarks.size === 2 && win.__xbpNet.byId.size === 3, 'bridge: bookmark list vs. all posts kept apart');
ok([...win.__xbpNet.bookmarks.keys()].join() === '1,2', 'bridge: arrival order preserved');

send({ __xbp: 1, kind: 'tweets', bookmarks: true, tweets: [{ id: 'x', text: 'no' }, { id: '9', text: 5 }, null] });
ok(win.__xbpNet.byId.size === 3, 'bridge: malformed posts rejected');
send({ __xbp: 1, kind: 'tweets', bookmarks: true, tweets: [t('7')] }, { origin: 'https://evil.example' });
send({ kind: 'tweets', bookmarks: true, tweets: [t('8')] });
ok(!win.__xbpNet.byId.has('7') && !win.__xbpNet.byId.has('8'), 'bridge: foreign origin / unmarked messages ignored');

const got = [];
win.__xbpNet.onAction((a) => got.push(a));
send({ __xbp: 1, kind: 'bookmark-action', op: 'CreateBookmark', id: '123' });
send({ __xbp: 1, kind: 'bookmark-action', op: 'DeleteBookmark', id: 'abc' });
send({ __xbp: 1, kind: 'bookmark-action', op: 'Something', id: '5' });
ok(got.length === 1 && got[0].op === 'CreateBookmark' && got[0].id === '123', 'bridge: only valid Create/DeleteBookmark actions forwarded');
console.log('\nBRIDGE TESTS PASSED');
