import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeUrl, parseBackup, mergeNotes, relTime, canonicalJson, createEchoFilter,
  MIN_WIDTH, NOTE_WIDTH,
} from '../js/lib.js';

test('normalizeUrl keeps http(s) URLs', () => {
  assert.equal(normalizeUrl('https://example.com/a?b=1'), 'https://example.com/a?b=1');
  assert.equal(normalizeUrl('  http://example.com  '), 'http://example.com');
});

test('normalizeUrl adds https to bare domains', () => {
  assert.equal(normalizeUrl('example.com'), 'https://example.com');
  assert.equal(normalizeUrl('news.example.org/item?id=1'), 'https://news.example.org/item?id=1');
  assert.equal(normalizeUrl('example.com:8080/x'), 'https://example.com:8080/x');
});

test('normalizeUrl uses http for localhost, *.localhost and IP addresses', () => {
  assert.equal(normalizeUrl('localhost:3000'), 'http://localhost:3000');
  assert.equal(normalizeUrl('localhost'), 'http://localhost');
  assert.equal(normalizeUrl('app.localhost:5173/x'), 'http://app.localhost:5173/x');
  assert.equal(normalizeUrl('192.168.1.10:8080/admin'), 'http://192.168.1.10:8080/admin');
  assert.equal(normalizeUrl('notlocalhost.com'), 'https://notlocalhost.com');
});

test('normalizeUrl refuses search text and other schemes', () => {
  const refused = [
    '', '   ', 'weather berlin', 'hello', 'javascript:alert(1)', 'file:///etc/passwd',
    'chrome://settings', 'mailto:someone@example.com', 'data:text/html,hi', 'https://',
    'https:// example.com',
  ];
  for (const input of refused) {
    assert.equal(normalizeUrl(input), null, input);
  }
});

const ids = () => {
  let n = 0;
  return () => `new-${++n}`;
};

test('parseBackup rejects things that are not backups', () => {
  for (const data of [null, 42, 'x', [], {}, { notes: 'nope' }]) {
    assert.equal(parseBackup(data), null);
  }
});

test('parseBackup cleans notes', () => {
  const out = parseBackup({
    notes: [
      { id: 'a', body: 'one', createdAt: 1, updatedAt: 2 },
      { body: 'no id' },
      { id: 'a', body: 'duplicate id' },
      { id: 'b', body: 42 },
      null,
    ],
  }, { uid: ids(), now: 100 });
  assert.deepEqual(out.notes, [
    { id: 'a', body: 'one', createdAt: 1, updatedAt: 2 },
    { id: 'new-1', body: 'no id', createdAt: 100, updatedAt: 100 },
    { id: 'new-2', body: 'duplicate id', createdAt: 100, updatedAt: 100 },
  ]);
  assert.deepEqual(out.panes, []);
  assert.equal(out.settings, null);
});

test('parseBackup keeps only safe panes and clamps widths', () => {
  const out = parseBackup({
    notes: [],
    panes: [
      { type: 'url', url: 'https://ok.com', width: 'fill' },
      { type: 'url', url: 'javascript:alert(1)', width: 500 },
      { type: 'url', url: 'https://narrow.com', width: 10 },
      { type: 'note', noteId: 'a', width: 'wide', mode: 'edit' },
      { type: 'note', noteId: 'b', width: 600, mode: 'weird' },
      { type: 'other' },
    ],
  }, { uid: ids() });
  assert.deepEqual(out.panes, [
    { id: 'new-1', type: 'url', url: 'https://ok.com', width: 'fill' },
    { id: 'new-2', type: 'url', url: 'https://narrow.com', width: MIN_WIDTH },
    { id: 'new-3', type: 'note', noteId: 'a', mode: 'edit', width: NOTE_WIDTH },
    { id: 'new-4', type: 'note', noteId: 'b', mode: 'preview', width: 600 },
  ]);
});

test('parseBackup sanitises settings', () => {
  const odd = { theme: 'neon', sidebar: false, extra: 1 };
  assert.deepEqual(parseBackup({ notes: [], settings: odd }).settings,
    { theme: 'system', sidebar: false });
  assert.deepEqual(parseBackup({ notes: [], settings: { theme: 'dark' } }).settings,
    { theme: 'dark', sidebar: true });
});

test('mergeNotes adds new notes and keeps the newest copy', () => {
  const current = [
    { id: 'a', body: 'local a', updatedAt: 10 },
    { id: 'b', body: 'local b', updatedAt: 50 },
  ];
  const incoming = [
    { id: 'a', body: 'file a', updatedAt: 20 },
    { id: 'b', body: 'file b', updatedAt: 40 },
    { id: 'c', body: 'file c', updatedAt: 5 },
  ];
  const { notes, added, updated } = mergeNotes(current, incoming);
  assert.equal(added, 1);
  assert.equal(updated, 1);
  assert.deepEqual(notes.map((n) => n.body), ['file a', 'local b', 'file c']);
  assert.equal(current[0].body, 'local a', 'input array is not mutated');
});

test('relTime counts minutes, hours and days, then shows a date', () => {
  const now = Date.UTC(2026, 10, 26, 12);
  const ago = (ms) => relTime(now - ms, now);
  assert.equal(ago(20_000), 'just now');
  assert.equal(ago(5 * 60_000), '5m ago');
  assert.equal(ago(3 * 3_600_000), '3h ago');
  assert.equal(ago(2 * 86_400_000), '2d ago');
  const old = ago(10 * 86_400_000);
  assert.ok(!old.includes('ago'), old);
  assert.ok(!old.includes('2026'), 'no year for recent dates');
  assert.ok(ago(400 * 86_400_000).includes('2025'), 'year for dates over 300 days old');
});

test('canonicalJson ignores key order but keeps array order', () => {
  assert.equal(canonicalJson({ b: 1, a: { d: 2, c: [3, { f: 4, e: 5 }] } }),
    '{"a":{"c":[3,{"e":5,"f":4}],"d":2},"b":1}');
  assert.equal(canonicalJson({ a: 1, b: 2 }), canonicalJson({ b: 2, a: 1 }));
  assert.notEqual(canonicalJson([1, 2]), canonicalJson([2, 1]));
});

test('echo filter: our own writes are not adopted, other tabs\' are', () => {
  const f = createEchoFilter();
  f.wrote('notes', 'A');
  assert.equal(f.isForeign('notes', 'A'), false, 'our write coming back');
  assert.equal(f.isForeign('notes', 'B'), true, 'another tab');
  assert.equal(f.isForeign('panes', 'A'), true, 'keys are separate');
});

test('echo filter: our write still on its way wins over an older one from another tab', () => {
  const f = createEchoFilter();
  f.wrote('panes', 'mine');
  assert.equal(f.isForeign('panes', 'theirs'), false, 'ours lands after theirs, so theirs is gone');
  assert.equal(f.isForeign('panes', 'mine'), false);
  assert.equal(f.isForeign('panes', 'later'), true);
});

test('echo filter: quick successive writes, and failed writes', () => {
  const f = createEchoFilter();
  f.wrote('k', '1');
  f.wrote('k', '2');
  assert.equal(f.isForeign('k', '1'), false);
  assert.equal(f.isForeign('k', '2'), false);
  // A write that never got reported (it stored nothing new) is skipped by a later one.
  f.wrote('k', '3');
  f.wrote('k', '4');
  assert.equal(f.isForeign('k', '4'), false);
  assert.equal(f.isForeign('k', 'x'), true);
  // A failed write is forgotten, so it doesn't hold back other tabs' changes.
  f.wrote('k', '5');
  f.forget('k', '5');
  assert.equal(f.isForeign('k', 'y'), true);
});
