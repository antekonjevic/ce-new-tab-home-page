// The row of panes: adding, sizing, ordering and closing them, plus the panes that show
// websites. Other kinds of pane (notes) plug in with registerPaneType().

import { MIN_WIDTH, normalizeUrl } from './lib.js';
import { state, save } from './store.js';
import { $, iconButton, toast, reveal } from './ui.js';
import { updateNotice } from './embedding.js';

export const BAD_URL = 'That doesn’t look like a web address. Try something like example.com';

const WIDTHS = [
  ['fill', 'Fill'],
  [390, 'Phone · 390'],
  [768, 'Tablet · 768'],
  [1024, 'Laptop · 1024'],
  [1440, 'Desktop · 1440'],
];

// No allow-top-navigation: framed sites can't redirect this whole page away.
const SANDBOX = [
  'allow-scripts', 'allow-same-origin', 'allow-forms', 'allow-popups',
  'allow-popups-to-escape-sandbox', 'allow-modals', 'allow-downloads',
  'allow-storage-access-by-user-activation',
].join(' ');

// Browser features a framed site may use (each still behind Chrome's usual prompts).
const ALLOW = [
  'clipboard-read', 'clipboard-write', 'fullscreen', 'autoplay', 'encrypted-media',
  'picture-in-picture',
].join('; ');

const views = new Map(); // pane id -> { el, ...what its type's build() adds }
const types = { url: { build: buildUrlPane } };

/**
 * Add a kind of pane. `build(pane, view, { head, body, tools })` fills in a new pane;
 * optional `refresh(pane, view)` redraws it after another tab changed it, and
 * `closed(pane)` runs when one is closed.
 */
export function registerPaneType(type, handlers) {
  types[type] = handlers;
}

export const paneView = (id) => views.get(id);

export function addPane(pane) {
  state.panes.push(pane);
  save('panes');
  syncPanes();
  const view = views.get(pane.id);
  requestAnimationFrame(() => reveal(view.el));
  return view;
}

export function openUrl(url, width = 'fill') {
  addPane({ id: crypto.randomUUID(), type: 'url', url, width });
}

function closePane(id) {
  const pane = state.panes.find((p) => p.id === id);
  state.panes = state.panes.filter((p) => p.id !== id);
  save('panes');
  if (pane) types[pane.type].closed?.(pane);
  syncPanes();
}

function movePane(id, dir) {
  const i = state.panes.findIndex((p) => p.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= state.panes.length) return;
  [state.panes[i], state.panes[j]] = [state.panes[j], state.panes[i]];
  save('panes');
  syncPanes();
  reveal(views.get(id).el);
}

function setWidth(pane, width) {
  pane.width = width;
  save('panes');
  applyWidth(views.get(pane.id).el, pane);
}

/**
 * Make the DOM match state.panes. Elements are never moved in the DOM (that would
 * reload their iframes); visual order comes from the CSS `order` property.
 */
export function syncPanes() {
  const container = $('#panes');
  const ids = new Set(state.panes.map((p) => p.id));
  for (const [id, view] of views) {
    if (!ids.has(id)) {
      view.el.remove();
      views.delete(id);
    }
  }
  state.panes.forEach((pane, i) => {
    let view = views.get(pane.id);
    if (!view) {
      view = createPane(pane);
      views.set(pane.id, view);
      container.append(view.el);
    }
    view.el.style.order = i;
    applyWidth(view.el, pane);
    view.el.querySelector('[data-act="left"]').disabled = i === 0;
    view.el.querySelector('[data-act="right"]').disabled = i === state.panes.length - 1;
  });
  $('#empty').hidden = state.panes.length > 0;
  updateNotice();
}

/** Take on the panes another Nook tab saved, keeping the ones this tab already shows. */
export function adoptPanes(panes) {
  const current = new Map(state.panes.map((p) => [p.id, p]));
  state.panes = panes.map((next) => {
    const pane = current.get(next.id);
    if (!pane) return next;
    const moved = pane.type === 'url' && pane.url !== next.url;
    Object.assign(pane, next); // update in place: the pane's event handlers hold this object
    if (moved) views.get(pane.id)?.go(pane.url);
    return pane;
  });
  syncPanes();
  for (const pane of state.panes) types[pane.type].refresh?.(pane, views.get(pane.id));
}

/** Load every website pane again, e.g. after site access changed. */
export function reloadUrlPanes() {
  for (const pane of state.panes) {
    const view = pane.type === 'url' && views.get(pane.id);
    if (view) view.frame.src = pane.url;
  }
}

export function fillWidthOptions(select, width) {
  const custom = width !== 'fill' && !WIDTHS.some(([w]) => w === width);
  const options = custom ? [...WIDTHS, [width, `Custom · ${width}`]] : WIDTHS;
  select.innerHTML = options.map(([w, label]) => `<option value="${w}">${label}</option>`).join('');
  select.value = String(width);
}

function applyWidth(el, pane) {
  const fill = pane.width === 'fill';
  el.classList.toggle('fill', fill);
  el.classList.toggle('fixed', !fill);
  el.style.setProperty('--w', fill ? '' : `${pane.width}px`);
  fillWidthOptions(el.querySelector('.width-select'), pane.width);
}

function attachResize(handle, el, pane) {
  handle.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startW = el.getBoundingClientRect().width - 2;
    const select = el.querySelector('.width-select');
    document.body.classList.add('resizing');
    handle.classList.add('active');

    const move = (ev) => {
      pane.width = Math.max(MIN_WIDTH, Math.round(startW + ev.clientX - startX));
      el.classList.remove('fill');
      el.classList.add('fixed');
      el.style.setProperty('--w', `${pane.width}px`);
      fillWidthOptions(select, pane.width);
    };
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      document.body.classList.remove('resizing');
      handle.classList.remove('active');
      save('panes');
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  });
  handle.addEventListener('dblclick', () => setWidth(pane, 'fill'));
}

function createPane(pane) {
  const el = document.createElement('article');
  el.className = 'pane';
  el.dataset.id = pane.id;

  const head = document.createElement('header');
  head.className = 'pane-head';
  const body = document.createElement('div');
  body.className = 'pane-body';
  const tools = document.createElement('div');
  tools.className = 'pane-tools';

  const view = { el };
  types[pane.type].build(pane, view, { head, body, tools });

  const select = document.createElement('select');
  select.className = 'width-select';
  select.title = 'Pane width (or drag the right edge)';
  select.setAttribute('aria-label', 'Pane width');
  select.addEventListener('change', () => {
    setWidth(pane, select.value === 'fill' ? 'fill' : Number(select.value));
  });

  const left = iconButton('left', 'Move left', () => movePane(pane.id, -1));
  left.dataset.act = 'left';
  const right = iconButton('right', 'Move right', () => movePane(pane.id, 1));
  right.dataset.act = 'right';

  tools.append(select, left, right, iconButton('x', 'Close pane', () => closePane(pane.id)));
  head.append(tools);

  const handle = document.createElement('div');
  handle.className = 'resize-handle';
  handle.title = 'Drag to resize · double-click to fill';
  attachResize(handle, el, pane);

  el.append(head, body, handle);
  return view;
}

const faviconUrl = (url) =>
  `${chrome.runtime.getURL('/_favicon/')}?pageUrl=${encodeURIComponent(url)}&size=32`;

function buildUrlPane(pane, view, { head, body, tools }) {
  const title = document.createElement('div');
  title.className = 'pane-title';
  const fav = document.createElement('img');
  fav.className = 'favicon';
  fav.alt = '';
  const input = document.createElement('input');
  input.className = 'pane-url';
  input.spellcheck = false;
  input.setAttribute('aria-label', 'Pane URL');
  title.append(fav, input);

  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', SANDBOX);
  frame.allow = ALLOW;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';

  const go = (url) => {
    pane.url = url;
    input.value = url;
    input.title = url;
    fav.src = faviconUrl(url);
    frame.src = url;
  };
  go(pane.url);
  Object.assign(view, { frame, go });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const url = normalizeUrl(input.value);
      if (!url) return toast(BAD_URL, true);
      go(url);
      save('panes');
      input.blur();
    } else if (e.key === 'Escape') {
      input.blur();
    }
  });
  input.addEventListener('blur', () => {
    input.value = pane.url;
  });

  tools.append(
    iconButton('reload', 'Reload (back to the saved URL)', () => {
      frame.src = pane.url;
    }),
    iconButton('external', 'Open in a browser tab', () => {
      window.open(pane.url, '_blank', 'noopener');
    }),
  );
  head.append(title);
  body.append(frame);
}
