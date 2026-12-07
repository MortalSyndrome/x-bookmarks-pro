// X Bookmarks Pro – service worker
// Cross-browser (Chrome/Brave/Edge/Opera/Firefox) service worker
if (typeof browser === "undefined" && typeof chrome !== "undefined") globalThis.browser = chrome;
const B = globalThis.browser || globalThis.chrome;
const MANAGER = B.runtime.getURL("manager.html");
const ALARM = "xbp-auto-sync";
const KILL = "xbp-auto-kill";

/* ───────── Open manager / manual sync ───────── */
async function openManager(hash) {
  const tabs = await B.tabs.query({ url: MANAGER + "*" });
  if (tabs.length) {
    await B.tabs.update(tabs[0].id, { active: true, url: hash ? MANAGER + hash : undefined });
    try { await B.windows.update(tabs[0].windowId, { focused: true }); } catch (e) {}
  } else {
    await B.tabs.create({ url: MANAGER + (hash || "") });
  }
}

async function startSync(mode) {
  await B.storage.local.set({ pendingSync: { mode: mode || "quick", at: Date.now() } });
  const target = "https://x.com/i/bookmarks";
  const tabs = await B.tabs.query({ url: ["https://x.com/*", "https://twitter.com/*"] });
  if (tabs.length) {
    await B.tabs.update(tabs[0].id, { url: target, active: true });
    try { await B.windows.update(tabs[0].windowId, { focused: true }); } catch (e) {}
  } else {
    await B.tabs.create({ url: target });
  }
}

/* ───────── Automatic background sync ─────────
   Every N hours a small, unfocused popup window opens x.com/i/bookmarks, the content script
   runs a quick sync and reports back, then ONLY that window is closed. */
async function scheduleAuto(delayMin) {
  const { cfg } = await B.storage.local.get("cfg");
  await B.alarms.clear(ALARM);
  if (!cfg || !cfg.autoSync) return;
  const period = Math.max(60, (cfg.autoSyncHours || 12) * 60);
  B.alarms.create(ALARM, { delayInMinutes: delayMin || period, periodInMinutes: period });
}

async function autoSync() {
  const { cfg, meta, autoWin } = await B.storage.local.get(["cfg", "meta", "autoWin"]);
  if (!cfg || !cfg.autoSync) return;
  if (autoWin) {                                   // a previous auto window is still alive
    try { await B.windows.get(autoWin); return; } catch (e) { await B.storage.local.remove("autoWin"); }
  }
  const hours = cfg.autoSyncHours || 12;
  if (meta && meta.lastSync && Date.now() - meta.lastSync < hours * 3600e3 * 0.5) return; // synced recently
  await B.storage.local.set({ pendingSync: { mode: "quick", auto: true, at: Date.now() } });
  try {
    const w = await B.windows.create({ url: "https://x.com/i/bookmarks", type: "popup", focused: false, width: 520, height: 720, left: 16, top: 16 });
    await B.storage.local.set({ autoWin: w.id });
    B.alarms.create(KILL, { delayInMinutes: 2 });  // safety net
  } catch (e) {
    await B.storage.local.remove("pendingSync");
  }
}

async function closeAutoWindow() {
  const { autoWin } = await B.storage.local.get("autoWin");
  if (!autoWin) return;
  try { await B.windows.remove(autoWin); } catch (e) {}
  await B.storage.local.remove("autoWin");
  await B.alarms.clear(KILL);
}

B.alarms.onAlarm.addListener((a) => {
  if (a.name === ALARM) autoSync();
  if (a.name === KILL) closeAutoWindow();
});
B.windows.onRemoved.addListener(async (id) => {
  const { autoWin } = await B.storage.local.get("autoWin");
  if (autoWin === id) await B.storage.local.remove("autoWin");
});
B.storage.onChanged.addListener((ch, area) => {
  if (area === "local" && ch.cfg) {
    const o = ch.cfg.oldValue || {}, n = ch.cfg.newValue || {};
    if (o.autoSync !== n.autoSync || o.autoSyncHours !== n.autoSyncHours) scheduleAuto(n.autoSync ? 2 : 0);
  }
});
B.runtime.onInstalled.addListener(() => scheduleAuto(5));
B.runtime.onStartup.addListener(async () => {
  const a = await B.alarms.get(ALARM);
  if (!a) scheduleAuto(5);
});

/* ───────── Commands, action, messages ───────── */
(B.action || B.browserAction).onClicked.addListener(() => openManager());

B.commands.onCommand.addListener((cmd) => {
  if (cmd === "open-manager") openManager();
  if (cmd === "sync-quick") startSync("quick");
});

B.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return;
  if (msg.type === "open-manager") { openManager(msg.hash).then(() => sendResponse({ ok: true })); return true; }
  if (msg.type === "sync") { startSync(msg.mode).then(() => sendResponse({ ok: true })); return true; }
  if (msg.type === "sync-finished" && msg.auto) {
    // only ever close the window WE opened for the automatic sync
    B.storage.local.get("autoWin").then(({ autoWin }) => {
      if (autoWin && sender.tab && sender.tab.windowId === autoWin) setTimeout(closeAutoWindow, 1500);
    });
  }
});
