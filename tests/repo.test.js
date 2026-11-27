// Keeps the repository consistent: versions, files the manifest and docs refer to, and the
// basic formatting rules from .editorconfig.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const json = (file) => JSON.parse(read(file));

const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist']);
const TEXT_EXTENSIONS = /\.(js|mjs|json|html|css|md|yml|txt)$/;
const TEXT_NAMES = new Set(['LICENSE', '.editorconfig', '.gitattributes', '.gitignore']);
const isText = (f) => TEXT_EXTENSIONS.test(f) || TEXT_NAMES.has(f.split('/').pop());
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile())
  .map((d) => relative(root, join(d.parentPath, d.name)))
  .filter((f) => !f.split('/').some((part) => SKIP_DIRS.has(part)));

test('manifest and package.json agree on the version', () => {
  assert.equal(json('manifest.json').version, json('package.json').version);
});

test('every file the manifest refers to exists', () => {
  const m = json('manifest.json');
  const refs = [
    m.background.service_worker,
    m.chrome_url_overrides.newtab,
    ...Object.values(m.icons),
    ...Object.values(m.action.default_icon),
  ];
  for (const ref of refs) assert.ok(existsSync(join(root, ref)), ref);
});

test('relative imports point at existing files', () => {
  for (const file of files.filter((f) => /\.m?js$/.test(f))) {
    for (const [, spec] of read(file).matchAll(/^\s*import\s[^'"]*['"](\.[^'"]+)['"]/gm)) {
      assert.ok(existsSync(join(root, dirname(file), spec)), `${file} imports ${spec}`);
    }
  }
});

test('the README describes every module in js/', () => {
  const readme = read('README.md');
  for (const file of files.filter((f) => /^js\/.+\.js$/.test(f))) {
    assert.ok(readme.includes(`\`${file}\``), `README.md doesn't mention ${file}`);
  }
});

// Paths that appear in the docs but only exist once you build or export something.
const GENERATED = new Set(['dist/nook.zip', 'nook-backup-YYYY-MM-DD.json']);

test('links and file paths in the docs point at files that exist', () => {
  for (const file of files.filter((f) => f.endsWith('.md'))) {
    const text = read(file);
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|mailto:|#)/.test(target)) continue;
      const path = join(root, dirname(file), target.split('#')[0]);
      assert.ok(existsSync(path), `${file} links to missing ${target}`);
    }
    for (const [, path] of text.matchAll(/`([\w.-]+(?:\/[\w.-]+)*\/?)`/g)) {
      const looksLikeFile = path.includes('/') || /\.(js|mjs|json|html|css|md|png|yml)$/.test(path);
      if (!looksLikeFile || GENERATED.has(path)) continue;
      assert.ok(existsSync(join(root, path)), `${file} mentions missing \`${path}\``);
    }
  }
});

test('text files follow .editorconfig', () => {
  for (const file of files.filter(isText)) {
    const text = read(file);
    assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'), `${file}: must end with one newline`);
    assert.ok(!text.includes('\r'), `${file}: CRLF line endings`);
    text.split('\n').forEach((line, i) => {
      const where = `${file}:${i + 1}`;
      assert.ok(!/[ \t]$/.test(line), `${where}: trailing whitespace`);
      assert.ok(!line.startsWith('\t'), `${where}: tab indentation`);
      if (/\.(js|mjs|css|html|yml)$/.test(file)) {
        assert.ok(line.length <= 100, `${where}: ${line.length} characters (max 100)`);
      }
    });
  }
});
