# Contributing

Thanks for helping. Nook is small on purpose, and a few ground rules keep it that way.

## Principles

- **Private.** Nook makes no network requests of its own, collects nothing and keeps everything on the user's device. Changes that send data anywhere won't be accepted.
- **No dependencies, no build step.** The files in this repository are the extension: plain JavaScript modules, HTML and CSS.
- **No remote code.** Everything Nook runs ships inside the package, as the Chrome Web Store requires.
- **Least privilege.** A new permission needs a strong reason, and an update to [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md) and [docs/store-listing.md](docs/store-listing.md).

## Getting started

1. Load the repository folder as an unpacked extension (see [README.md](README.md#install)).
2. Edit the files, click the reload icon on Nook's card in `chrome://extensions`, then open a new tab.
3. Run `npm test` (Node 22 or newer).

The README has a map of the files.

## Code style

- Two-space indentation, single quotes, semicolons, and lines of at most 100 characters. [.editorconfig](.editorconfig) sets this up in most editors, and `npm test` checks the basics.
- Logic that doesn't need Chrome or the DOM belongs in a pure module (`js/lib.js`, `js/markdown.js`, `js/editing.js`, `js/frame-rules.js`) with unit tests next to the others in `tests/`.
- Comments explain why, not what.

## Before you open a pull request

- `npm test` passes.
- For anything you can only see in Chrome, go through the matching parts of [docs/testing.md](docs/testing.md).
- If behaviour changes, update the README and any other doc that describes it.

## Bugs and security problems

Report bugs as GitHub issues. Report security problems privately, as described in [SECURITY.md](SECURITY.md#reporting-a-vulnerability).

By contributing, you agree that your contributions are released under the [MIT License](LICENSE).
