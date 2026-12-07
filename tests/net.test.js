const hook = require('../net-hook.js');
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } console.log('ok  -', m); };

/* current-style user shape (core/avatar) and legacy-style shape */
const userNew = { result: { __typename: 'User', is_blue_verified: true, core: { screen_name: 'alice', name: 'Alice' }, avatar: { image_url: 'https://pbs.twimg.com/profile_images/a_normal.jpg' } } };
const userOld = { result: { legacy: { screen_name: 'bob', name: 'Bob', profile_image_url_https: 'https://pbs.twimg.com/profile_images/b.jpg', verified: false } } };

const tweet = (id, user, extra = {}) => ({
  __typename: 'Tweet', rest_id: id, core: { user_results: user }, views: { count: '2500' },
  legacy: Object.assign({
    full_text: 'Hello https://t.co/aaa world https://t.co/mmm', lang: 'en', created_at: 'Wed Mar 04 10:00:00 +0000 2026',
    favorite_count: 54, reply_count: 3, retweet_count: 10, quote_count: 2,
    entities: { urls: [{ url: 'https://t.co/aaa', expanded_url: 'https://example.com/post', display_url: 'example.com/post' }] },
    extended_entities: { media: [
      { type: 'photo', url: 'https://t.co/mmm', media_url_https: 'https://pbs.twimg.com/media/ABC123.jpg' },
      { type: 'video', url: 'https://t.co/mmm', media_url_https: 'https://pbs.twimg.com/ext_tw_video_thumb/1/pu/img/x.jpg' }
    ] }
  }, extra)
});

const n = hook.normalizeTweet(tweet('1001', userNew));
ok(n.id === '1001' && n.handle === 'alice' && n.name === 'Alice' && n.verified === true, 'net: id / handle / name / verified (new user shape)');
ok(n.avatar.includes('profile_images'), 'net: avatar from new shape');
ok(n.text === 'Hello https://example.com/post world', 'net: t.co replaced by expanded url, media t.co removed');
ok(n.links[0].url === 'https://example.com/post', 'net: links list uses expanded url');
ok(n.media.length === 1 && n.media[0] === 'https://pbs.twimg.com/media/ABC123?format=jpg&name=medium', 'net: photo url upgraded to medium');
ok(n.hasVideo === true && n.poster.includes('ext_tw_video_thumb'), 'net: video + poster');
ok(n.time === '2026-03-04T10:00:00.000Z' && n.lang === 'en', 'net: ISO time + lang');
ok(n.stats.likes === 54 && n.stats.replies === 3 && n.stats.reposts === 12 && n.stats.views === 2500, 'net: counters');
ok(n.url === 'https://x.com/alice/status/1001', 'net: url');

const o = hook.normalizeTweet(tweet('1002', userOld));
ok(o.handle === 'bob' && o.verified === false && o.avatar.includes('b.jpg'), 'net: legacy user shape still works');

const wrapped = hook.normalizeTweet({ __typename: 'TweetWithVisibilityResults', tweet: tweet('1003', userNew) });
ok(wrapped && wrapped.id === '1003', 'net: TweetWithVisibilityResults unwrapped');

const long = hook.normalizeTweet(Object.assign(tweet('1004', userNew), { note_tweet: { note_tweet_results: { result: { text: 'LONG '.repeat(100).trim(), entity_set: { urls: [] } } } } }));
ok(long.text.startsWith('LONG LONG') && long.text.length > 400, 'net: long post (note_tweet) is not truncated');

ok(hook.normalizeTweet({ rest_id: 'abc' }) === null && hook.normalizeTweet(null) === null && hook.normalizeTweet({ rest_id: '5' }) === null, 'net: garbage input → null');

/* response walking: quoted posts must NOT become separate bookmarks */
const quoted = tweet('2002', userOld);
const outer = tweet('2001', userNew); outer.quoted_status_result = { result: quoted };
const response = { data: { bookmark_timeline_v2: { timeline: { instructions: [{ type: 'TimelineAddEntries', entries: [
  { entryId: 'tweet-2001', content: { itemContent: { tweet_results: { result: outer } } } },
  { entryId: 'tweet-1001', content: { itemContent: { tweet_results: { result: tweet('1001', userNew) } } } },
  { entryId: 'cursor-bottom', content: { value: 'abc' } }
] }] } } } };
const got = hook.extractTweets(response);
ok(got.length === 2 && got[0].id === '2001' && got[1].id === '1001', 'net: ordered extraction, quoted post not duplicated');
ok(hook.extractTweets({ data: {} }).length === 0 && hook.extractTweets(null).length === 0, 'net: empty / null responses are fine');

/* operation names */
ok(hook.opOf('https://x.com/i/api/graphql/AbC-123/Bookmarks?variables=%7B%7D') === 'Bookmarks', 'net: op name parsed from URL');
ok(hook.opOf('https://x.com/i/api/1.1/jot.json') === '', 'net: non-graphql URL ignored');
ok(hook.isBookmarkListOp('Bookmarks') && hook.isBookmarkListOp('BookmarkFolderTimeline') && !hook.isBookmarkListOp('HomeTimeline') && !hook.isBookmarkListOp('CreateBookmark'), 'net: only list ops count as bookmark sync');


/* ───── v1.3.1: video files, GIFs, photos under renamed keys, quoted posts ───── */
const vtweet = (id, extra) => Object.assign(tweet(id, userNew), extra || {});
const vid = vtweet('4001', { legacy: { full_text: 'watch https://t.co/v', lang: 'en', created_at: 'Wed Mar 04 10:00:00 +0000 2026', favorite_count: 1,
  entities: { urls: [] }, extended_entities: { media: [{ type: 'video', url: 'https://t.co/v', media_url_https: 'https://pbs.twimg.com/ext_tw_video_thumb/9/pu/img/t.jpg',
    video_info: { aspect_ratio: [16, 9], variants: [
      { content_type: 'application/x-mpegURL', url: 'https://video.twimg.com/ext_tw_video/9/pu/pl/a.m3u8' },
      { bitrate: 256000, content_type: 'video/mp4', url: 'https://video.twimg.com/ext_tw_video/9/pu/vid/avc1/480x270/lo.mp4' },
      { bitrate: 2176000, content_type: 'video/mp4', url: 'https://video.twimg.com/ext_tw_video/9/pu/vid/avc1/1280x720/mid.mp4' },
      { bitrate: 10368000, content_type: 'video/mp4', url: 'https://video.twimg.com/ext_tw_video/9/pu/vid/avc1/1920x1080/hi.mp4' }] } }] } } });
const vn = hook.normalizeTweet(vid);
ok(vn.hasVideo && vn.video && vn.video.src.endsWith('mid.mp4'), 'video: picks the best mp4 that is still card-friendly (not 1080p, not m3u8)');
ok(vn.video.poster.includes('ext_tw_video_thumb') && Math.abs(vn.video.ratio - 16 / 9) < 0.01 && vn.video.gif === false, 'video: poster + aspect ratio');
ok(!vn.text.includes('t.co/v'), 'video: media t.co link removed from text');

const gif = vtweet('4002', { legacy: { full_text: 'lol', extended_entities: { media: [{ type: 'animated_gif', media_url_https: 'https://pbs.twimg.com/tweet_video_thumb/g.jpg',
  video_info: { variants: [{ bitrate: 0, content_type: 'video/mp4', url: 'https://video.twimg.com/tweet_video/g.mp4' }] } }] } } });
const gn = hook.normalizeTweet(gif);
ok(gn.video && gn.video.gif === true && gn.video.src.endsWith('g.mp4'), 'gif: detected and mp4 captured');

/* photos + video under keys we have never seen: found by URL scan */
const odd = { rest_id: '4003', core: { user_results: userNew }, legacy: { full_text: 'odd shape' },
  attachments_v9: { items: [{ asset: { photo_url: 'https://pbs.twimg.com/media/ZZZ.png' } }, { asset: { photo_url: 'https://pbs.twimg.com/media/YYY?format=jpg&name=small' } },
    { clip: { file: 'https://video.twimg.com/amplify_video/5/vid/avc1/720x1280/x.mp4?tag=14', still: 'https://pbs.twimg.com/amplify_video_thumb/5/img/s.jpg' } }] } };
const on = hook.normalizeTweet(odd);
ok(on.media.length === 2 && on.media[0] === 'https://pbs.twimg.com/media/ZZZ?format=png&name=medium' && on.media[1] === 'https://pbs.twimg.com/media/YYY?format=jpg&name=medium', 'media: photos found under unknown keys, normalised, de-duplicated');
ok(on.video && on.video.src.includes('x.mp4') && on.video.poster.includes('amplify_video_thumb'), 'media: video + poster found under unknown keys');

/* quote tweets */
const qt = tweet('5002', userOld, { full_text: 'quoted body https://t.co/m', entities: { urls: [] } });
const outerQ = tweet('5001', userNew, { full_text: 'my take https://t.co/qq', entities: { urls: [{ url: 'https://t.co/qq', expanded_url: 'https://x.com/bob/status/5002', display_url: 'x.com/bob/status/5002' }] }, is_quote_status: true, quoted_status_id_str: '5002' });
outerQ.quoted_status_result = { result: qt };
const qn = hook.normalizeTweet(outerQ);
ok(qn.quoted && qn.quoted.id === '5002' && qn.quoted.handle === 'bob' && qn.quotedId === '5002', 'quote: quoted post extracted with its author');
ok(qn.text === 'my take' && !qn.links.some((l) => l.url.includes('/status/5002')), 'quote: permalink removed from the text and the links');
ok(qn.quoted.url === 'https://x.com/bob/status/5002' && qn.quoted.stats === undefined, 'quote: url present, kept light');
ok(hook.extractTweets({ data: [outerQ] }).length === 1, 'quote: quoted post is not saved as a separate bookmark');

const wrappedQ = tweet('5003', userNew); wrappedQ.quoted_status_result = { result: { __typename: 'TweetWithVisibilityResults', tweet: tweet('5004', userOld) } };
ok(hook.normalizeTweet(wrappedQ).quoted.id === '5004', 'quote: visibility wrapper unwrapped');
const gone = tweet('5005', userNew, { quoted_status_id_str: '5006', quoted_status_permalink: { expanded: 'https://twitter.com/zed/status/5006' } });
gone.quoted_status_result = { result: { __typename: 'TweetTombstone', tombstone: { text: 'gone' } } };
const gq = hook.normalizeTweet(gone).quoted;
ok(gq && gq.unavailable === true && gq.id === '5006' && gq.handle === 'zed' && gq.url === 'https://x.com/zed/status/5006', 'quote: deleted / unavailable quoted post keeps id + link');
ok(hook.normalizeTweet(tweet('5007', userNew)).quoted === undefined, 'quote: normal post has no quote');
const nested = tweet('5009', userNew); const inner = tweet('5010', userOld); inner.quoted_status_result = { result: tweet('5011', userNew) }; nested.quoted_status_result = { result: inner };
ok(hook.normalizeTweet(nested).quoted.quoted === undefined, 'quote: nested only one level deep');

console.log('\nNET TESTS PASSED');
