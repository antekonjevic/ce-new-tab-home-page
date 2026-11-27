# Testing

## Automated

```sh
npm test
```

Runs the tests in `tests/` with Node's built-in test runner (Node 22 or newer, no dependencies). They cover the parts that are easy to get subtly wrong:

- **Markdown rendering** (`tests/markdown.test.js`): formatting, nested lists, tasks, and above all that raw HTML is escaped and only `http(s)`/`mailto` links are created.
- **Note editor keys** (`tests/editing.test.js`): continuing and ending lists, indenting and outdenting.
- **Addresses, backups and syncing between tabs** (`tests/lib.test.js`): typed text is never turned into a search, unsafe schemes are refused, malformed backups are cleaned or rejected, and a tab's own saves are told apart from other tabs' saves.
- **Framing rules** (`tests/frame-rules.test.js`): rules stay limited to one tab and to iframes, and only the two framing headers are touched.
- **The repository itself** (`tests/repo.test.js`): versions match, files the manifest and the docs refer to exist, the README lists every module, and text files follow `.editorconfig`.

GitHub Actions runs the same tests on every push and pull request (`.github/workflows/ci.yml`).

What isn't automated: anything needing a real Chrome (iframes, permissions, storage, the editor). Use the checklist below before each release.

## Manual release checklist

Use a fresh Chrome profile so old data and permissions don't hide problems:

```sh
# macOS
open -na "Google Chrome" --args --user-data-dir=/tmp/nook-test-profile
```

Then load the folder unpacked from `chrome://extensions` (Developer mode on).

### Install
- [ ] No errors on the extension card in `chrome://extensions` (no red **Errors** button).
- [ ] **Details** shows no site-access warnings before the setting is turned on.
- [ ] Opening a new tab shows Nook; Chrome's "Change back?" prompt offers to keep it.

### Panes
- [ ] `example.com` opens in a pane (it allows embedding) with its favicon.
- [ ] `github.com` refuses to load and the notice bar appears.
- [ ] **Allow** in the notice shows Chrome's permission prompt; accepting reloads the pane and GitHub shows.
- [ ] Settings → switch off: GitHub refuses again after its pane reloads. Switch on again works.
- [ ] Typing `weather berlin` shows the "doesn't look like a web address" message; nothing opens.
- [ ] A local server (e.g. `localhost:3000`) opens over `http`.
- [ ] Width presets, dragging the right edge, double-clicking the edge (back to Fill).
- [ ] Move left / right, reload, ↗ opens a normal tab, editing the pane's address + Enter.
- [ ] Reload the Nook tab: panes come back in the same order and widths.

### Framing rules are cleaned up
Open the service worker console (`chrome://extensions` → Nook → **service worker**) and run
`await chrome.declarativeNetRequest.getSessionRules()`.
- [ ] With a Nook tab open: 2 rules per Nook tab.
- [ ] After typing another site's address into a Nook tab's omnibox: that tab's rules are gone.
- [ ] After closing all Nook tabs: `[]`.

### Notes
- [ ] `+` creates a note in edit mode; the first line becomes the title in the sidebar.
- [ ] Text survives reloading the tab.
- [ ] Enter continues `-`, `1.` and `- [ ]` lists; Enter on an empty item ends the list; Tab / Shift+Tab indent.
- [ ] Esc shows the preview; double-click returns to editing.
- [ ] Ticking a checkbox in preview updates the text and survives reload.
- [ ] `[[Some title]]` opens that note, or creates it if missing.
- [ ] A web link opens as a pane; Cmd/Ctrl-click opens a normal tab. An email link doesn't open a pane.
- [ ] Delete asks first; closing an empty new note discards it.
- [ ] Search filters the list.
- [ ] With two Nook tabs open, editing a note in one updates the other.

### Several Nook tabs
- [ ] Opening a site in one Nook tab adds it to the other, without reloading the other tab's panes.
- [ ] Closing, moving or resizing a pane in one tab does the same in the other.
- [ ] Reloading either tab shows the same panes as the other.

### Data
- [ ] Export downloads `nook-backup-YYYY-MM-DD.json`.
- [ ] Import → **Replace** restores exactly the exported state.
- [ ] Import → **Merge** reports added / updated counts correctly.
- [ ] Importing an unrelated JSON file shows an error and changes nothing.

### Look
- [ ] Theme cycles System → Light → Dark and is remembered.
- [ ] Sidebar toggle is remembered.

### Package
- [ ] `npm run package` runs the tests, then produces `dist/nook.zip` containing only the extension files plus `LICENSE` and `THIRD_PARTY_NOTICES.md`.
