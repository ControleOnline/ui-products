// Texts of the stock screens (ui-products#76) come from translations: store `products`, type `stock`.
// The pt-BR rows are seeded by the api-platform-integration migration of ui-products#76.
// Pure (no React, no store import) so the domain stays covered by node --test; tests install a fake `global.t`.

export const STOCK_TEXT_STORE = 'products';
export const STOCK_TEXT_TYPE = 'stock';

/**
 * Translated text of `key`; `{name}` placeholders are filled from `vars`. Read at call time (never at module
 * load), because translations arrive after the first render.
 */
export const stockText = (key, vars = null) => {
  const translated = global.t?.t(STOCK_TEXT_STORE, STOCK_TEXT_TYPE, key);
  const text = translated === undefined || translated === null || translated === '' ? key : String(translated);
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => (vars[name] === undefined || vars[name] === null ? match : String(vars[name])));
};

/** `{count} {unit}` with the singular/plural key chosen by the count (pt-BR number format). */
export const stockCountText = (count, singularKey, pluralKey) => {
  const n = Number(count) || 0;
  return `${n.toLocaleString('pt-BR')} ${stockText(n === 1 ? singularKey : pluralKey)}`;
};

/**
 * Adds enumerable getters that translate on every read (`entry.label` → stockText(texts.label)), so the
 * constant lists keep their shape for every consumer while the text follows the loaded translations.
 */
export const withStockText = (entry, texts) => {
  Object.entries(texts).forEach(([prop, key]) => {
    Object.defineProperty(entry, prop, { enumerable: true, configurable: false, get: () => stockText(key) });
  });
  return entry;
};
