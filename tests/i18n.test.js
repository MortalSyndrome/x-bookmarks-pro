const fs = require('fs');
const I = require('../i18n.js');
const dir = __dirname + '/../';
const fa = Object.keys(I.dict.fa), en = Object.keys(I.dict.en);
const miss = [];
fa.filter(k => !en.includes(k)).forEach(k => miss.push('missing in en: ' + k));
en.filter(k => !fa.includes(k)).forEach(k => miss.push('missing in fa: ' + k));

const src = ['manager.js', 'content.js', 'manager.html'].map(f => fs.readFileSync(dir + f, 'utf8')).join('\n');
const used = new Set();
for (const m of src.matchAll(/\bt\(\s*["']([a-z0-9_]+)["']/g)) used.add(m[1]);
for (const m of src.matchAll(/data-i18n(?:-ph|-title)?="([a-z0-9_]+)"/g)) used.add(m[1]);
for (const m of src.matchAll(/["']((?:nav|sort|view|range|chip|act|menu|fmt|bulk|dlg|note|tags|cols|col|empty|onb|snack|confirm|stats|set|theme|cal|sc|rediscover|cs|fab|sync|search|prompt|saved|x|trash|more|random|video|app)_?[a-z0-9_]*)["']/g)) if (en.includes(m[1])) used.add(m[1]);
// dynamic: t("nav_" + v)
['nav_all','nav_starred','nav_archived','nav_trash','nav_stats','nav_settings'].forEach(k => used.add(k));
for (const k of used) if (!k.endsWith('_') && !en.includes(k)) miss.push('used but undefined: ' + k);
console.log('keys fa/en:', fa.length, en.length, '| used:', used.size);
console.log(miss.length ? miss.join('\n') : 'i18n OK'); if (miss.length) process.exit(1);
