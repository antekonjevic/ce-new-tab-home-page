// Small DOM helpers shared by the page: icons, buttons, toasts and the confirmation dialog.

import { escapeHtml } from './markdown.js';

export const $ = (sel) => document.querySelector(sel);

// 24×24 line icons. Several are adapted from Feather (MIT) and Lucide (ISC); their notices
// are in THIRD_PARTY_NOTICES.md.
const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  reload: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 4v5h-5"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4 11 13"/>'
    + '<path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/>'
    + '<circle cx="12" cy="12" r="3"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/>',
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4'
    + 'M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  monitor: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/>'
    + '<path d="M14 3v6h6"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/>'
    + '<circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
};

export const icon = (name) =>
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"'
  + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + `${ICONS[name]}</svg>`;

export function iconButton(name, title, onClick, extraClass = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `icon-btn ${extraClass}`.trim();
  b.title = title;
  b.setAttribute('aria-label', title);
  b.innerHTML = icon(name);
  b.addEventListener('click', onClick);
  return b;
}

/** Give an element its icon and its title, which doubles as its accessible name. */
export function setIcon(el, name, title) {
  el.innerHTML = icon(name);
  el.title = title;
  el.setAttribute('aria-label', title);
}

let toastTimer;
export function toast(message, isError = false) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.toggle('error', isError);
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/** Modal with custom buttons. Resolves to the clicked button's value ('' on cancel/Esc). */
export function ask(message, detail, buttons) {
  const dlg = $('#ask');
  $('#ask-msg').textContent = message;
  $('#ask-detail').textContent = detail || '';
  $('#ask-btns').innerHTML = buttons
    .map(({ label, value, kind = '' }) =>
      `<button value="${escapeHtml(value)}" class="btn ${kind}">${escapeHtml(label)}</button>`)
    .join('');
  dlg.returnValue = '';
  dlg.showModal();
  return new Promise((resolve) => {
    dlg.addEventListener('close', () => resolve(dlg.returnValue), { once: true });
  });
}

/** Briefly outline an element to show where it is. */
export function flash(el) {
  el.classList.remove('flash');
  void el.offsetWidth; // restart the animation
  el.classList.add('flash');
}

export const reveal = (el) =>
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
