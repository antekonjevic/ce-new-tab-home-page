import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  frameRules, freeRuleIds, ruleIdsForTab, unlockUpdate, RULES_PER_TAB,
} from '../js/frame-rules.js';

const INT32_MAX = 2 ** 31 - 1;
// Real tab id seen in Chrome 158. Tab ids can use the whole 32-bit range, so rule ids
// must never be computed from them (tabId * 2 + 1 overflowed and Chrome rejected the rules).
const BIG_TAB = 1818444558;

const isValidRuleId = (id) => Number.isInteger(id) && id >= 1 && id <= INT32_MAX;

test('rule ids stay valid 32-bit integers even for huge tab ids', () => {
  for (const tabId of [1, 42, BIG_TAB, INT32_MAX]) {
    const { addRules } = unlockUpdate([], tabId);
    assert.equal(addRules.length, RULES_PER_TAB);
    for (const rule of addRules) {
      assert.ok(isValidRuleId(rule.id), `bad id ${rule.id} for tab ${tabId}`);
    }
  }
});

test('freeRuleIds picks the lowest unused ids', () => {
  assert.deepEqual(freeRuleIds([]), [1, 2]);
  assert.deepEqual(freeRuleIds([1, 2, 4]), [3, 5]);
  assert.deepEqual(freeRuleIds([2], 3), [1, 3, 4]);
});

test('ruleIdsForTab finds a tab’s rules by their tabIds condition', () => {
  const rules = [...frameRules(BIG_TAB, [1, 2]), ...frameRules(7, [3, 4])];
  assert.deepEqual(ruleIdsForTab(rules, BIG_TAB), [1, 2]);
  assert.deepEqual(ruleIdsForTab(rules, 7), [3, 4]);
  assert.deepEqual(ruleIdsForTab(rules, 99), []);
  const untagged = [{ id: 9, condition: {} }];
  assert.deepEqual(ruleIdsForTab(untagged, 7), [], 'rules without tabIds are ignored');
});

test('unlocking a second tab never reuses the first tab’s ids', () => {
  const first = unlockUpdate([], BIG_TAB);
  const second = unlockUpdate(first.addRules, 5);
  assert.deepEqual(second.removeRuleIds, []);
  const firstIds = first.addRules.map((r) => r.id);
  for (const r of second.addRules) assert.ok(!firstIds.includes(r.id));
});

test('unlocking the same tab again replaces its rules', () => {
  const first = unlockUpdate([], BIG_TAB);
  const other = frameRules(5, [10, 11]);
  const again = unlockUpdate([...first.addRules, ...other], BIG_TAB);
  assert.deepEqual(again.removeRuleIds, first.addRules.map((r) => r.id));
  const newIds = again.addRules.map((r) => r.id);
  assert.ok(!newIds.includes(10) && !newIds.includes(11), 'other tab’s ids are left alone');
  assert.deepEqual(ruleIdsForTab(again.addRules, BIG_TAB), newIds);
});

test('every rule is limited to iframes in one tab', () => {
  for (const rule of frameRules(BIG_TAB, [1, 2])) {
    assert.deepEqual(rule.condition.tabIds, [BIG_TAB]);
    assert.deepEqual(rule.condition.resourceTypes, ['sub_frame']);
    assert.equal(rule.action.type, 'modifyHeaders');
    assert.equal(rule.action.requestHeaders, undefined, 'never touches what is sent to sites');
  }
});

test('only the framing headers are removed', () => {
  const removed = frameRules(1, [1, 2])
    .flatMap((r) => r.action.responseHeaders.map((h) => [h.header, h.operation]));
  assert.deepEqual(removed, [['x-frame-options', 'remove'], ['content-security-policy', 'remove']]);
});

test('the CSP header is only removed when it restricts framing', () => {
  const csp = frameRules(1, [1, 2])
    .find((r) => r.action.responseHeaders[0].header === 'content-security-policy');
  assert.deepEqual(csp.condition.responseHeaders, [
    { header: 'content-security-policy', values: ['*frame-ancestors*'] },
  ]);
});
