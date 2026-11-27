// Export everything to one JSON file, and import such a file again.

import { parseBackup, mergeNotes } from './lib.js';
import { DEFAULTS, state, save, flush } from './store.js';
import { ask, toast } from './ui.js';
import { syncPanes } from './panes.js';
import { refreshNotePanes, renderNoteList } from './notes.js';
import { applySettings } from './settings.js';

const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function exportData() {
  flush();
  const data = {
    app: 'nook',
    version: 1,
    exportedAt: new Date().toISOString(),
    notes: state.notes,
    panes: state.panes,
    settings: state.settings,
  };
  const d = new Date();
  const stamp = [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((x) => String(x).padStart(2, '0'))
    .join('-');
  const a = document.createElement('a');
  const json = JSON.stringify(data, null, 2);
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = `nook-backup-${stamp}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`Exported ${count(state.notes.length, 'note')} and ${count(state.panes.length, 'pane')}`);
}

export async function importFile(file) {
  let backup;
  try {
    backup = parseBackup(JSON.parse(await file.text()));
  } catch {
    backup = null;
  }
  if (!backup) return toast('That file isn’t a Nook backup', true);

  const choice = await ask(
    `Import ${count(backup.notes.length, 'note')} and ${count(backup.panes.length, 'pane')}?`,
    'Merge keeps everything you have, adds new notes and updates notes where the file has a newer '
      + 'version. Replace swaps all your notes, panes and settings for the file’s contents.',
    [
      { label: 'Cancel', value: '' },
      { label: 'Replace all', value: 'replace', kind: 'danger' },
      { label: 'Merge', value: 'merge', kind: 'primary' },
    ],
  );
  if (!choice) return;

  if (choice === 'replace') {
    state.notes = backup.notes;
    state.panes = backup.panes;
    if (backup.settings) state.settings = { ...DEFAULTS.settings, ...backup.settings };
    toast(`Replaced with ${count(backup.notes.length, 'note')}`);
  } else {
    const { notes, added, updated } = mergeNotes(state.notes, backup.notes);
    state.notes = notes;
    toast(`Merged: ${added} added, ${updated} updated`);
  }

  const ids = new Set(state.notes.map((n) => n.id));
  state.panes = state.panes.filter((p) => p.type !== 'note' || ids.has(p.noteId));
  await Promise.all([save('notes'), save('panes'), save('settings')]);
  applySettings();
  syncPanes();
  refreshNotePanes();
  renderNoteList();
}
