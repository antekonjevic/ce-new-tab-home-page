# Privacy policy

_Last updated: 26 November 2026_

Nook is a Chrome extension that replaces your new tab page with a place to view websites side by side and keep notes. **Nook does not collect, transmit, sell or share any of your data.** There are no accounts, no analytics, no tracking and no ads.

## What Nook stores, and where

Nook stores the following only in your browser, using Chrome's local extension storage (`chrome.storage.local`) on your device:

- the notes you write;
- the panes you have open (their web addresses, widths and order, and whether a note pane shows the editor or the preview);
- your settings (theme, whether the sidebar is shown, whether you dismissed a notice).

This data never leaves your device. It is shared between the Nook tabs open in that Chrome profile, but it is not synced to other devices and is not sent to the developer or to anyone else.

## Network activity

Nook makes no network requests of its own. When you open a website in a pane, your browser loads it directly from that website, just as it would in a normal tab, and that website's own privacy policy applies. Site icons are read from Chrome's local favicon cache. Nook does not send what you type in the address bar to any search engine or other service.

## Permissions

| Permission | Why Nook needs it |
| --- | --- |
| Storage, unlimited storage | To save your notes, panes and settings on your device, without a size limit that could cause notes to be lost. |
| Declarative net request (with host access) | To let websites that normally refuse to be embedded show inside panes. This only does anything after you turn on the setting below. See [SECURITY.md](SECURITY.md). |
| Favicon | To show each site's icon in its pane, from Chrome's local cache. |
| Access to websites (optional, off by default) | Requested only if you turn on *Settings → Allow sites that block embedding*. Used only to remove the headers that block embedding, for iframes inside Nook tabs. Nook never reads page contents. You can turn it off at any time. |

## Export and import

Export creates a JSON file containing your notes, panes and settings, saved wherever you choose. Import reads a file you pick. Nook never sends these files anywhere.

## Deleting your data

Delete individual notes in Nook, or uninstall the extension to remove everything it has stored. Export a backup first if you want to keep your notes.

## Children

Nook does not knowingly collect any information from anyone, including children.

## Changes

If this policy changes, the new version will be published in this file with a new "last updated" date.

## Contact

Questions about privacy: open an issue at <https://github.com/antekonjevic/ce-new-tab-home-page/issues>.
