const vm = require('vm'), fs = require('fs');
const dir = __dirname + '/../';
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } console.log('ok  -', m); };

function makeEnv(initial) {
  const data = { ...initial }, calls = { alarmsCreated: [], winCreated: [], winRemoved: [], tabsCreated: [], alarmsCleared: [] };
  const listeners = {};
  const ev = (n) => ({ addListener: (f) => { listeners[n] = f; } });
  let nextWin = 100; const openWins = new Set();
  const chrome = {
    storage: { local: {
      get: async (k) => { if (typeof k === 'string') return k in data ? { [k]: data[k] } : {}; const o = {}; (Array.isArray(k) ? k : Object.keys(k || {})).forEach((x) => { if (x in data) o[x] = data[x]; }); return o; },
      set: async (o) => { Object.assign(data, o); }, remove: async (k) => { [].concat(k).forEach((x) => delete data[x]); } }, onChanged: ev('storageChanged') },
    alarms: { create: (n, o) => calls.alarmsCreated.push([n, o]), clear: async (n) => { calls.alarmsCleared.push(n); }, get: async () => null, onAlarm: ev('alarm') },
    windows: { create: async (o) => { calls.winCreated.push(o); const w = { id: nextWin++ }; openWins.add(w.id); return w; },
      remove: async (id) => { calls.winRemoved.push(id); openWins.delete(id); }, get: async (id) => { if (!openWins.has(id)) throw new Error('no'); return { id }; }, update: async () => {}, onRemoved: ev('winRemoved') },
    tabs: { query: async () => [], create: async (o) => calls.tabsCreated.push(o), update: async () => {} },
    runtime: { getURL: (p) => 'chrome-extension://x/' + p, onMessage: ev('message'), onInstalled: ev('installed'), onStartup: ev('startup') },
    action: { onClicked: ev('action') }, commands: { onCommand: ev('command') }
  };
  const ctx = vm.createContext({ chrome, setTimeout: (f) => { f(); return 0; }, Date, console, Promise });
  vm.runInContext(fs.readFileSync(dir + 'background.js', 'utf8'), ctx);
  return { data, calls, listeners, openWins };
}
const tick = () => new Promise((r) => setImmediate(r));

(async () => {
  // 1) disabled → alarm alarm does nothing
  let e = makeEnv({ cfg: { autoSync: false } });
  await e.listeners.alarm({ name: 'xbp-auto-sync' }); await tick();
  ok(e.calls.winCreated.length === 0, 'auto-sync OFF: no window opened');

  // 2) enabling schedules a periodic alarm
  e = makeEnv({ cfg: { autoSync: true, autoSyncHours: 6 } });
  await e.listeners.storageChanged({ cfg: { oldValue: { autoSync: false }, newValue: { autoSync: true, autoSyncHours: 6 } } }, 'local'); await tick();
  const al = e.calls.alarmsCreated.find((a) => a[0] === 'xbp-auto-sync');
  ok(al && al[1].periodInMinutes === 360 && al[1].delayInMinutes === 2, 'enabling schedules alarm every 6h (first run in 2 min)');

  // 3) alarm → unfocused popup window + pendingSync(auto)
  await e.listeners.alarm({ name: 'xbp-auto-sync' }); await tick();
  ok(e.calls.winCreated.length === 1 && e.calls.winCreated[0].focused === false && e.calls.winCreated[0].type === 'popup', 'alarm opens an unfocused popup window');
  ok(e.data.pendingSync && e.data.pendingSync.auto === true && e.data.pendingSync.mode === 'quick', 'pendingSync flagged auto+quick');
  const autoWin = e.data.autoWin;
  ok(typeof autoWin === 'number', 'auto window id remembered');
  ok(e.calls.alarmsCreated.some((a) => a[0] === 'xbp-auto-kill'), 'safety-kill alarm armed');

  // 4) a second alarm while the window is still open does nothing
  await e.listeners.alarm({ name: 'xbp-auto-sync' }); await tick();
  ok(e.calls.winCreated.length === 1, 'no duplicate window while one is open');

  // 5) SAFETY: finishing message from ANOTHER window must not close anything
  await e.listeners.message({ type: 'sync-finished', auto: true, ok: true }, { tab: { windowId: 999 } }, () => {}); await tick(); await tick();
  ok(e.calls.winRemoved.length === 0, "message from a user's own window never closes it");

  // 6) finishing message from the auto window closes exactly that window
  await e.listeners.message({ type: 'sync-finished', auto: true, ok: true }, { tab: { windowId: autoWin } }, () => {}); await tick(); await tick(); await tick();
  ok(e.calls.winRemoved.length === 1 && e.calls.winRemoved[0] === autoWin, 'auto window closed after finishing');
  ok(!('autoWin' in e.data), 'autoWin cleared');

  // 7) recently synced → skip
  e = makeEnv({ cfg: { autoSync: true, autoSyncHours: 12 }, meta: { lastSync: Date.now() - 3600e3 } });
  await e.listeners.alarm({ name: 'xbp-auto-sync' }); await tick();
  ok(e.calls.winCreated.length === 0, 'skips when a sync happened recently');

  // 8) kill alarm closes a stuck auto window
  e = makeEnv({ cfg: { autoSync: true, autoSyncHours: 12 } });
  await e.listeners.alarm({ name: 'xbp-auto-sync' }); await tick();
  const w2 = e.data.autoWin;
  await e.listeners.alarm({ name: 'xbp-auto-kill' }); await tick(); await tick();
  ok(e.calls.winRemoved.includes(w2), 'stuck auto window is closed by the safety alarm');

  // 9) manual sync message
  e = makeEnv({});
  await new Promise((r) => e.listeners.message({ type: 'sync', mode: 'full' }, {}, r));
  ok(e.data.pendingSync.mode === 'full' && !e.data.pendingSync.auto && e.calls.tabsCreated.length === 1, 'manual sync opens a tab (not a popup)');
  console.log('\nBACKGROUND TESTS PASSED');
})().catch((x) => { console.error(x); process.exit(1); });
