/* Resilience tests: simulate a REDESIGNED x.com (no data-testid, inner scroll container, renamed API keys).
   Needs jsdom (optional dev tool):  npm i --no-save jsdom   – skipped when it is not installed. */
let JSDOM;
try { ({ JSDOM } = require(process.env.JSDOM_PATH || 'jsdom')); } catch (e) { console.log('SKIP xdom tests (jsdom not installed)'); process.exit(0); }
const fs = require('fs'), vm = require('vm');
const dir = __dirname + '/../';
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } console.log('ok  -', m); };

function load(html, path) {
  const dom = new JSDOM(html, { url: 'https://x.com' + (path || '/i/bookmarks'), runScripts: 'outside-only' });
  const w = dom.window;
  w.eval(fs.readFileSync(dir + 'lib.js', 'utf8'));
  w.eval(fs.readFileSync(dir + 'xdom.js', 'utf8'));
  return w;
}

/* ───── 1. Post without ANY data-testid, wrapped in <div>s instead of <article> ───── */
const redesigned = `<body><main><div id="feed">
 <div class="c1"><div class="c2">
   <div><a href="/alice"><img src="https://pbs.twimg.com/profile_images/1/a_normal.jpg"></a></div>
   <div><div><a href="/alice"><span>Alice Wonder</span></a> <a href="/alice"><span>@alice</span></a>
     <a href="/alice/status/1111111111111111"><time datetime="2026-03-01T10:00:00.000Z">2h</time></a></div>
   <div lang="en" dir="auto"><span>Hello </span><a href="https://t.co/abc">example.com/x</a><span> world</span></div>
   <div><img src="https://pbs.twimg.com/media/AAA?format=jpg&name=small"></div>
   <div role="group"><button aria-label="3 replies"><span>3</span></button><button aria-label="1.2K reposts"><span>1.2K</span></button><button aria-label="54K likes"><span>54K</span></button><button aria-label="Bookmark"></button></div>
   </div></div></div>
 <div class="c1"><div class="c2">
   <a href="/bob/status/2222222222222222"><time datetime="2026-03-02T10:00:00.000Z">1d</time></a>
   <div lang="fa" dir="rtl"><span>سلام دنیا</span></div>
   <div role="group"><button></button><button></button><button></button></div>
 </div></div>
</div></main></body>`;
let w = load(redesigned);
const posts = w.XDOM.findPosts(w.document);
ok(posts.length === 2, 'redesign: both posts found without <article> / testids (structural strategy)');
ok(w.XDOM.health().posts === 3, 'redesign: health reports the structural strategy');
const a = w.XDOM.parsePost(posts[0]);
ok(a && a.id === '1111111111111111' && a.handle === 'alice' && a.name === 'Alice Wonder', 'redesign: id / handle / name from links only');
ok(a.text === 'Hello example.com/x world' && a.lang === 'en', 'redesign: text found via [lang][dir]');
ok(a.media.length === 1 && a.media[0].includes('name=medium') && a.avatar.includes('profile_images'), 'redesign: media + avatar via pbs.twimg.com URLs');
ok(a.links.length === 1 && a.links[0].url === 'https://t.co/abc', 'redesign: t.co link');
ok(a.stats.replies === 3 && a.stats.reposts === 1200 && a.stats.likes === 54000, 'redesign: counters via aria-labels');
ok(a.time.startsWith('2026-03-01'), 'redesign: datetime');
const b = w.XDOM.parsePost(posts[1]);
ok(b.id === '2222222222222222' && b.text === 'سلام دنیا' && b.handle === 'bob', 'redesign: Persian post + handle from status link');
ok(w.XDOM.actionBar(posts[0]) === posts[0].querySelector('[role="group"]'), 'redesign: action bar found by role=group + button count');
const bm = w.XDOM.bookmarkControl(posts[0].querySelector('button[aria-label="Bookmark"]'));
ok(bm && bm.hint === '', 'redesign: bookmark control found by aria-label');
ok(w.XDOM.bookmarkControl(posts[0].querySelector('button[aria-label="54K likes"]')) === null, 'redesign: like button is NOT mistaken for bookmark');
const sk = w.XDOM.skeleton(posts[0]);
ok(sk && JSON.stringify(sk).indexOf('Alice') === -1 && JSON.stringify(sk).indexOf('Hello') === -1, 'diagnostics skeleton contains no post text / names');

/* our own injected button must never be detected as X's bookmark button */
const own = w.document.createElement('div'); own.className = 'xbp-wrap';
const ob = w.document.createElement('button'); ob.setAttribute('aria-label', 'Save to bookmark collection'); own.appendChild(ob);
posts[0].appendChild(own);
ok(w.XDOM.bookmarkControl(ob) === null, 'own inline button ignored by the bookmark-click fallback');

/* ───── 2. Scroll container ───── */
w = load('<body><div id="s" style="overflow-y:auto"><div id="p"><a href="/a/status/12345"><time></time></a></div></div></body>');
const s = w.document.getElementById('s');
Object.defineProperty(s, 'scrollHeight', { value: 5000 }); Object.defineProperty(s, 'clientHeight', { value: 800 });
ok(w.XDOM.scroller(w.document, w, w.document.getElementById('p')) === s, 'scroller: inner scrollable container detected');
w = load('<body><div id="p"></div></body>');
ok(w.XDOM.scroller(w.document, w, w.document.getElementById('p')) === (w.document.scrollingElement || w.document.documentElement), 'scroller: falls back to the page');

/* ───── 3. Network layer with moved / renamed keys ───── */
const hook = require('../net-hook.js');
const mutated = {
  data: { bookmark_timeline_v3: { items: [
    { wrapper: { post: { __typename: 'Tweet', rest_id: '3001', author_result: { user: { core: { screen_name: 'carol', name: 'Carol' }, avatar: { image_url: 'https://pbs.twimg.com/profile_images/c.jpg' } } },
        content: { full_text: 'moved keys https://t.co/zzz', created_at: 'Wed Mar 04 10:00:00 +0000 2026', favorite_count: 7, reply_count: 1, retweet_count: 2, quote_count: 0,
          entities: { urls: [{ url: 'https://t.co/zzz', expanded_url: 'https://example.org/p', display_url: 'example.org/p' }] } },
        views: { count: '99' } } } },
    { wrapper: { post: { __typename: 'TweetWithVisibilityResults', tweet: { rest_id: '3002', legacy: { full_text: 'plain legacy', favorite_count: 1 }, core: { user_results: { result: { core: { screen_name: 'dave', name: 'Dave' } } } } } } } }
  ] } }
};
const got = hook.extractTweets(mutated);
ok(got.length === 2 && got[0].id === '3001' && got[1].id === '3002', 'net: posts found under unknown wrappers / key names');
ok(got[0].handle === 'carol' && got[0].avatar.includes('c.jpg') && got[0].text === 'moved keys https://example.org/p', 'net: user + text + expanded link via deep search');
ok(got[0].stats.likes === 7 && got[0].stats.replies === 1 && got[0].stats.reposts === 2 && got[0].stats.views === 99, 'net: counters via deep search');
ok(got[1].handle === 'dave' && got[1].text === 'plain legacy', 'net: wrapped post with legacy shape');
ok(hook.extractTweets({ data: { user: { result: { rest_id: '123456', legacy: { name: 'x', description: 'y' } } } } }).length === 0, 'net: a USER object (numeric rest_id) is not a post');

/* mutations / operations */
ok(hook.bookmarkMutation('CreateBookmark') === 'CreateBookmark' && hook.bookmarkMutation('DeleteBookmark') === 'DeleteBookmark', 'net: standard mutation names');
ok(hook.bookmarkMutation('BookmarkTweetAdd') === 'CreateBookmark' && hook.bookmarkMutation('RemoveBookmark') === 'DeleteBookmark', 'net: renamed mutations still recognised');
ok(hook.bookmarkMutation('Bookmarks') === '' && hook.bookmarkMutation('HomeTimeline') === '' && hook.bookmarkMutation('BookmarkFolderCreate') === '', 'net: lists, other ops and folder ops are not post-bookmark mutations');
ok(hook.isBookmarkListOp('BookmarksTimelineV2') && !hook.isBookmarkListOp('CreateBookmark'), 'net: list op detection tolerant');
ok(hook.opOf('https://x.com/i/api/graphql/Ab-1/Bookmarks?v=1') === 'Bookmarks' && hook.opOf('https://api.x.com/graphql/Bookmarks?v=1') === 'Bookmarks', 'net: op name from both URL styles');
ok(hook.isApiUrl('https://x.com/i/api/graphql/x/y') && hook.isApiUrl('https://api.x.com/graphql/y') && !hook.isApiUrl('https://x.com/home'), 'net: api url detection');
ok(hook.tweetIdFrom({ variables: { tweet_id: '1234567' } }) === '1234567' && hook.tweetIdFrom({ variables: { post: { id: '7654321' } } }) === '7654321' && hook.tweetIdFrom({ variables: { x: 'abc' } }) === null, 'net: tweet id found in request payload variants');
const shp = hook.shapeOf({ a: { b: 'secret text', c: '12345', d: [1, 2, 3] } });
ok(JSON.stringify(shp) === '{"a":{"b":"str","c":"str#","d":["number","len=3"]}}', 'net: shape sampler strips all values');
ok(hook.isBookmarksPath('/i/bookmarks') && hook.isBookmarksPath('/i/bookmarks/12345') && hook.isBookmarksPath('/bookmarks') && !hook.isBookmarksPath('/home'), 'net: bookmark page paths');

/* ───── DOM fallback: quoted post card must not leak into the main post ───── */
w = load(`<body><article data-testid="tweet"><a href="/alice/status/777777"><time datetime="2026-03-01T10:00:00.000Z">1h</time></a>
 <div data-testid="tweetText" lang="en"><span>my take</span></div>
 <div data-testid="quoteTweet" role="link"><div data-testid="User-Name"><span>Bob Q</span><span>@bobq</span></div>
   <div lang="en"><span>the quoted words</span></div><img src="https://pbs.twimg.com/media/QQQ?format=jpg&name=small"></div>
 <div data-testid="tweetPhoto"><img src="https://pbs.twimg.com/media/MAIN?format=jpg&name=small"></div></article></body>`);
const qp = w.XDOM.parsePost(w.XDOM.findPosts(w.document)[0]);
ok(qp.text === 'my take' && qp.media.length === 1 && qp.media[0].includes('MAIN'), 'dom quote: main text/media do not include the quoted card');
ok(qp.quoted && qp.quoted.handle === 'bobq' && qp.quoted.name === 'Bob Q' && qp.quoted.text === 'the quoted words' && qp.quoted.media.length === 1, 'dom quote: author, text and media of the quoted post');

console.log('\nXDOM / RESILIENCE TESTS PASSED');
