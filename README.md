<div align="center">

<img src="icons/icon128.png" alt="X Bookmarks Pro" width="96" height="96" />

# X Bookmarks Pro

**A premium, local-first bookmark manager for X (Twitter)**

<sub>Turn X bookmarks into a real, searchable personal knowledge base — with a Material Design 3 UI.</sub>

<br/>

![Manifest](https://img.shields.io/badge/Manifest-V3-1a73e8?style=for-the-badge)
![Version](https://img.shields.io/badge/Version-1.3.1-188038?style=for-the-badge)
![Privacy](https://img.shields.io/badge/Privacy-100%25_Local-8e24aa?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-f9ab00?style=for-the-badge)

<br/>

**English** · [فارسی](./README.fa.md)

<br/>

[Install](#-install) · [Features](#-features) · [How it works](#-how-it-works) · [Browser support](#-browser-support) · [Privacy](#-privacy) · [Development](#-development)

</div>

---

## Why X Bookmarks Pro?

X's built-in bookmarks are a single flat list with weak search. **X Bookmarks Pro** turns them into a private library you can actually use: searchable, organized, exportable — with no server, no account, and no tracking.

> Everything is stored locally in your browser. Nothing is sent anywhere.

## Features

<table>
<tr>
<td width="50%">

### Capture & sync
- **Instant capture**: every bookmark you add on X is saved automatically.
- **Quick / full sync** to import your existing X bookmarks.
- **Optional background auto-sync** (every 6/12/24 hours) to pull in bookmarks added on other devices (e.g. your phone).
- **Deletion-aware**: if you remove a bookmark from X, your local copy is kept and marked as "Removed from X".

</td>
<td width="50%">

### Organize
- **Collections** (colored folders).
- Multiple **tags** per post.
- **Private notes** on any bookmark.
- **Star** important items.
- **Archive** and **Trash** (30-day recovery).
- **Undo** for destructive actions.

</td>
</tr>
<tr>
<td width="50%">

### Powerful search
Fast search with pro operators:
- `from:alice` — by author
- `tag:work` — by tag
- `col:reading` — by collection
- `has:media|video|quote|link|note` — by content
- `is:starred` — starred only
- `before:2025-01-01` / `after:...` — date range
- `"exact phrase"` and `-exclude`
- Hashtags supported, with Persian/Arabic-aware text normalization.

</td>
<td width="50%">

### Power-user workflow
- **In-page save button on X**: a Material popover on every post to save, star, and file into a collection without leaving the timeline.
- **Bulk actions** with multi-select and Shift-range selection.
- **Grid / list / compact** views + sorting (saved date, post date, likes, author).
- **Quick filters**: media, video, link, note, starred, and time range.

</td>
</tr>
<tr>
<td width="50%">

### Insights & rediscovery
- **Stats dashboard**: totals, starred, media/notes.
- **Posts by publish month** (last 12 months).
- Top **authors**, **hashtags**, and **tags**.
- **"Surprise me"** to rediscover a forgotten bookmark.

</td>
<td width="50%">

### Backup & export
- **JSON** export (full backup)
- **CSV** export (spreadsheets)
- **Markdown** export (Obsidian / Notion friendly)
- **JSON import** with safe merge (no data loss)
- Export everything or just the current view/selection.

</td>
</tr>
</table>

### Rich content capture
- **Photos** with a lightbox.
- **Playable video/GIF** (uses the mp4 X serves).
- **Quoted posts** rendered as a card (text + media).
- Stores text, author, avatar, date, links, and stats (likes/reposts/replies/views).

### Polished UI
- **Material Design 3** with light/dark/system theme.
- 6 accent colors.
- **English & Persian (RTL)** UI.
- Persian or Gregorian calendar display.
- Keyboard shortcuts: `/` search, `j/k` navigate, `s` star, `e` archive, `#` delete, `o` open, `n` note, `x` select, `r` random, `?` help.

## Install

### Chrome / Brave / Edge / Opera (Chromium)
1. Download this repo (`Code → Download ZIP`) and unzip it.
2. Open `chrome://extensions` (Brave: `brave://extensions`, Edge: `edge://extensions`).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the project folder.
5. Sign in to [x.com](https://x.com), click the extension icon (or press `Alt+Shift+B`), then hit **Sync with X**.

> After updating files, click Reload on the extension card and refresh x.com.

### Firefox
1. Download/unzip the folder.
2. Use the Firefox manifest: copy/rename `manifest.firefox.json` to `manifest.json`.
3. Open `about:debugging#/runtime/this-firefox`.
4. Click **Load Temporary Add-on** and select `manifest.json`.

> Permanent Firefox distribution requires Mozilla signing (AMO). Temporary loading is perfect for personal use.

## Browser support

| Browser | Status | Install |
|---|---:|---|
| Google Chrome (111+) | ✅ Fully supported | Load unpacked |
| Brave | ✅ Fully supported | Load unpacked (Shields not required off) |
| Microsoft Edge | ✅ Fully supported | Load unpacked |
| Opera / Vivaldi / Arc / other Chromium | ✅ MV3 compatible | Load unpacked |
| Firefox (121+) | ✅ Compatible | Temporary add-on (Firefox manifest) |

> Default shortcuts: `Alt+Shift+B` (open manager) and `Alt+Shift+S` (quick sync). You can change them in your browser's shortcuts page.

## How it works

X does not provide a free bookmarks API, so the extension reads what X's own web app already loads for you:

1. **Network layer (primary):** `net-hook.js` reads X's own JSON responses (Bookmarks/Timeline) to capture structured data (full text, real counters, expanded links, media). This is independent of the page layout.
2. **DOM layer (fallback):** if network data is missing, it reads the visible posts on `x.com/i/bookmarks`.
3. **Local storage:** data is stored in the browser's `storage.local` and shown in the manager (`manager.html`).

The extension only *reads* responses; it never sends fake requests to X and never touches your password or tokens.

## Privacy

- **100% local** — data stays in your browser.
- **No server, no account, no analytics, no trackers.**
- **No access to your password or tokens.**
- Permissions are limited to storage/alarms and running on `x.com` / `twitter.com`.
- The diagnostics report (only if you use it) contains structural info only and **never includes post text, usernames, or links**.

## Limitations (transparent)

- Unofficial project, not affiliated with X Corp.
- X may change its internal JSON or page structure; the extension is built to be resilient (two independent layers + multiple strategies), but major changes may require an update.
- X does not expose the exact "bookmarked at" time; X order is preserved and sync time is used as the saved date.
- Only media **links** are stored (not the files). If X removes media, it may stop loading.
- Automated page reading may conflict with X's terms — **use at your own risk**.

## Project structure

```text
.
├── manifest.json          # Extension manifest (MV3, Chromium)
├── manifest.firefox.json  # Firefox-specific manifest
├── background.js          # Service worker: shortcuts, manual/auto sync
├── net-hook.js            # Reads X network JSON in page context (MAIN world)
├── net-bridge.js          # Bridges network data to the content script
├── content.js             # Scrape/sync/save on x.com
├── inline.js              # In-post "save to collection" button
├── xdom.js                # Resilient DOM adapter (multi-strategy)
├── manager.html/css/js    # Manager UI (Material 3)
├── lib.js                 # Pure logic (search, export, merge, theme, ...)
├── i18n.js                # English/Persian strings
├── icons/                 # Extension icons
└── tests/                 # Unit/DOM-simulated tests
```

## Development

```bash
# run tests (Node.js >= 18)
npm test

# optional DOM-resilience tests
npm i --no-save jsdom
npm test
```

## Contributing

Bug reports and PRs are welcome. If X changes break capture/parsing, the fastest fix is usually:
- provide a sample from the in-extension **Copy diagnostics** button, or
- add a new strategy/field mapping in `xdom.js` / `net-hook.js`.

## License

[MIT](./LICENSE)

---

<div align="center">

Built for people who take their bookmarks seriously. 🔖

</div>
