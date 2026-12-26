import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isStockColumnName } from '../../../react/domain/stockColumns.js';
import { STOCK_TEXT_PT_BR, installStockTranslations } from './stockText.ptBR.mjs';

import {
  buildFullSuggestionParams,
  buildShipmentHtml,
  buildShipmentList,
  buildShipmentText,
  filterFullSuggestionRows,
  formatAllowedRule,
  formatMissingNotice,
  normalizeFullSuggestion,
  resolveFullSuggestionError,
  FULL_SORT_OPTIONS,
  FULL_GRID_COLUMNS,
  hasShipment,
} from '../../../react/domain/fullSuggestion.js';

// Texts come from translations (store products, type stock): answer them from the pt-BR list.
installStockTranslations();

const apiItem = overrides => ({
  product_id: 10,
  product_name: 'Caneca Azul',
  sku: 'CAN-01',
  full_inventory_id: 20,
  full_product_inventory_id: 300,
  full_available: 2,
  full_external_stock: 3,
  full_minimum: 5,
  full_maximum: 12,
  full_units_sold: 18,
  ml_suggestion: 20,
  limit_pct: 40,
  cap: 6,
  commitment: 6,
  own_available: 4,
  to_send: 4,
  missing: 2,
  ...overrides,
});

const response = {
  items: [
    apiItem(),
    apiItem({ product_id: 11, product_name: 'Prato Ágata', sku: 'PRA-9', full_product_inventory_id: 301, full_available: 9, full_minimum: 4, full_units_sold: 40, to_send: 1, missing: 0, ml_suggestion: null, cap: null, full_external_stock: null }),
    apiItem({ product_id: 12, product_name: 'Copo', sku: '', full_product_inventory_id: 302, to_send: 0, missing: 3, commitment: 3 }),
  ],
  totals: { products: 3, ml_suggestion: 40, commitment: 15, to_send: 5, missing: 5 },
  settings: { full_restock_pct: 40, reference_days: 30 },
};

test('a body without items or totals is an error, not an empty list', () => {
  assert.equal(resolveFullSuggestionError(null), 'Resposta vazia da API.');
  assert.equal(resolveFullSuggestionError({ error: 'Empresa não encontrada' }), 'Empresa não encontrada');
  assert.match(resolveFullSuggestionError({ totals: {} }), /items/);
  assert.match(resolveFullSuggestionError({ items: [] }), /totals/);
  assert.equal(resolveFullSuggestionError(response), null);
});

test('rows keep the API numbers; a missing ML value stays null, never an invented 0', () => {
  const { rows, totals, settings } = normalizeFullSuggestion(response);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].toSend, 4);
  assert.equal(rows[0].missing, 2);
  assert.equal(rows[0].fullExternalStock, 3);
  assert.equal(rows[1].mlSuggestion, null);
  assert.equal(rows[1].fullExternalStock, null);
  assert.equal(rows[1].cap, null);
  assert.deepEqual(totals, { products: 3, mlSuggestion: 40, commitment: 15, toSend: 5, missing: 5 });
  assert.deepEqual(settings, { fullRestockPct: 40, referenceDays: 30 });
  assert.notEqual(rows[0].key, rows[1].key);
});

test('urgent = Full ERP balance below the Full minimum', () => {
  const { rows } = normalizeFullSuggestion(response);
  assert.equal(rows[0].urgent, true);
  assert.equal(rows[1].urgent, false);
  const { rows: [noMinimum] } = normalizeFullSuggestion({ items: [apiItem({ full_minimum: 0, full_available: 0 })], totals: {} });
  assert.equal(noMinimum.urgent, false);
});

test('only "with shipment" uses the API default; off asks all=1', () => {
  assert.deepEqual(buildFullSuggestionParams({ companyId: 7, onlyToSend: true }), { company: 7 });
  assert.deepEqual(buildFullSuggestionParams({ companyId: 7, onlyToSend: false }), { company: 7, all: 1 });
});

test('search by name (accent-insensitive) or SKU, urgency filter and sort', () => {
  const { rows } = normalizeFullSuggestion(response);
  assert.deepEqual(filterFullSuggestionRows(rows).map(r => r.productId), [10, 11, 12]);
  assert.deepEqual(filterFullSuggestionRows(rows, { search: 'agata' }).map(r => r.productId), [11]);
  assert.deepEqual(filterFullSuggestionRows(rows, { search: 'can-0' }).map(r => r.productId), [10]);
  assert.deepEqual(filterFullSuggestionRows(rows, { urgentOnly: true }).map(r => r.productId), [10, 12]);
  assert.deepEqual(filterFullSuggestionRows(rows, { sort: 'sold' }).map(r => r.productId), [11, 10, 12]);
  assert.deepEqual(filterFullSuggestionRows(rows, { sort: 'name' }).map(r => r.productId), [10, 12, 11]);
});

test('missing notice uses singular and plural', () => {
  assert.equal(formatMissingNotice(0), '');
  assert.equal(formatMissingNotice(1), 'Falta 1 unidade na loja');
  assert.equal(formatMissingNotice(3), 'Faltam 3 unidades na loja');
});

test('allowed rule shows the limit and the per-product cap', () => {
  const { rows } = normalizeFullSuggestion(response);
  assert.equal(formatAllowedRule(rows[0]), '40% · teto 6');
  assert.equal(formatAllowedRule(rows[1]), '40%');
  assert.equal(rows[0].allowedLabel, '6 (40% · teto 6)');
  assert.equal(rows[0].rangeLabel, '5 / 12');
  assert.equal(rows[0].productLabel, 'Caneca Azul · SKU CAN-01');
  assert.equal(rows[2].productLabel, 'Copo');
});

test('shipment list only has products to send; text and html carry the totals', () => {
  const { rows } = normalizeFullSuggestion(response);
  const { items, units } = buildShipmentList(rows);
  assert.deepEqual(items.map(r => r.productId), [10, 11]);
  assert.equal(units, 5);
  const text = buildShipmentText(rows, { companyName: 'Loja X', date: new Date(2026, 11, 25) });
  assert.match(text, /^Envio ao Full · Loja X · 25\/12\/2026/);
  assert.match(text, /4 un · Caneca Azul \(SKU CAN-01\)/);
  assert.match(text, /Total: 5 un em 2 produtos$/);
  assert.doesNotMatch(text, /Copo/);
});

test('printable html escapes product names', () => {
  const rows = normalizeFullSuggestion({ items: [apiItem({ product_name: '<script>x</script>' })], totals: {} }).rows;
  const html = buildShipmentHtml(rows);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;x&lt;\/script&gt;/);
});

test('texts follow translations that arrive after the rows were loaded', () => {
  global.t = { t: () => undefined };
  const { rows: [row] } = normalizeFullSuggestion({ items: [apiItem({ product_name: '' })], totals: {} });
  assert.equal(row.productName, 'fullProductFallback');
  assert.equal(FULL_SORT_OPTIONS[0].label, 'fullSortToSend');
  installStockTranslations();
  assert.equal(row.productName, 'Produto 10');
  assert.equal(row.productLabel, 'Produto 10 · SKU CAN-01');
  assert.equal(row.allowedLabel, '6 (40% · teto 6)');
  assert.equal(FULL_SORT_OPTIONS[0].label, 'A enviar (maior primeiro)');
  // Spread copies (DefaultTable rows) read the translated text.
  assert.equal({ ...row }.productLabel, 'Produto 10 · SKU CAN-01');
});

test('every full* text used by the screen has a pt-BR text, and none is left over', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '../../../react');
  const files = [
    'domain/fullSuggestion.js',
    'pages/FullSuggestions.js',
    ...readdirSync(join(root, 'components/stock')).filter(f => /^(Full|full|useFull)/.test(f)).map(f => `components/stock/${f}`),
  ];
  const source = files.map(f => readFileSync(join(root, f), 'utf8')).join('\n');
  // Text keys are the full* literals outside property access (`row.fullAvailable` fields are not quoted).
  const fields = new Set(['fullAvailable', 'fullExternalStock', 'fullUnitsSold', 'fullMinimum', 'fullMaximum', 'fullInventoryId']);
  const used = new Set(source.match(/'full[A-Z][A-Za-z]*'/g).map(k => k.slice(1, -1)).filter(k => !fields.has(k)));
  const listed = Object.keys(STOCK_TEXT_PT_BR).filter(k => k.startsWith('full'));
  assert.deepEqual([...used].filter(k => !STOCK_TEXT_PT_BR[k]), []);
  assert.deepEqual(listed.filter(k => !used.has(k)), []);
  // The translate column holds 255 characters.
  assert.deepEqual(listed.filter(k => STOCK_TEXT_PT_BR[k].length > 255), []);
});

test('desktop grid: single lowercase names, translated headers and every cell filled from the row', () => {
  const { rows: [row] } = normalizeFullSuggestion(response);
  assert.deepEqual(FULL_GRID_COLUMNS.filter(c => !isStockColumnName(c.name)).map(c => c.name), []);
  assert.deepEqual(FULL_GRID_COLUMNS.filter(c => !STOCK_TEXT_PT_BR[c.key]).map(c => c.key), []);
  const cells = Object.fromEntries(FULL_GRID_COLUMNS.map(c => [c.name, c.text(row)]));
  assert.equal(cells.product, 'Caneca Azul · SKU CAN-01');
  assert.equal(cells.tosend, '4');
  assert.match(cells.range, /^\d+ \/ \d+$/);
  assert.deepEqual(Object.entries(cells).filter(([, v]) => v === undefined || v === null || v === '-').map(([k]) => k), []);
});

test('print and send need at least one product to send', () => {
  const { rows } = normalizeFullSuggestion(response);
  assert.equal(hasShipment(rows), true);
  assert.equal(hasShipment(rows.filter(r => !(r.toSend > 0))), false);
  assert.equal(hasShipment([]), false);
  assert.equal(hasShipment(undefined), false);
});
