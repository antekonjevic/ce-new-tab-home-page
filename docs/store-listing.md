# Chrome Web Store listing

Copy these into the Chrome Web Store developer dashboard. Field names follow the dashboard's tabs.

## Package

Build the upload with `npm run package` (it runs the tests first), then upload `dist/nook.zip`.

## Store listing

**Name:** Nook

**Summary** (132 characters max):

> A private home tab: open sites side by side in resizable panes and keep markdown notes. Everything stays on your device.

**Category:** Productivity → Workflow & Planning

**Language:** English

**Homepage URL:** https://github.com/antekonjevic/ce-new-tab-home-page

**Support URL:** https://github.com/antekonjevic/ce-new-tab-home-page/issues

**Description:**

```
Nook turns your new tab into a quiet, private workspace.

OPEN SITES SIDE BY SIDE
Type an address and the site opens in a pane. Open several and they sit next to each other. Give each one its own width (Fill, phone, tablet, laptop or desktop size) or drag its edge to any size. Your layout is still there next time you open a tab.

NOTES THAT STAY WITH YOU
Write notes in markdown right next to your sites: headings, lists, checkboxes you can tick, links, and [[links between notes]]. Notes save as you type.

PRIVATE BY DESIGN
• No account, no sign-in, no server.
• No analytics, no tracking, no ads.
• Your notes and layout never leave your device.
• Nothing you type is sent to a search engine.
• Export everything to a single file whenever you like, and import it again on another computer.

YOU DECIDE WHAT IT CAN DO
Nook installs with no access to any website. Many large sites refuse to be shown inside other pages. If you want them in panes, turn on "Allow sites that block embedding" in Settings: Chrome asks you to confirm, and you can turn it off at any time. Nook only removes the "don't embed me" headers, only inside Nook tabs, and never reads the pages themselves.

OPEN SOURCE
Nook is MIT licensed. Read the code, the privacy policy and a plain-language security write-up on GitHub: github.com/antekonjevic/ce-new-tab-home-page

Tips
• Press / to jump to the address bar.
• Click a link in a note to open it as a pane; Cmd/Ctrl-click opens a normal tab.
• Uninstalling Nook deletes your notes, so export a backup first.
```

**Graphic assets:**

- Store icon (128×128): `icons/icon-128.png`
- Small promo tile (440×280): `store/promo-small-440x280.png`
- Screenshots (1280×800, at least one, up to five). Suggested shots, all with realistic sample content:
  1. Two sites side by side plus a note pane (light theme).
  2. A note in preview: headings, ticked and unticked tasks, a link.
  3. A phone-width pane next to a Fill pane, to show sizing.
  4. The same layout in dark theme.
  5. The Settings dialog showing the opt-in switch and "Your data" text.

  Tip: set the Chrome window to exactly 1280×800, or capture larger and scale down to 1280×800 keeping the 16:10 ratio.

## Privacy practices

**Single purpose:**

> Nook replaces the new tab page with a personal workspace where the user views websites they choose side by side and keeps notes.

**Permission justifications:**

| Permission | Justification |
| --- | --- |
| `storage` | Saves the user's notes, open panes and settings locally on their device. |
| `unlimitedStorage` | Notes can grow past the default storage quota; without this, saving could fail and the user could lose notes. |
| `declarativeNetRequestWithHostAccess` | When the user opts in, removes the X-Frame-Options header, and a Content-Security-Policy header that contains frame-ancestors, from iframe responses inside the Nook tab only, so the sites the user chose can be shown in panes. Rules are session-only and limited to that tab's id. Without host access, which is off by default, the rules have no effect. |
| `favicon` | Shows each site's icon in its pane header, from Chrome's local favicon cache. |
| Optional host permission `<all_urls>` | Requested only when the user turns on "Allow sites that block embedding" in Settings. Chrome applies the header rules above only to sites the extension can access. The user can open any site in a pane, so the set of sites can't be narrowed in advance. Nook has no content scripts and never reads page contents. |

**Remote code:** No, I am not using remote code. (All scripts are packaged in the extension.)

**Data usage:** Leave every data type unchecked; Nook collects none of them. Tick all three certifications:

- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:** https://github.com/antekonjevic/ce-new-tab-home-page/blob/main/PRIVACY.md (this assumes the repository's default branch is `main`).

## Test instructions for reviewers

```
1. Open a new tab. Nook replaces the new tab page; choose "Keep it" if Chrome asks.
2. Type example.com in the top bar and press Open. The site loads in a pane (it allows embedding).
3. Type github.com and press Open. GitHub refuses to load, and a notice offers to allow such sites.
4. Click Allow (or Settings → "Allow sites that block embedding"). Chrome asks for site access. After accepting, the GitHub pane reloads and displays.
5. Click + in the sidebar to create a note. Type "# Test" and "- [ ] task", press Esc to preview, tick the checkbox.
6. Click Export to download a JSON backup; Import restores it.
No account or login is needed.
```

## Distribution

Visibility: Public. Regions: all.
