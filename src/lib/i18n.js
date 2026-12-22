// Thin wrapper around browser.i18n.
// Outside the extension (local preview over http), falls back to loading
// the messages.json files directly so the popup can be developed in any browser.

const api = globalThis.browser?.i18n;
let fallback = null;

export async function initI18n() {
  if (api) return;
  const lang = (navigator.language || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en';
  const url = new URL(`../_locales/${lang}/messages.json`, import.meta.url);
  fallback = await (await fetch(url)).json();
}

export function uiLanguage() {
  return api ? api.getUILanguage() : navigator.language || 'en';
}

export function t(key, subs = []) {
  const list = (Array.isArray(subs) ? subs : [subs]).map(String);
  if (api) return api.getMessage(key, list) || key;

  const entry = fallback?.[key];
  if (!entry) return key;
  return entry.message.replace(/\$([A-Za-z0-9_@]+)\$/g, (match, name) => {
    const ph = entry.placeholders?.[name.toLowerCase()];
    if (!ph) return match;
    return ph.content.replace(/\$(\d)/g, (_, n) => list[n - 1] ?? '');
  });
}

/** Fills every element carrying data-i18n* attributes. */
export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = t(el.dataset.i18nPlaceholder);
  for (const el of root.querySelectorAll('[data-i18n-label]')) {
    const label = t(el.dataset.i18nLabel);
    el.setAttribute('aria-label', label);
    el.title = label;
  }
  document.documentElement.lang = uiLanguage();
}
