import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keyEdit } from '../js/editing.js';

/**
 * Press `key` in a textarea holding `text`, where `|` marks the cursor (or `«` and `»` a
 * selection). Returns the resulting text with the cursor marked the same way, or null if
 * the key is left to the browser.
 */
function press(text, key, mods = {}) {
  let start = text.indexOf('|');
  let end = start;
  if (start === -1) {
    start = text.indexOf('«');
    end = text.indexOf('»') - 1;
  }
  const value = text.replace(/[|«»]/g, '');
  const edit = keyEdit(value, start, end, { key, ...mods });
  if (!edit) return null;
  const result = value.slice(0, edit.from) + edit.text + value.slice(edit.to);
  const [s, e] = edit.select;
  return s === e
    ? `${result.slice(0, s)}|${result.slice(s)}`
    : `${result.slice(0, s)}«${result.slice(s, e)}»${result.slice(e)}`;
}

test('Enter continues bullet, task and numbered lists', () => {
  assert.equal(press('- milk|', 'Enter'), '- milk\n- |');
  assert.equal(press('* a|', 'Enter'), '* a\n* |');
  assert.equal(press('  - nested|', 'Enter'), '  - nested\n  - |');
  assert.equal(press('- [x] done|', 'Enter'), '- [x] done\n- [ ] |');
  assert.equal(press('1. one|', 'Enter'), '1. one\n2. |');
  assert.equal(press('9) nine|', 'Enter'), '9) nine\n10) |');
});

test('Enter in the middle of an item splits it into two items', () => {
  assert.equal(press('- ab|cd', 'Enter'), '- ab\n- |cd');
});

test('Enter on an empty item ends the list', () => {
  assert.equal(press('- a\n- |', 'Enter'), '- a\n|');
  assert.equal(press('- a\n- [ ] |', 'Enter'), '- a\n|');
  assert.equal(press('1. a\n2. |\nnext', 'Enter'), '1. a\n|\nnext');
});

test('Enter is left alone outside lists, with modifiers, or with a selection', () => {
  assert.equal(press('plain|', 'Enter'), null);
  assert.equal(press('-not a list|', 'Enter'), null);
  for (const mod of ['shiftKey', 'metaKey', 'ctrlKey', 'altKey']) {
    assert.equal(press('- a|', 'Enter', { [mod]: true }), null, mod);
  }
  assert.equal(press('- «ab»', 'Enter'), null);
});

test('Tab indents a whole list item, wherever the cursor is', () => {
  assert.equal(press('- a\n- b|', 'Tab'), '- a\n  - b|');
  assert.equal(press('1. o|ne', 'Tab'), '  1. o|ne');
  assert.equal(press('- «ab»c', 'Tab'), '  - «ab»c');
});

test('Tab elsewhere inserts two spaces in place of the selection', () => {
  assert.equal(press('plain|', 'Tab'), 'plain  |');
  assert.equal(press('a«bc»d', 'Tab'), 'a  |d');
});

test('Shift+Tab removes up to two leading spaces', () => {
  assert.equal(press('  - b|', 'Tab', { shiftKey: true }), '- b|');
  assert.equal(press('    - deep|', 'Tab', { shiftKey: true }), '  - deep|');
  assert.equal(press(' x|', 'Tab', { shiftKey: true }), 'x|');
  assert.equal(press('  |x', 'Tab', { shiftKey: true }), '|x', 'cursor stays on its line');
  assert.equal(press('a\n  «b»', 'Tab', { shiftKey: true }), 'a\n«b»');
  assert.equal(press('- b|', 'Tab', { shiftKey: true }), null, 'nothing to outdent');
});

test('other keys are ignored', () => {
  assert.equal(press('- a|', 'a'), null);
  assert.equal(press('- a|', 'Backspace'), null);
});
