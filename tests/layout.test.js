const fs = require("fs");
const css = fs.readFileSync(__dirname + "/../manager.css", "utf8");
const html = fs.readFileSync(__dirname + "/../manager.html", "utf8");
const ok = (c, m) => { if (!c) { console.error("FAIL:", m); process.exit(1); } console.log("ok  -", m); };

const app = html.match(/<div class="app" id="app">([\s\S]*?)\n<\/div>\n<div class="drawer-scrim"/);
ok(app, "layout: scrim sits outside the .app grid container");
ok(!/drawer-scrim/.test(app[1]), "layout: no scrim inside the grid");
const children = (app[1].match(/^  <(aside|main)\b/gm) || []).length;
ok(children === 2, "layout: grid has exactly 2 children (drawer + main)");
const base = css.split("/* ───────── Responsive")[1].split("@media")[0];
ok(/\.drawer-scrim\s*\{[^}]*display:\s*none/.test(base), "layout: scrim hidden by default on desktop");
ok(/\.drawer\s*\{[^}]*grid-column:\s*1/.test(css) && /\.main\s*\{[^}]*grid-column:\s*2/.test(css), "layout: drawer and main pinned to separate grid columns");
console.log("\nLAYOUT TESTS PASSED");
