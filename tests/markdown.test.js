import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, toggleTask, noteTitle, escapeHtml } from '../js/markdown.js';

test('headings, emphasis, strike and inline code', () => {
  assert.equal(renderMarkdown('# Hello **world**'), '<h1>Hello <strong>world</strong></h1>');
  assert.equal(renderMarkdown('### Small'), '<h3>Small</h3>');
  assert.equal(
    renderMarkdown('a *b* _c_ ~~d~~ `e*f`'),
    '<p>a <em>b</em> <em>c</em> <del>d</del> <code>e*f</code></p>',
  );
});

test('underscores inside words are not italic', () => {
  assert.equal(renderMarkdown('snake_case_name'), '<p>snake_case_name</p>');
});

test('lines in a paragraph keep their breaks', () => {
  assert.equal(renderMarkdown('one\ntwo\n\nthree'), '<p>one<br>two</p><p>three</p>');
});

test('escapes raw HTML everywhere', () => {
  const html = renderMarkdown(
    '<script>alert(1)</script>\n\n> <img src=x onerror=alert(1)>\n\n- <b>x</b>',
  );
  assert.ok(!html.includes('<script'), html);
  assert.ok(!html.includes('<img'), html);
  assert.ok(!html.includes('<b>'), html);
  assert.ok(html.includes('&lt;script&gt;'));
});

test('NUL characters in a note are shown as U+FFFD and cannot reach internal markers', () => {
  assert.equal(renderMarkdown('a \u00000\u0000 b'), '<p>a \uFFFD0\uFFFD b</p>');
  assert.equal(renderMarkdown('`x` \u00000\u0000'), '<p><code>x</code> \uFFFD0\uFFFD</p>');
});

test('fenced code is escaped and not formatted', () => {
  assert.equal(
    renderMarkdown('```\n<b>**raw**</b>\n```'),
    '<pre><code>&lt;b&gt;**raw**&lt;/b&gt;</code></pre>',
  );
});

test('links: http(s) and mailto only', () => {
  assert.match(
    renderMarkdown('[site](https://example.com)'),
    /<a href="https:\/\/example\.com" class="extlink"/,
  );
  assert.match(
    renderMarkdown('[mail](mailto:someone@example.com)'),
    /href="mailto:someone@example.com"/,
  );
  const unsafe = [
    'javascript:alert(1)', 'data:text/html,hi', 'file:///etc/passwd', 'chrome://settings',
  ];
  for (const bad of unsafe) {
    const html = renderMarkdown(`[x](${bad})`);
    assert.ok(!html.includes('<a'), `${bad} should not become a link: ${html}`);
  }
});

test('link URLs cannot break out of the href attribute', () => {
  const html = renderMarkdown('[x](https://a.com/"onmouseover="alert(1))');
  assert.ok(!html.includes('"onmouseover'), html);
});

test('bare URLs are linked without trailing punctuation', () => {
  assert.equal(
    renderMarkdown('see https://example.com/a?b=1&c=2.'),
    '<p>see <a href="https://example.com/a?b=1&amp;c=2" class="extlink" '
      + 'title="https://example.com/a?b=1&amp;c=2">https://example.com/a?b=1&amp;c=2</a>.</p>',
  );
});

test('wiki links carry the escaped note title', () => {
  assert.equal(
    renderMarkdown('[[Ideas <2026>]]'),
    '<p><a href="#" class="wikilink" data-note="Ideas &lt;2026&gt;">Ideas &lt;2026&gt;</a></p>',
  );
});

test('nested lists and switching list types', () => {
  assert.equal(
    renderMarkdown('- a\n  - b\n- c\n1. d\n2. e'),
    '<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul><ol><li>d</li><li>e</li></ol>',
  );
});

test('task items record their source line', () => {
  const html = renderMarkdown('# T\n- [ ] open\n- [x] done');
  assert.match(html, /<li class="task"><input type="checkbox" data-line="1"><span>open<\/span>/);
  assert.match(
    html,
    /<li class="task done"><input type="checkbox" data-line="2" checked><span>done<\/span>/,
  );
});

test('blockquotes and rules', () => {
  assert.equal(renderMarkdown('> a\n> b'), '<blockquote>a<br>b</blockquote>');
  assert.equal(renderMarkdown('---'), '<hr>');
});

test('toggleTask flips only the requested line', () => {
  const src = '- [ ] one\n- [x] two\n- [ ] three';
  assert.equal(toggleTask(src, 0), '- [x] one\n- [x] two\n- [ ] three');
  assert.equal(toggleTask(src, 1), '- [ ] one\n- [ ] two\n- [ ] three');
  assert.equal(toggleTask(src, 9), src);
  assert.equal(toggleTask('plain [ ] text', 0), 'plain [ ] text');
});

test('noteTitle uses the first non-empty line without markdown', () => {
  assert.equal(noteTitle('# **Plans**\nbody'), 'Plans');
  assert.equal(noteTitle('\n\n- [ ] buy milk'), 'buy milk');
  assert.equal(noteTitle('1. first'), 'first');
  assert.equal(noteTitle('   '), 'Untitled');
  assert.equal(noteTitle('x'.repeat(200)).length, 80);
});

test('escapeHtml', () => {
  assert.equal(
    escapeHtml(`<a href="x">'&'</a>`),
    '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
  );
});
