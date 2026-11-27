// Notes: the list in the sidebar, note panes with their editor and preview, and creating,
// opening and deleting notes.

import { renderMarkdown, toggleTask, noteTitle, escapeHtml } from './markdown.js';
import { NOTE_WIDTH, relTime } from './lib.js';
import { keyEdit } from './editing.js';
import { state, save, getNote } from './store.js';
import { $, icon, iconButton, setIcon, ask, flash, reveal } from './ui.js';
import { addPane, openUrl, paneView, registerPaneType, syncPanes } from './panes.js';

export function renderNoteList() {
  const q = $('#note-search').value.trim().toLowerCase();
  const open = new Set(state.panes.filter((p) => p.type === 'note').map((p) => p.noteId));
  const notes = state.notes
    .filter((n) => !q || n.body.toLowerCase().includes(q))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const list = $('#note-list');
  if (!notes.length) {
    const empty = q ? 'No matching notes' : 'No notes yet. Press + to start one.';
    list.innerHTML = `<li class="list-empty">${empty}</li>`;
    return;
  }
  list.innerHTML = notes.map((n) => `
    <li><button type="button" class="note-item${open.has(n.id) ? ' open' : ''}"
        data-id="${escapeHtml(n.id)}">
      <span class="note-item-title">${escapeHtml(noteTitle(n.body))}</span>
      <span class="note-item-meta">${relTime(n.updatedAt)}</span>
    </button></li>`).join('');
}

export function createNote(body = '') {
  const now = Date.now();
  const note = { id: crypto.randomUUID(), body, createdAt: now, updatedAt: now };
  state.notes.push(note);
  save('notes');
  openNote(note.id, { mode: 'edit' });
  renderNoteList();
  return note;
}

function openNoteByTitle(title) {
  const want = title.toLowerCase();
  const found = state.notes.find((n) => noteTitle(n.body).toLowerCase() === want);
  if (found) openNote(found.id);
  else createNote(`# ${title}\n\n`);
}

/** Show a note: reveal its pane if it has one, otherwise open a new pane for it. */
export function openNote(id, { mode } = {}) {
  const note = getNote(id);
  if (!note) return;
  const existing = state.panes.find((p) => p.type === 'note' && p.noteId === id);
  if (existing) {
    const { el } = paneView(existing.id);
    if (mode) setNoteMode(existing, mode);
    reveal(el);
    flash(el);
    return;
  }
  const pane = {
    id: crypto.randomUUID(),
    type: 'note',
    noteId: id,
    width: NOTE_WIDTH,
    mode: mode || (note.body.trim() ? 'preview' : 'edit'),
  };
  const view = addPane(pane);
  if (pane.mode === 'edit') focusEditor(view);
  renderNoteList();
}

function focusEditor({ ta }) {
  ta.focus();
  ta.setSelectionRange(ta.value.length, ta.value.length);
}

function setNoteMode(pane, mode) {
  pane.mode = mode;
  save('panes');
  const view = paneView(pane.id);
  refreshNotePane(pane, view);
  if (mode === 'edit') focusEditor(view);
}

function removeNote(id) {
  state.notes = state.notes.filter((n) => n.id !== id);
  state.panes = state.panes.filter((p) => !(p.type === 'note' && p.noteId === id));
  save('notes');
  save('panes');
  syncPanes();
  renderNoteList();
}

async function deleteNote(id) {
  const note = getNote(id);
  if (!note) return;
  const choice = await ask(
    `Delete “${noteTitle(note.body)}”?`,
    'This can’t be undone, unless you have an export.',
    [
      { label: 'Cancel', value: '' },
      { label: 'Delete', value: 'delete', kind: 'danger' },
    ],
  );
  if (choice === 'delete') removeNote(id);
}

function touchNote(note, body) {
  note.body = body;
  note.updatedAt = Date.now();
  save('notes', 400);
  renderNoteList();
}

/** Closing a note you never wrote anything in just discards it. */
function closed(pane) {
  const note = getNote(pane.noteId);
  if (note && !note.body.trim()) {
    state.notes = state.notes.filter((n) => n !== note);
    save('notes');
  }
  renderNoteList();
}

function build(pane, view, { head, body, tools }) {
  view.el.classList.add('note-pane');

  const title = document.createElement('div');
  title.className = 'pane-title note-title';
  title.innerHTML = `${icon('note')}<span></span>`;

  const ta = document.createElement('textarea');
  ta.className = 'note-editor';
  ta.placeholder = '# Title\n\nWrite markdown…\n\n- [ ] a task\n'
    + '- a [link](https://example.com)\n- a link to [[Another note]]';
  ta.setAttribute('aria-label', 'Note text');

  const md = document.createElement('div');
  md.className = 'md';

  const toggleMode = () => setNoteMode(pane, pane.mode === 'edit' ? 'preview' : 'edit');
  const modeBtn = iconButton('eye', 'Preview', toggleMode);
  const deleteBtn = iconButton('trash', 'Delete note', () => deleteNote(pane.noteId), 'danger');
  tools.append(modeBtn, deleteBtn);
  head.append(title);
  body.append(ta, md);
  Object.assign(view, { ta, md, title: title.querySelector('span'), modeBtn });

  ta.addEventListener('input', () => {
    const note = getNote(pane.noteId);
    if (!note) return;
    view.title.textContent = noteTitle(ta.value);
    touchNote(note, ta.value);
  });
  ta.addEventListener('keydown', (e) => onEditorKeydown(e, pane));

  md.addEventListener('click', (e) => {
    const box = e.target.closest('input[type="checkbox"][data-line]');
    if (box) {
      const note = getNote(pane.noteId);
      if (!note) return;
      touchNote(note, toggleTask(note.body, Number(box.dataset.line)));
      refreshNotePane(pane, view);
      return;
    }
    const wiki = e.target.closest('a.wikilink');
    if (wiki) {
      e.preventDefault();
      openNoteByTitle(wiki.dataset.note);
      return;
    }
    // Web links open as panes. Anything else (mailto:) is left to the browser.
    const link = e.target.closest('a.extlink');
    if (link && /^https?:$/.test(link.protocol)) {
      e.preventDefault();
      if (e.metaKey || e.ctrlKey) window.open(link.href, '_blank', 'noopener');
      else openUrl(link.href);
    }
  });
  md.addEventListener('dblclick', (e) => {
    if (!e.target.closest('a, input')) setNoteMode(pane, 'edit');
  });

  refreshNotePane(pane, view);
}

function refreshNotePane(pane, view) {
  const note = getNote(pane.noteId);
  if (!view || !note) return;
  const { ta, md, title, modeBtn } = view;
  const editing = pane.mode === 'edit';
  if (document.activeElement !== ta && ta.value !== note.body) ta.value = note.body;
  title.textContent = noteTitle(note.body);
  ta.hidden = !editing;
  md.hidden = editing;
  if (!editing) {
    md.innerHTML = note.body.trim()
      ? renderMarkdown(note.body)
      : '<p class="placeholder">Empty note. Double-click to start writing.</p>';
  }
  const label = editing ? 'Preview (Esc)' : 'Edit (or double-click the note)';
  setIcon(modeBtn, editing ? 'eye' : 'edit', label);
}

export function refreshNotePanes() {
  for (const pane of state.panes) {
    if (pane.type === 'note') refreshNotePane(pane, paneView(pane.id));
  }
}

function onEditorKeydown(e, pane) {
  if (e.key === 'Escape') {
    e.preventDefault();
    setNoteMode(pane, 'preview');
    return;
  }
  if (e.isComposing) return;
  if (e.key === 'Tab') e.preventDefault(); // keep focus in the editor, even with nothing to do
  const ta = e.target;
  const edit = keyEdit(ta.value, ta.selectionStart, ta.selectionEnd, e);
  if (!edit) return;
  e.preventDefault();
  select(ta, edit.from, edit.to);
  // execCommand is deprecated, but it's the only way to change a textarea's text that
  // the browser's own undo (Cmd/Ctrl+Z) can take back.
  document.execCommand(edit.text ? 'insertText' : 'delete', false, edit.text);
  select(ta, ...edit.select);
}

/** Move the selection only if it isn't there already: moving it splits undo steps. */
function select(ta, start, end) {
  if (ta.selectionStart !== start || ta.selectionEnd !== end) ta.setSelectionRange(start, end);
}

/** Take on notes saved by another Nook tab. */
export function adoptNotes(notes) {
  state.notes = notes;
  // Keep whatever is being typed in this tab right now.
  for (const pane of state.panes) {
    const view = pane.type === 'note' && paneView(pane.id);
    const note = view && getNote(pane.noteId);
    if (note && document.activeElement === view.ta) note.body = view.ta.value;
  }
  const ids = new Set(state.notes.map((n) => n.id));
  const count = state.panes.length;
  state.panes = state.panes.filter((p) => p.type !== 'note' || ids.has(p.noteId));
  if (state.panes.length !== count) {
    save('panes');
    syncPanes();
  }
  refreshNotePanes();
  renderNoteList();
}

registerPaneType('note', { build, refresh: refreshNotePane, closed });
