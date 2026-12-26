import test from 'node:test';
import assert from 'node:assert/strict';

import { STOCK_TEXT_PT_BR } from './stockText.ptBR.mjs';
import { STOCK_TEXT_KEYS } from '../../../react/domain/stockTextKeys.js';
import {
  missingStockTextKeys,
  prefetchStockTexts,
  requestLateStockText,
  resetLateStockTextRequests,
} from '../../../react/domain/stockText.js';

// Fake ui-common Translate: a bucket of known texts plus the resolve/persist calls the prefetch uses.
const fakeTranslator = (known = {}, { fail = false } = {}) => {
  const calls = { resolve: [], persist: 0 };
  return {
    calls,
    getMessageFromBuckets: (store, type, key) => (store === 'products' && type === 'stock' ? known[key] : undefined),
    getCompaniesToCache: () => [{ id: 4 }, { id: 1 }],
    resolveStoreTranslates: async (store, company, options) => {
      calls.resolve.push({ store, company: company.id, requests: options.requests });
      if (fail) throw new Error('500');
      options.requests[0].keys.forEach(key => { known[key] = STOCK_TEXT_PT_BR[key]; });
      return true;
    },
    persist: () => { calls.persist += 1; },
  };
};

test('STOCK_TEXT_KEYS lists exactly the keys of the pt-BR fixture', () => {
  assert.deepEqual([...STOCK_TEXT_KEYS].sort(), Object.keys(STOCK_TEXT_PT_BR).sort());
  assert.equal(new Set(STOCK_TEXT_KEYS).size, STOCK_TEXT_KEYS.length);
});

test('late-read keys (empty state, counts) are part of the list', () => {
  ['balancesEmpty', 'balancesEmptyHint', 'unitProduct', 'unitProducts'].forEach(key => assert.ok(STOCK_TEXT_KEYS.includes(key), key));
});

test('missingStockTextKeys ignores cached texts and treats blank as missing', () => {
  const missing = missingStockTextKeys(fakeTranslator({ balancesEmpty: 'Nenhum produto neste local', unitProducts: '  ' }));
  assert.ok(!missing.includes('balancesEmpty'));
  assert.ok(missing.includes('unitProducts'));
  assert.equal(missing.length, STOCK_TEXT_KEYS.length - 1);
  assert.deepEqual(missingStockTextKeys(undefined), []);
});

test('prefetchStockTexts requests every missing key once per cached company, then persists', async () => {
  const translator = fakeTranslator({ colProduct: 'Produto' });
  const pending = prefetchStockTexts(translator);
  assert.equal(prefetchStockTexts(translator), pending, 'concurrent screens share the same request');
  assert.equal(await pending, true);
  assert.deepEqual(translator.calls.resolve.map(c => c.company), [4, 1]);
  const { keys, store, type } = translator.calls.resolve[0].requests[0];
  assert.equal(store, 'products');
  assert.equal(type, 'stock');
  assert.ok(keys.includes('balancesEmpty'));
  assert.ok(!keys.includes('colProduct'));
  assert.equal(translator.calls.persist, 1);
});

test('prefetchStockTexts does nothing when every text is cached or the translator is missing', async () => {
  const translator = fakeTranslator({ ...STOCK_TEXT_PT_BR });
  assert.equal(await prefetchStockTexts(translator), false);
  assert.equal(translator.calls.resolve.length, 0);
  assert.equal(await prefetchStockTexts(undefined), false);
});

test('a failed resolve does not throw and does not persist', async () => {
  const translator = fakeTranslator({}, { fail: true });
  assert.equal(await prefetchStockTexts(translator), false);
  assert.equal(translator.calls.persist, 0);
});

const nextTick = () => new Promise(resolve => setTimeout(resolve, 5));

test('a stock text first read after mount is requested explicitly, once, with its same-tick siblings', async () => {
  resetLateStockTextRequests();
  const translator = fakeTranslator({ ...STOCK_TEXT_PT_BR, defaultInMark: undefined, defaultOutMark: undefined });
  requestLateStockText('defaultInMark', translator);
  requestLateStockText('defaultOutMark', translator);
  requestLateStockText('defaultInMark', translator);
  await nextTick();
  await nextTick();
  assert.deepEqual(translator.calls.resolve.map(c => c.company), [4, 1], 'one request per cached company');
  assert.deepEqual([...translator.calls.resolve[0].requests[0].keys].sort(), ['defaultInMark', 'defaultOutMark']);
  assert.equal(translator.calls.persist, 1, 'the commit re-renders the screens');

  // Already asked for: never requested again, even if the API had no row (no request loop on re-render).
  requestLateStockText('defaultInMark', fakeTranslator({}));
  await nextTick();
  assert.equal(translator.calls.resolve.length, 2);
});

test('the late path skips cached texts, unknown keys and translators without buckets', async () => {
  resetLateStockTextRequests();
  const translator = fakeTranslator({ ...STOCK_TEXT_PT_BR });
  requestLateStockText('defaultInMark', translator);
  requestLateStockText('notAStockKey', translator);
  requestLateStockText('defaultOutMark', { t: () => 'x' });
  await nextTick();
  assert.equal(translator.calls.resolve.length, 0);
});

test('a late batch in flight never hides the full mount prefetch (validation texts read on submit)', async () => {
  resetLateStockTextRequests();
  const known = {};
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const calls = [];
  const translator = {
    getMessageFromBuckets: (store, type, key) => known[key],
    getCompaniesToCache: () => [{ id: 1 }],
    resolveStoreTranslates: async (store, company, options) => {
      const { keys } = options.requests[0];
      calls.push(keys.length);
      if (keys.length === 1) await gate; // the late batch stays in flight
      keys.forEach(key => { known[key] = STOCK_TEXT_PT_BR[key]; });
      return true;
    },
    persist: () => {},
  };
  requestLateStockText('defaultInMark', translator);
  await nextTick();
  assert.deepEqual(calls, [1], 'late batch started');
  const full = prefetchStockTexts(translator);
  await full;
  assert.equal(calls.length, 2, 'the mount prefetch sent its own request');
  assert.ok(calls[1] > 1);
  assert.equal(known.locationNameRequired, 'Informe o nome do local.');
  release();
});
