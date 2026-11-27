// Nook's new tab page: loads the saved state, builds the page and wires up the controls
// outside the panes. The rest lives in:
//   store.js      state, saving, and changes from other Nook tabs
//   panes.js      the row of panes, and website panes
//   notes.js      notes, note panes and the sidebar list
//   embedding.js  letting sites that refuse embedding load in panes
//   settings.js   theme, sidebar and the Settings dialog
//   backup.js     export and import

import { normalizeUrl } from './lib.js';
import { load, flush, watchOtherTabs } from './store.js';
import { $, icon, toast } from './ui.js';
import { bindEmbedding, setFrameRules, startEmbedding } from './embedding.js';
import { adoptSettings, applySettings, bindSettings } from './settings.js';
import {
  BAD_URL, adoptPanes, fillWidthOptions, openUrl, reloadUrlPanes, syncPanes,
} from './panes.js';
import { adoptNotes, createNote, openNote, renderNoteList } from './notes.js';
import { exportData, importFile } from './backup.js';

function bindEvents() {
  $('#open-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#url-input');
    const url = normalizeUrl(input.value);
    if (!url) return toast(BAD_URL, true);
    const w = $('#new-width').value;
    openUrl(url, w === 'fill' ? 'fill' : Number(w));
    input.value = '';
  });

  $('#new-note').addEventListener('click', () => createNote());
  $('#note-search').addEventListener('input', renderNoteList);
  $('#note-list').addEventListener('click', (e) => {
    const item = e.target.closest('.note-item');
    if (item) openNote(item.dataset.id);
  });

  $('#export-btn').addEventListener('click', exportData);
  $('#import-btn').addEventListener('click', () => $('#import-file').click());
  $('#import-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) importFile(file);
  });

  bindSettings();
  bindEmbedding(reloadUrlPanes);

  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    $('#url-input').focus();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
  // Drop this tab's framing rules as soon as the page goes away, and restore them if
  // it comes back from the back/forward cache.
  window.addEventListener('pagehide', () => {
    flush();
    setFrameRules(false);
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) setFrameRules(true);
  });
}

async function init() {
  for (const el of document.querySelectorAll('[data-icon]')) {
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
  }
  fillWidthOptions($('#new-width'), 'fill');

  // The framing rules must be in place before any iframe starts loading.
  await Promise.all([load(), startEmbedding()]);

  applySettings();
  bindEvents();
  syncPanes();
  renderNoteList();
  watchOtherTabs({
    notes: adoptNotes,
    panes: (panes) => {
      adoptPanes(panes);
      renderNoteList();
    },
    settings: adoptSettings,
  });
  setInterval(renderNoteList, 60_000); // keep "5m ago" labels fresh
}

init();
