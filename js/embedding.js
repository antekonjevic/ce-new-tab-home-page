// Letting sites that refuse to be embedded load in panes anyway.
//
// Many sites send X-Frame-Options or a CSP frame-ancestors directive to refuse being
// framed. background.js installs rules (js/frame-rules.js) that remove those headers for
// iframes in this tab only. Chrome applies them only to sites the user has granted access
// to, which is off until they turn it on in Settings. See SECURITY.md.

import { state, save } from './store.js';
import { $, toast } from './ui.js';

const ALL_SITES = { origins: ['<all_urls>'] };
let allowed = false; // mirrors chrome.permissions; never stored ourselves
let tabId = null;

/** Ask background.js to add (`on`) or remove this tab's framing rules. */
export async function setFrameRules(on) {
  try {
    const res = await chrome.runtime.sendMessage({ type: 'nook:frames', on, tabId });
    if (!res?.ok) throw new Error(res?.error || 'no response');
  } catch (err) {
    console.warn('Framing rules not updated:', err);
    // Say so on screen, otherwise this only shows up as sites mysteriously refusing to load.
    if (on) toast(`Nook couldn’t set up embedding: ${err.message}`, true);
  }
}

/** Set up this tab's framing rules. They must be in place before any pane starts loading. */
export async function startEmbedding() {
  tabId = (await chrome.tabs.getCurrent())?.id ?? null;
  await Promise.all([setFrameRules(true), refreshEmbedding()]);
}

export async function refreshEmbedding() {
  allowed = await chrome.permissions.contains(ALL_SITES);
  $('#embed-toggle').checked = allowed;
  updateNotice();
}

function requestEmbedding(on) {
  // permissions.request must run straight from the click, before any await.
  const change = on ? chrome.permissions.request(ALL_SITES) : chrome.permissions.remove(ALL_SITES);
  return change
    .then((ok) => {
      if (on && !ok) toast('Not allowed. Sites that block embedding stay blocked.');
    })
    .catch((err) => toast(`Chrome refused: ${err.message}`, true))
    .finally(refreshEmbedding);
}

/** Offer to allow embedding while it's off and at least one website pane is open. */
export function updateNotice() {
  const hasSites = state.panes.some((p) => p.type === 'url');
  $('#embed-notice').hidden = allowed || !hasSites || state.settings.embedNoticeDismissed;
}

/** Wire up the Settings switch and the notice. `onAccessChanged` runs when site access changes. */
export function bindEmbedding(onAccessChanged) {
  $('#embed-toggle').addEventListener('change', (e) => {
    const want = e.target.checked;
    e.target.checked = allowed; // show the real state until Chrome answers
    requestEmbedding(want);
  });
  $('#embed-allow').addEventListener('click', () => requestEmbedding(true));
  $('#embed-dismiss').addEventListener('click', () => {
    state.settings.embedNoticeDismissed = true;
    save('settings');
    updateNotice();
  });
  // Access can also change from chrome://extensions, so listen rather than assume.
  const changed = () => {
    refreshEmbedding();
    onAccessChanged();
  };
  chrome.permissions.onAdded.addListener(changed);
  chrome.permissions.onRemoved.addListener(changed);
}
