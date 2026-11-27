// declarativeNetRequest session rules that let sites load inside Nook's panes.
// See SECURITY.md for what these rules change and why they are scoped this way.
//
// Rule ids must be 32-bit integers, but Chrome tab ids can be anything up to that size,
// so ids are not derived from the tab id. Each rule records its tab in condition.tabIds,
// which is how a tab's rules are found again, and new rules take the lowest free ids.

export const RULES_PER_TAB = 2;
const MAX_RULE_ID = 2 ** 31 - 1;

/** Ids of the existing rules that belong to `tabId`. */
export function ruleIdsForTab(rules, tabId) {
  return rules.filter((r) => r.condition?.tabIds?.includes(tabId)).map((r) => r.id);
}

/** The `count` lowest positive rule ids that aren't in `usedIds`. */
export function freeRuleIds(usedIds, count = RULES_PER_TAB) {
  const used = new Set(usedIds);
  const ids = [];
  for (let id = 1; ids.length < count; id++) {
    if (id > MAX_RULE_ID) throw new Error('No free rule ids');
    if (!used.has(id)) ids.push(id);
  }
  return ids;
}

/**
 * Rules for one Nook tab. They only touch sub-frame (iframe) responses inside that tab, at
 * any depth (so also frames that a site in a pane embeds itself), and Chrome only applies
 * them to sites the user has granted Nook access to.
 */
export function frameRules(tabId, [xfoId, cspId]) {
  const scope = { tabIds: [tabId], resourceTypes: ['sub_frame'] };
  return [
    {
      // X-Frame-Options does nothing except block framing, so removing it costs nothing else.
      id: xfoId,
      priority: 1,
      action: {
        type: 'modifyHeaders',
        responseHeaders: [{ header: 'x-frame-options', operation: 'remove' }],
      },
      condition: scope,
    },
    {
      // A Content-Security-Policy can also protect against script injection, so it is only
      // removed when it actually restricts framing (frame-ancestors). Chrome can't edit one
      // directive inside the header, only drop the whole header.
      id: cspId,
      priority: 1,
      action: {
        type: 'modifyHeaders',
        responseHeaders: [{ header: 'content-security-policy', operation: 'remove' }],
      },
      condition: {
        ...scope,
        responseHeaders: [{ header: 'content-security-policy', values: ['*frame-ancestors*'] }],
      },
    },
  ];
}

/**
 * The rule update that gives `tabId` a fresh set of framing rules, replacing any it had.
 * `existing` is the current list of session rules.
 */
export function unlockUpdate(existing, tabId) {
  const old = ruleIdsForTab(existing, tabId);
  const others = existing.map((r) => r.id).filter((id) => !old.includes(id));
  return { removeRuleIds: old, addRules: frameRules(tabId, freeRuleIds(others)) };
}
