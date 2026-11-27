// What the note editor's keys do to its text: Enter continues lists, Enter on an empty
// item ends the list, Tab and Shift+Tab indent. Pure functions, so they can be unit tested.

const INDENT = '  ';
const LIST_LINE = /^\s*([-*+]|\d+[.)])\s/;
const LIST_PREFIX = /^(\s*)([-*+]|\d+[.)])\s+(\[[ xX]\]\s+)?/;

/**
 * The edit a key press makes to the editor's text, or null to leave the key to the browser.
 * `value`, `start` and `end` are the textarea's text and selection; `key` is the keydown event
 * (or anything with the same key and modifier fields).
 *
 * An edit is { from, to, text, select }: replace value[from..to) with `text`, then select
 * the range `select` ([start, end]).
 */
export function keyEdit(value, start, end, { key, shiftKey, metaKey, ctrlKey, altKey }) {
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const nl = value.indexOf('\n', start);
  const lineEnd = nl === -1 ? value.length : nl;

  if (key === 'Tab') {
    if (shiftKey) {
      const n = value.slice(lineStart).match(/^ {1,2}/)?.[0].length ?? 0;
      if (!n) return null;
      const select = [Math.max(lineStart, start - n), Math.max(lineStart, end - n)];
      return { from: lineStart, to: lineStart + n, text: '', select };
    }
    if (LIST_LINE.test(value.slice(lineStart, lineEnd))) {
      // Indent the whole list item, wherever the cursor is in it.
      return { from: lineStart, to: lineStart, text: INDENT, select: [start + 2, end + 2] };
    }
    return { from: start, to: end, text: INDENT, select: [start + 2, start + 2] };
  }

  if (key === 'Enter' && !shiftKey && !metaKey && !ctrlKey && !altKey && start === end) {
    const before = value.slice(lineStart, start);
    const m = before.match(LIST_PREFIX);
    if (!m) return null;
    if (before.length === m[0].length && !value.slice(start, lineEnd).trim()) {
      // Enter on an empty item ends the list.
      return { from: lineStart, to: lineEnd, text: '', select: [lineStart, lineStart] };
    }
    let marker = m[2];
    if (/^\d/.test(marker)) marker = `${parseInt(marker, 10) + 1}${marker.slice(-1)}`;
    const text = `\n${m[1]}${marker} ${m[3] ? '[ ] ' : ''}`;
    const cursor = start + text.length;
    return { from: start, to: start, text, select: [cursor, cursor] };
  }

  return null;
}
