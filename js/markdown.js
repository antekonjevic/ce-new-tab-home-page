// A small markdown renderer for notes. Supports headings, paragraphs, bold/italic/strike,
// inline code, fenced code blocks, quotes, rules, nested bullet/numbered lists,
// task checkboxes, [links](https://…), bare URLs and [[wiki links]] to other notes.
// All text is HTML-escaped before any markup is added.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ESCAPES[c]);

const SAFE_URL = /^(https?:|mailto:)/i;
const LIST_ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const TASK = /^\[( |x|X)\](?:\s+(.*))?$/;
// Finished HTML is set aside as \u0000<index>\u0000 while the rest of a line is formatted.
// renderMarkdown replaces any \u0000 in the note itself, so these markers are always ours.
const STASH = /\u0000(\d+)\u0000/g;

function format(s) {
  return s
    .replace(/\*\*(?=\S)(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(?=\S)(.+?)__/g, '<strong>$1</strong>')
    .replace(/\*(?=\S)(.+?)\*/g, '<em>$1</em>')
    .replace(/(^|[^\w])_(?=\S)(.+?)_(?!\w)/g, '$1<em>$2</em>')
    .replace(/~~(?=\S)(.+?)~~/g, '<del>$1</del>');
}

function inline(src) {
  const stash = [];
  const keep = (html) => `\u0000${stash.push(html) - 1}\u0000`;
  const link = (url, label) =>
    keep(`<a href="${escapeHtml(url)}" class="extlink" title="${escapeHtml(url)}">${label}</a>`);

  let s = src
    .replace(/`([^`]+)`/g, (_, code) => keep(`<code>${escapeHtml(code)}</code>`))
    .replace(/\[\[([^\]\n]+)\]\]/g, (_, t) => {
      const title = escapeHtml(t.trim());
      return keep(`<a href="#" class="wikilink" data-note="${title}">${title}</a>`);
    })
    .replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (m, label, url) =>
      SAFE_URL.test(url) ? link(url, format(escapeHtml(label))) : m)
    .replace(/https?:\/\/[^\s<>]*[^\s<>.,;:!?)\]'"*_]/g, (url) => link(url, escapeHtml(url)));

  s = format(escapeHtml(s));
  const restore = (str) => str.replace(STASH, (_, i) => restore(stash[i]));
  return restore(s);
}

export function renderMarkdown(src) {
  // U+0000 is replaced with U+FFFD, as CommonMark requires (and it keeps STASH markers ours).
  const lines = src.replace(/\r\n?/g, '\n').replace(/\u0000/g, '�').split('\n');
  const out = [];
  const lists = []; // open lists: { indent, tag }
  let para = [];

  const flushPara = () => {
    if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`);
    para = [];
  };
  const closeLists = () => {
    while (lists.length) out.push(`</li></${lists.pop().tag}>`);
  };
  const endBlock = () => { flushPara(); closeLists(); };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let m;

    if (/^\s*```/.test(line)) {
      endBlock();
      const code = [];
      while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]);
      out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
      continue;
    }
    if (!line.trim()) { endBlock(); continue; }

    if ((m = line.match(/^(#{1,6})\s+(.*)$/))) {
      endBlock();
      const n = m[1].length;
      out.push(`<h${n}>${inline(m[2])}</h${n}>`);
      continue;
    }
    if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) {
      endBlock();
      out.push('<hr>');
      continue;
    }

    if ((m = line.match(LIST_ITEM))) {
      flushPara();
      const indent = m[1].replace(/\t/g, '    ').length;
      const tag = /\d/.test(m[2]) ? 'ol' : 'ul';
      const top = lists[lists.length - 1];
      if (!top || indent > top.indent) {
        lists.push({ indent, tag });
        out.push(`<${tag}>`);
      } else {
        while (lists.length > 1 && indent < lists[lists.length - 1].indent) {
          out.push(`</li></${lists.pop().tag}>`);
        }
        const level = lists[lists.length - 1];
        if (level.tag !== tag) {
          // Switching between bullets and numbers at the same depth starts a new list.
          out.push(`</li></${level.tag}><${tag}>`);
          level.tag = tag;
        } else {
          out.push('</li>');
        }
      }
      const task = m[3].match(TASK);
      if (task) {
        const done = task[1] !== ' ';
        const box = `<input type="checkbox" data-line="${i}"${done ? ' checked' : ''}>`;
        const text = inline(task[2] || '');
        out.push(`<li class="task${done ? ' done' : ''}">${box}<span>${text}</span>`);
      } else {
        out.push(`<li>${inline(m[3])}`);
      }
      continue;
    }

    if ((m = line.match(/^\s*>\s?(.*)$/))) {
      endBlock();
      const quote = [m[1]];
      while (i + 1 < lines.length && (m = lines[i + 1].match(/^\s*>\s?(.*)$/))) {
        quote.push(m[1]);
        i++;
      }
      out.push(`<blockquote>${quote.map(inline).join('<br>')}</blockquote>`);
      continue;
    }

    // Indented text right under a list item continues that item.
    if (lists.length && /^\s+\S/.test(line)) {
      out.push(`<br>${inline(line.trim())}`);
      continue;
    }

    closeLists();
    para.push(line);
  }

  endBlock();
  return out.join('');
}

/** Flip the checkbox on line `n` of the source between [ ] and [x]. */
export function toggleTask(src, n) {
  const lines = src.split('\n');
  if (lines[n] == null) return src;
  lines[n] = lines[n].replace(
    /^(\s*(?:[-*+]|\d+[.)])\s+)\[( |x|X)\]/,
    (_, prefix, mark) => prefix + (mark === ' ' ? '[x]' : '[ ]'),
  );
  return lines.join('\n');
}

/** A note's title is its first non-empty line, without markdown symbols. */
export function noteTitle(body) {
  const line = body.split('\n').find((l) => l.trim()) || '';
  const title = line
    .replace(/^\s*(#{1,6}\s+|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+|>\s*)/, '')
    .replace(/[*_`~]/g, '')
    .trim();
  return title.slice(0, 80) || 'Untitled';
}
