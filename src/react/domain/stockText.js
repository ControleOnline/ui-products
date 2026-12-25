// Texts of the stock screens (ui-products#76) come from translations: store `products`, type `stock`.
// The pt-BR rows are seeded by the api-platform-integration migration of ui-products#76.
// Pure (no React, no store import) so the domain stays covered by node --test; tests install a fake `global.t`.

import { STOCK_TEXT_KEYS } from './stockTextKeys.js';

export const STOCK_TEXT_STORE = 'products';
export const STOCK_TEXT_TYPE = 'stock';

/**
 * Translated text of `key`; `{name}` placeholders are filled from `vars`. Read at call time (never at module
 * load), because translations arrive after the first render.
 */
export const stockText = (key, vars = null) => {
  requestLateStockText(key);
  const translated = global.t?.t(STOCK_TEXT_STORE, STOCK_TEXT_TYPE, key);
  const text = translated === undefined || translated === null || translated === '' ? key : String(translated);
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => (vars[name] === undefined || vars[name] === null ? match : String(vars[name])));
};

const isBlank = value => value === undefined || value === null || String(value).trim() === '';

/** Stock keys the translator has no text for yet (current company, main company or global bucket). */
export const missingStockTextKeys = (translator = global.t) => {
  if (typeof translator?.getMessageFromBuckets !== 'function') return [];
  return STOCK_TEXT_KEYS.filter(key => isBlank(translator.getMessageFromBuckets(STOCK_TEXT_STORE, STOCK_TEXT_TYPE, key)));
};

let stockPrefetch = null;

/**
 * Fetches every missing stock text in one explicit request per cached company. ui-common's Translate only
 * resolves a key when `t()` first misses it, and a key queued while another resolve is in flight is never sent
 * (it stays pending), so texts first read late (empty states, counts) kept showing the humanized key on a
 * fresh session — QA on ui-products#76 ("Balances Empty"). Shared by all stock screens; no-op when cached.
 */
export const prefetchStockTexts = (translator = global.t, onlyKeys = null) => {
  if (stockPrefetch) return stockPrefetch;
  if (typeof translator?.resolveStoreTranslates !== 'function' || typeof translator?.getCompaniesToCache !== 'function') {
    return Promise.resolve(false);
  }
  const missing = missingStockTextKeys(translator);
  const keys = onlyKeys ? missing.filter(key => onlyKeys.has(key)) : missing;
  const companies = translator.getCompaniesToCache() || [];
  if (keys.length === 0 || companies.length === 0) return Promise.resolve(false);

  const requests = [{ store: STOCK_TEXT_STORE, type: STOCK_TEXT_TYPE, keys }];
  stockPrefetch = Promise.all(
    companies.map(company => Promise.resolve()
      .then(() => translator.resolveStoreTranslates(STOCK_TEXT_STORE, company, { requests }))
      .catch(() => false)),
  )
    .then(results => {
      const changed = results.some(Boolean);
      // persist() writes the cache and commits it to the translate store, which re-renders the screens.
      if (changed && typeof translator.persist === 'function') translator.persist();
      return changed;
    })
    .finally(() => {
      stockPrefetch = null;
    });
  return stockPrefetch;
};

// Keys already asked for by the late path below: each one is requested at most once per session, so a key
// the API has no row for never turns renders into a request loop.
const lateRequested = new Set();
let lateBatch = null;

// A prefetch in flight answers only the keys it was started with, so wait for it and then ask for ours.
const fetchAfterPrefetch = (translator, keys) => (stockPrefetch
  ? stockPrefetch.catch(() => false).then(() => fetchAfterPrefetch(translator, keys))
  : prefetchStockTexts(translator, keys));

/**
 * Asks explicitly for a stock text read while it is still missing from the buckets. The mount prefetch only
 * covers keys missing at mount; a text first read after async data (the "Padrão de entrada/saída" marks load
 * after the locations) went through ui-common's per-miss queue and could stay pending forever, showing
 * "Default In Mark" on one layout or the other (QA on ui-products#79). Keys read in the same tick share one
 * request, chained after any prefetch in flight; the commit in prefetchStockTexts re-renders the screens.
 */
export const requestLateStockText = (key, translator = global.t) => {
  if (lateRequested.has(key) || !STOCK_TEXT_KEYS.includes(key)) return;
  if (typeof translator?.getMessageFromBuckets !== 'function') return;
  if (!isBlank(translator.getMessageFromBuckets(STOCK_TEXT_STORE, STOCK_TEXT_TYPE, key))) return;
  lateRequested.add(key);
  if (!lateBatch) {
    lateBatch = new Set();
    setTimeout(() => {
      const keys = lateBatch;
      lateBatch = null;
      fetchAfterPrefetch(translator, keys);
    }, 0);
  }
  lateBatch.add(key);
};

/** Test hook: forget the keys already requested by the late path. */
export const resetLateStockTextRequests = () => {
  lateRequested.clear();
  lateBatch = null;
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
