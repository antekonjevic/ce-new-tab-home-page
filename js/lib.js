// Pure helpers with no dependency on Chrome APIs or the DOM, so they can be unit tested in Node.

export const MIN_WIDTH = 280;
export const NOTE_WIDTH = 520;
export const THEMES = ['system', 'light', 'dark'];

/**
 * Turn what the user typed into an http(s) URL, or null if it isn't a web address.
 * Nothing typed is ever sent to a search engine.
 */
export function normalizeUrl(input) {
  const s = String(input ?? '').trim();
  if (!s || /\s/.test(s)) return null;
  if (/^https?:\/\/[^/?#\s]+/i.test(s)) return s;
  // Any other scheme (javascript:, file:, chrome:, mailto: …) is refused.
  // "localhost:3000" or "example.com:8080" look like a scheme but are host:port.
  if (/^[a-z][\w+.-]*:/i.test(s) && !/^[\w.-]+:\d+([/?#]|$)/.test(s)) return null;
  // Local addresses (localhost, *.localhost, IPv4) usually have no certificate, so use http.
  const local = /^(([\w-]+\.)*localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?([/?#]|$)/i;
  if (local.test(s)) return `http://${s}`;
  if (/^[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(s)) return `https://${s}`;
  return null;
}

/**
 * Validate and clean an imported backup. Returns { notes, panes, settings } or null
 * if the data isn't a backup. Anything malformed is dropped rather than trusted.
 */
export function parseBackup(data, { uid = () => crypto.randomUUID(), now = Date.now() } = {}) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.notes)) return null;

  const seen = new Set();
  const notes = [];
  for (const n of data.notes) {
    if (!n || typeof n.body !== 'string') continue;
    let id = typeof n.id === 'string' && n.id ? n.id : uid();
    if (seen.has(id)) id = uid();
    seen.add(id);
    notes.push({
      id,
      body: n.body,
      createdAt: Number(n.createdAt) || now,
      updatedAt: Number(n.updatedAt) || now,
    });
  }

  const isUrlPane = (p) =>
    p.type === 'url' && typeof p.url === 'string' && /^https?:\/\//i.test(p.url);
  const isNotePane = (p) => p.type === 'note' && typeof p.noteId === 'string';
  const width = (w) =>
    w === 'fill' ? 'fill' : Math.max(MIN_WIDTH, Math.round(Number(w)) || NOTE_WIDTH);
  const panes = (Array.isArray(data.panes) ? data.panes : [])
    .filter((p) => p && (isUrlPane(p) || isNotePane(p)))
    .map((p) => ({
      id: uid(),
      type: p.type,
      ...(p.type === 'url'
        ? { url: p.url }
        : { noteId: p.noteId, mode: p.mode === 'edit' ? 'edit' : 'preview' }),
      width: width(p.width),
    }));

  const s = data.settings;
  const settings = s && typeof s === 'object'
    ? { theme: THEMES.includes(s.theme) ? s.theme : 'system', sidebar: s.sidebar !== false }
    : null;

  return { notes, panes, settings };
}

/**
 * Merge imported notes into the current ones: new ids are added, and for ids that exist
 * in both, whichever copy was edited last wins. Returns a new array plus counts.
 */
export function mergeNotes(current, incoming) {
  const byId = new Map(current.map((n) => [n.id, n]));
  let added = 0;
  let updated = 0;
  for (const n of incoming) {
    const existing = byId.get(n.id);
    if (!existing) {
      byId.set(n.id, n);
      added++;
    } else if (n.updatedAt > existing.updatedAt) {
      byId.set(n.id, n);
      updated++;
    }
  }
  return { notes: [...byId.values()], added, updated };
}

/** How long ago `ts` was: "just now", "5m ago", "3h ago", "2d ago", then a short date. */
export function relTime(ts, now = Date.now()) {
  const min = Math.round((now - ts) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  const year = d > 300 ? 'numeric' : undefined;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year });
}

/**
 * JSON with every object's keys sorted, so equal data always gives the same string.
 * chrome.storage hands objects back with their keys sorted, so plain JSON.stringify
 * can't tell whether a stored value is the one this tab wrote.
 */
export function canonicalJson(value) {
  return JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]]))
      : v);
}

/**
 * Tells this tab's own storage writes apart from writes made by other Nook tabs.
 * chrome.storage.onChanged reports every write, including our own, in the order the
 * writes happened. Values are compared as canonicalJson strings.
 */
export function createEchoFilter() {
  const pending = new Map(); // key -> values we wrote that haven't been reported back yet
  const queue = (key) => {
    if (!pending.has(key)) pending.set(key, []);
    return pending.get(key);
  };
  return {
    /** Record a write we just started. */
    wrote(key, json) {
      queue(key).push(json);
    },
    /** Drop a write that failed, so it is never waited for. */
    forget(key, json) {
      const q = queue(key);
      const i = q.indexOf(json);
      if (i !== -1) q.splice(i, 1);
    },
    /**
     * True if a reported change came from another tab and should be adopted. Our own
     * writes are not, and neither is another tab's write that one of ours (still on its
     * way) has already replaced.
     */
    isForeign(key, json) {
      const q = queue(key);
      const i = q.indexOf(json);
      if (i !== -1) {
        q.splice(0, i + 1);
        return false;
      }
      return q.length === 0;
    },
  };
}
