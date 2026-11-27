# Security

Nook shows other websites inside iframes on your new tab page. Doing that well means working around protections that websites put in place on purpose. This document explains what Nook changes in your browser, what it never touches, and which risks remain, so you can decide for yourself.

## In short

- **Off by default.** A fresh install of Nook has no access to any website. Sites that refuse to be embedded just don't load in a pane; you can open them in a normal tab.
- **Opt-in.** If you turn on *Settings → Allow sites that block embedding*, Chrome asks you to confirm. After that, Nook removes up to two response headers, **only for iframes inside a Nook tab, and only while that tab is showing Nook.**
- **Nothing is read or sent.** Nook has no content scripts, does not read page contents, cookies or history, and makes no network requests of its own.

## Why websites block embedding

Websites can send `X-Frame-Options` or a `Content-Security-Policy` with a `frame-ancestors` directive to tell the browser "don't show me inside another page". This defends against **clickjacking**: a hostile page loads, say, your bank inside an invisible iframe and tricks you into clicking the bank's buttons while you think you are clicking something else.

## What Nook changes when you opt in

| Header | When Nook removes it | What else the header does |
| --- | --- | --- |
| `X-Frame-Options` | Always, for iframes in a Nook tab | Nothing. Its only job is to block framing. |
| `Content-Security-Policy` | Only when it contains `frame-ancestors` | Can also restrict which scripts run, where data may be sent, force HTTPS for sub-resources, and more. |

Chrome's extension API can remove or replace a whole header, but cannot edit one directive inside it. So when a site's CSP contains `frame-ancestors`, the **whole** CSP is removed for that iframe. Sites without `frame-ancestors` keep their CSP untouched.

How tightly this is scoped (see [`js/frame-rules.js`](js/frame-rules.js) and [`background.js`](background.js)):

- **Iframes only.** Rules match the `sub_frame` resource type. Pages you open in normal tabs are never modified, and neither is a page you navigate a Nook tab itself to. Within a Nook tab, though, the rules cover **every** iframe, including iframes that a site in a pane embeds itself (see risk 1).
- **One tab only.** Each rule carries the id of the Nook tab that asked for it. Other tabs are untouched, even if they embed the same sites.
- **Only sites you granted.** Chrome applies header changes only to sites the extension has access to. With the setting off, Nook has no site access and the rules do nothing.
- **In memory only.** These are session rules. They are never written to disk and disappear when Chrome restarts.
- **Removed promptly.** The Nook page adds its tab's rules when it opens and asks for them to be removed when it is hidden (`pagehide`). As a safety net, the background worker removes them when the tab closes, navigates to a non-Nook address, or no longer contains a Nook page. All changes run one at a time, in order, so a removal can't overtake a later addition.
- **Nothing outgoing is changed.** Request headers, cookies and the content of pages are never modified.

## Risks that remain when the setting is on

1. **Sites in panes can frame other sites.** Because the rules cover every iframe in a Nook tab, a site you open in a pane can embed another site, your bank for example, with that site's framing protection removed, and try the clickjacking trick described above against it. How much damage that could do depends on whether the embedded site keeps you logged in inside embedded frames. A page in a normal tab can't do this, because the rules only apply to tabs showing Nook. **Suggestion:** only open sites you trust in panes.

2. **Just after leaving Nook.** When you navigate a Nook tab to another site, there is a very short moment between the new page starting and the rules being removed. Nook removes them on `pagehide`, which happens before the new page can load its own iframes, so in practice this window is milliseconds.

3. **Weaker script protection inside panes.** For sites whose CSP contains `frame-ancestors` (common on large sites), that CSP, including its protection against injected scripts, is not enforced **while the site is shown in a Nook pane**, or inside a site in a pane. If such a site had a script-injection bug, it would be easier to exploit there than in a normal tab. The same site in a normal tab is unaffected. **Suggestion:** open your most sensitive sites (online banking, password managers, admin consoles) in a normal tab using the ↗ button, not in a pane.

4. **Logged-in sites.** Sites in panes get their own cookies (where Chrome allows cookies in embedded frames), so you may be logged in there. That is the point of showing them, but it means the pane is the real, logged-in site, just as a normal tab would be.

5. **Trusting the extension.** Site access technically lets an extension read and change any website. Nook uses it only for the two header rules above: no content scripts, no `webRequest`, no reading of pages. The source is open for anyone to check. As with any extension, a future malicious update could misuse access you have granted; Chrome Web Store updates are reviewed, and you can always switch the setting off or load a reviewed version yourself.

## How panes are kept apart from Nook

- Each pane's iframe is **sandboxed** with: `allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-storage-access-by-user-activation`. Notably **without `allow-top-navigation`**, so a framed site cannot redirect the Nook tab away.
- `allow-same-origin` keeps the framed site in **its own** origin, which it needs for its cookies and storage. It gives the site **no** access to Nook: Nook runs at `chrome-extension://…`, a different origin, so the browser's same-origin policy stops a framed site from reading Nook's page, notes or storage.
- Sites in panes may use the clipboard (read and write), full screen, autoplay, protected media (DRM) and picture-in-picture. Camera, microphone, location, screen sharing, payments and device access (USB, serial, HID, MIDI) are blocked for them.
- Chrome treats a permission that a site in a pane asks for as a request from the page at the top of the tab, which is Nook. So if you ever allow clipboard reading for a site in a pane, Chrome grants it to Nook, and every site you open in a pane can then read your clipboard. A permission you gave a site in a normal tab doesn't carry over to its pane.
- Nook does not listen for messages (`postMessage`) from framed sites.

## Notes and your data

- Notes, open panes and settings live in `chrome.storage.local` in your Chrome profile. Like your history and bookmarks, this is **not encrypted** on disk: anyone with access to your computer account can read it. Don't keep passwords in notes.
- Nothing is synced or uploaded. **Uninstalling Nook deletes all of it**, so export a backup first.
- Notes are rendered by Nook's own markdown renderer, which escapes all HTML. Links are only created for `http:`, `https:` and `mailto:` addresses. Chrome's default extension security policy (no inline scripts) is a second layer of defence.
- Imported backups are validated: unknown fields are dropped, panes may only point at `http(s)` addresses, and note text is always treated as text. A crafted backup file cannot run code.
- Site icons come from Chrome's local favicon cache (the `favicon` permission), not from an online icon service.

## Supported versions

Security fixes go into the latest release only. The Chrome Web Store updates installed copies automatically.

## Reporting a vulnerability

Please report security problems privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**, or go straight to <https://github.com/antekonjevic/ce-new-tab-home-page/security/advisories/new>. Please don't open a public issue for security problems.
