// Owns the lifetime of the framing rules (js/frame-rules.js).
//
// A Nook page asks for its tab's rules when it opens and drops them when it is hidden.
// As a safety net, this worker also removes them when the tab closes, navigates to a
// URL that isn't Nook, or no longer contains a Nook page. All rule changes run one at a
// time, in order, so a "remove" can never overtake a later "add" or the other way round.

import { ruleIdsForTab, unlockUpdate } from './js/frame-rules.js';

const PAGE = chrome.runtime.getURL('newtab.html');
const isNookUrl = (url) => url.startsWith(PAGE) || url.startsWith('chrome://newtab');

let queue = Promise.resolve();
function serial(task) {
  const run = queue.then(task);
  queue = run.catch((err) => console.warn('Nook framing rules:', err));
  return run;
}

const sessionRules = () => chrome.declarativeNetRequest.getSessionRules();

async function unlock(tabId) {
  await chrome.declarativeNetRequest.updateSessionRules(unlockUpdate(await sessionRules(), tabId));
}

async function lock(tabId) {
  const ids = ruleIdsForTab(await sessionRules(), tabId);
  if (ids.length) await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: ids });
}

async function hasRules(tabId) {
  return ruleIdsForTab(await sessionRules(), tabId).length > 0;
}

async function nookIsOpenIn(tabId) {
  const contexts = await chrome.runtime.getContexts({ contextTypes: ['TAB'], tabIds: [tabId] });
  return contexts.length > 0;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== 'nook:frames' || sender.id !== chrome.runtime.id) return false;
  const tabId = sender.tab?.id ?? msg.tabId;
  if (typeof tabId !== 'number' || tabId < 0) {
    sendResponse({ ok: false, error: 'No tab' });
    return false;
  }
  serial(() => (msg.on ? unlock(tabId) : lock(tabId))).then(
    () => sendResponse({ ok: true }),
    (err) => sendResponse({ ok: false, error: String(err) }),
  );
  return true; // respond asynchronously
});

chrome.tabs.onRemoved.addListener((tabId) => serial(() => lock(tabId)));

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (!changeInfo.status && !changeInfo.url) return;
  serial(async () => {
    if (!(await hasRules(tabId))) return;
    if (changeInfo.url && !isNookUrl(changeInfo.url)) return lock(tabId);
    if (!(await nookIsOpenIn(tabId))) return lock(tabId);
  });
});

chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: PAGE }));
