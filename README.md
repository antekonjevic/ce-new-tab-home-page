<p align="center"><img src="icons/icon-128.png" width="96" height="96" alt=""></p>

# Nook

A private home tab for Chrome. Open websites side by side in resizable panes and keep markdown notes next to them.

- **No account, no server, no tracking.** Everything stays in your browser.
- **You stay in control.** Nook installs with no access to any website. Sites that refuse to be embedded only work if you switch that on yourself.
- **Your data is portable.** Export everything to one JSON file and import it anywhere.

## Install

**From source:**

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the repository folder.
4. Open a new tab. If Chrome asks whether to keep the new tab page, keep it.

Requires Chrome 128 or newer.

## Using Nook

**Panes**
- Type a web address in the top bar (e.g. `example.com`) and press **Open**. Nook never sends what you type to a search engine. Local addresses such as `localhost:3000` open over `http`.
- Set a pane's width from its menu (Fill, Phone 390, Tablet 768, Laptop 1024, Desktop 1440) or drag its right edge. Double-click the edge to go back to Fill. Panes scroll sideways when they don't fit.
- Edit the address in a pane's header and press Enter to go somewhere else. ↻ returns to the saved address, ↗ opens the site in a normal tab.
- Your panes, their order and widths are remembered, and every open Nook tab shows the same ones.

**Sites that block embedding**
Many sites refuse to be shown inside other pages. To allow them in panes, turn on **Settings → Allow sites that block embedding**, or click **Allow** in the notice that appears. Chrome asks you to confirm; you can switch it off at any time. Read [SECURITY.md](SECURITY.md) for exactly what this changes.

**Notes**
- `+` in the sidebar starts a note. The first line is its title.
- Markdown: `# headings`, `**bold**`, `*italic*`, `~~strike~~`, `` `code` ``, code blocks, `> quotes`, `---`, bullet and numbered lists, `- [ ] tasks` (tick them in the preview), `[text](https://…)`, bare links, and `[[Note title]]` to link to another note (it's created if it doesn't exist).
- Esc or the eye icon shows the preview; double-click the preview to edit.
- Enter continues a list, Enter on an empty item ends it, Tab and Shift+Tab indent.
- Clicking a web link opens it as a pane; Cmd/Ctrl-click opens a normal tab.
- Changes show up straight away in every open Nook tab.

**Your data**
Export and Import are at the bottom of the sidebar. Import can **merge** (adds new notes and keeps the newest copy of each) or **replace** everything. Uninstalling Nook deletes your notes, so export first.

Press `/` to jump to the address bar.

## Known limits

- Some sites still won't work in a pane: they detect being embedded with scripts, or their login needs cookies Chrome blocks in embedded pages. Use ↗.
- A pane shows the address you opened, not the page you clicked through to inside the site (browsers hide that from other pages).
- Phone and Tablet widths only change the pane's width; the site still sees a desktop browser.
- Every new tab loads all open panes, so many heavy sites make new tabs slower.

## Development

No build step and no dependencies. Edit the files, then click the reload icon on Nook's card in `chrome://extensions`.

```sh
npm test          # unit and repository checks (Node 22+)
npm run icons     # redraw icons/ and store/ artwork
npm run package   # run the tests, then build dist/nook.zip for the Chrome Web Store (needs zip)
```

| Path | What it is |
| --- | --- |
| `manifest.json` | The extension manifest |
| `newtab.html`, `styles.css` | The page and its styles |
| `js/app.js` | Entry point: startup and the controls outside the panes |
| `js/store.js` | State, saving to `chrome.storage.local`, and syncing between Nook tabs |
| `js/panes.js` | The row of panes, and website panes |
| `js/notes.js` | Notes, note panes and the sidebar list |
| `js/embedding.js` | The "Allow sites that block embedding" setting and notice |
| `js/settings.js` | Theme, sidebar and the Settings dialog |
| `js/backup.js` | Export and import |
| `js/ui.js` | Icons, toasts and the confirmation dialog |
| `js/markdown.js` | The markdown renderer |
| `js/editing.js` | What Enter, Tab and Shift+Tab do in the note editor |
| `js/lib.js` | Pure helpers: address parsing, backup validation, merging, telling tabs' changes apart |
| `js/frame-rules.js` | The header rules that let sites load in panes |
| `background.js` | Adds and removes those rules per tab |
| `scripts/make-icons.mjs` | Draws `icons/` and `store/` |
| `tests/` | Unit tests, plus checks that keep the repository consistent |
| `docs/testing.md` | Manual release checklist |
| `docs/store-listing.md` | Chrome Web Store listing text and answers |

See [CONTRIBUTING.md](CONTRIBUTING.md) before sending a change.

## Privacy and security

- [PRIVACY.md](PRIVACY.md): what Nook stores (only on your device) and what it never does.
- [SECURITY.md](SECURITY.md): what the embedding setting changes, the risks that remain, and how to report a vulnerability.

## License

[MIT](LICENSE) © Ante Konjevic. Some icons are adapted from Feather and Lucide; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
