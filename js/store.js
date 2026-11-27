// The page's state and its storage in chrome.storage.local.
//
// Every open Nook tab keeps the state in memory and saves its own changes (typing is
// debounced). When another Nook tab saves, watchOtherTabs() hands the new value over so
// this tab can adopt it, which keeps notes, panes and settings the same in all tabs.

import { canonicalJson, createEchoFilter } from './lib.js';
import { toast } from './ui.js';

export const DEFAULTS = {
  notes: [],
  panes: [],
  settings: { theme: 'system', sidebar: true, embedNoticeDismissed: false },
};

export const state = structuredClone(DEFAULTS);

const timers = {};
const stored = {}; // key -> canonicalJson of what storage holds, as far as this tab knows
const echoes = createEchoFilter();
let adopters = null;
const early = []; // changes reported before the page was ready to adopt them

export const getNote = (id) => state.notes.find((n) => n.id === id);

export async function load() {
  const data = await chrome.storage.local.get(DEFAULTS);
  state.notes = Array.isArray(data.notes) ? data.notes : [];
  state.panes = Array.isArray(data.panes) ? data.panes : [];
  state.settings = { ...DEFAULTS.settings, ...data.settings };
  for (const key of Object.keys(DEFAULTS)) stored[key] = canonicalJson(state[key]);
}

function write(key) {
  clearTimeout(timers[key]);
  delete timers[key];
  const json = canonicalJson(state[key]);
  if (json === stored[key]) return Promise.resolve();
  stored[key] = json;
  echoes.wrote(key, json);
  return chrome.storage.local.set({ [key]: state[key] }).catch((err) => {
    echoes.forget(key, json);
    delete stored[key]; // unknown now, so the next save writes for sure
    console.warn(`Saving ${key} failed:`, err);
    toast(`Nook couldn’t save your changes: ${err.message}`, true);
  });
}

/** Save state[key] now, or after `delay` ms (a later save of the same key replaces it). */
export function save(key, delay = 0) {
  clearTimeout(timers[key]);
  if (!delay) return write(key);
  timers[key] = setTimeout(() => write(key), delay);
}

/** Write any debounced saves straight away. */
export function flush() {
  for (const key of Object.keys(timers)) write(key);
}

function adopt(changes) {
  for (const [key, handler] of Object.entries(adopters)) {
    if (!changes[key]) continue;
    const value = changes[key].newValue ?? structuredClone(DEFAULTS[key]);
    const json = canonicalJson(value);
    if (!echoes.isForeign(key, json) || json === stored[key]) continue;
    stored[key] = json;
    handler(value);
  }
}

// Listen from the start, so nothing another tab saves while this one loads is missed.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (adopters) adopt(changes);
  else early.push(changes);
});

/**
 * Start adopting what other Nook tabs save: `handlers[key](value)` must make `value` this
 * tab's state for `key` and update the page. Changes reported while loading run now.
 */
export function watchOtherTabs(handlers) {
  adopters = handlers;
  for (const changes of early.splice(0)) adopt(changes);
}
