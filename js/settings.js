// Theme and sidebar settings, and the Settings dialog.

import { THEMES } from './lib.js';
import { DEFAULTS, state, save } from './store.js';
import { $, setIcon, toast } from './ui.js';
import { refreshEmbedding, updateNotice } from './embedding.js';

const THEME_ICONS = { system: 'monitor', light: 'sun', dark: 'moon' };

/** Make the page match state.settings. */
export function applySettings() {
  const { theme, sidebar } = state.settings;
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  setIcon($('#theme-btn'), THEME_ICONS[theme] || 'monitor', `Theme: ${theme} (click to change)`);
  $('#theme-select').value = theme;
  document.body.classList.toggle('sidebar-hidden', !sidebar);
  updateNotice();
}

/** Take on settings saved by another Nook tab. */
export function adoptSettings(settings) {
  state.settings = { ...DEFAULTS.settings, ...settings };
  applySettings();
}

function setTheme(theme) {
  state.settings.theme = theme;
  save('settings');
  applySettings();
}

export function bindSettings() {
  $('#theme-btn').addEventListener('click', () => {
    const next = THEMES[(THEMES.indexOf(state.settings.theme) + 1) % THEMES.length];
    setTheme(next);
    toast(`Theme: ${next}`);
  });
  $('#theme-select').addEventListener('change', (e) => setTheme(e.target.value));
  $('#settings-btn').addEventListener('click', () => {
    refreshEmbedding();
    $('#settings').showModal();
  });
  $('#sidebar-btn').addEventListener('click', () => {
    state.settings.sidebar = !state.settings.sidebar;
    save('settings');
    applySettings();
  });
}
