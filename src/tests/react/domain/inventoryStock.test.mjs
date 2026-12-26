import test from 'node:test';
import assert from 'node:assert/strict';

import { STOCK_TEXT_PT_BR, installStockTranslations } from './stockText.ptBR.mjs';
import { stockText, stockCountText } from '../../../react/domain/stockText.js';

import {
  MISSING_VALUE,
  buildBalanceParams,
  buildMovementParams,
  flattenSuggestionGroups,
  formatDate,
  formatQuantity,
  formatSignedQuantity,
  INVENTORY_TYPES,
  INVENTORY_TYPE_FILTER_OPTIONS,
  isBelowMinimum,
  isKnownInventoryType,
  resolveInventoryDefaultMarks,
  resolveInventoryType,
  resolveMovementDirection,
  resolveMovementLocation,
  resolveMovementType,
  resolveSuggestionActionLabel,
  resolveSuggestionError,
  summarizeSelection,
} from '../../../react/domain/inventoryStock.js';


// Texts come from translations (store products, type stock): answer them from the pt-BR list.
installStockTranslations();

test('movement type comes from the order type, never from a missing inventory side', () => {
  assert.equal(resolveMovementType({orderType: 'sale'}), 'sale');
  assert.equal(resolveMovementType({orderType: 'purchase'}), 'purchase');
  assert.equal(resolveMovementType({orderType: 'purchase', app: 'EstimatedPurchase'}), 'estimatedPurchase');
  assert.equal(resolveMovementType({orderType: 'transfer'}), 'transfer');
  assert.equal(resolveMovementType({orderType: 'loss'}), 'loss');
  // Not loaded yet / unknown order: no "Perda" by default.
  assert.equal(resolveMovementType(null), 'unknown');
  assert.equal(resolveMovementType({orderType: 'quote'}), 'unknown');
});

test('direction and sign are relative to the filtered location', () => {
  const transfer = {inInventory: '/inventories/20', outInventory: '/inventories/18', quantity: 3};
  assert.equal(resolveMovementDirection(transfer, 20), 'in');
  assert.equal(resolveMovementDirection(transfer, '18'), 'out');
  assert.equal(resolveMovementDirection(transfer), 'both');
  assert.equal(resolveMovementDirection({outInventory: {'@id': '/inventories/20', id: 20}}), 'out');
  assert.equal(formatSignedQuantity(3, 'in'), '+3');
  assert.equal(formatSignedQuantity(2.5, 'out'), '−2,5');
  assert.equal(formatSignedQuantity(null, 'out'), MISSING_VALUE);
});

test('location label resolves names from the company inventories', () => {
  const names = {18: 'Galpão', 20: 'Full'};
  assert.equal(resolveMovementLocation({inInventory: '/inventories/20', outInventory: '/inventories/18'}, names), 'Galpão → Full');
  assert.equal(resolveMovementLocation({outInventory: '/inventories/20'}, names), 'Full');
  assert.equal(resolveMovementLocation({outInventory: '/inventories/99'}, names), 'Local #99');
  assert.equal(resolveMovementLocation({}, names), MISSING_VALUE);
});

test('movement query is a single paginated server request', () => {
  const now = new Date('2026-12-25T12:00:00');
  assert.deepEqual(buildMovementParams({inventoryId: 20}, [18, 20], now), {'order[id]': 'DESC', inventory: '20'});
  assert.deepEqual(buildMovementParams({}, [18, 20], now), {'order[id]': 'DESC', inventory: '18,20'});
  assert.deepEqual(
    buildMovementParams({inventoryId: 20, direction: 'out', orderType: 'sale', period: '7d'}, [], now),
    {'order[id]': 'DESC', outInventory: '20', orderType: 'sale', 'order.orderDate[after]': '2026-12-19'},
  );
  assert.deepEqual(buildMovementParams({direction: 'in'}, [], now), {'order[id]': 'DESC', 'exists[inInventory]': true});
});

test('missing numbers show a dash instead of zero', () => {
  assert.equal(formatQuantity(null), MISSING_VALUE);
  assert.equal(formatQuantity(''), MISSING_VALUE);
  assert.equal(formatQuantity(0), '0');
  assert.equal(formatQuantity('1234,5'), '1.234,5');
});

test('each location shows its own type; "Padrão" is never a type (ui-products#79)', () => {
  const expected = {
    sales: ['Vendas', 'Vendas', 'info'],
    internal: ['Interno', 'Interno', 'brandSecondary'],
    consignment: ['Consignação', 'Consignação', 'brandSecondary'],
    damaged: ['Avariado', 'Avariado', 'danger'],
    fulfillment: ['Full (marketplace)', 'Full', 'warning'],
  };
  for (const [value, [label, shortLabel, tone]] of Object.entries(expected)) {
    const type = resolveInventoryType(value);
    assert.equal(type.label, label);
    assert.equal(type.shortLabel, shortLabel);
    assert.equal(type.tone, tone);
    assert.equal(isKnownInventoryType(value), true);
  }
  assert.notEqual(resolveInventoryType('sales').shortLabel, resolveInventoryType('fulfillment').shortLabel);
  for (const value of [null, undefined, '', 'default', 'warehouse', 'whatever']) {
    const type = resolveInventoryType(value);
    assert.equal(type.shortLabel, 'Sem tipo');
    assert.equal(type.dashed, true);
    assert.equal(isKnownInventoryType(value), false);
  }
  const labels = INVENTORY_TYPES.flatMap(type => [type.label, type.shortLabel]);
  assert.equal(labels.some(label => /Padrão/.test(label)), false);
  assert.deepEqual(INVENTORY_TYPE_FILTER_OPTIONS.map(option => option.label),
    ['Todos os tipos', 'Vendas', 'Interno', 'Consignação', 'Avariado', 'Full']);
});

test('"Padrão de entrada/saída" marks come from product defaults only', () => {
  assert.deepEqual(resolveInventoryDefaultMarks({in: 3, out: 1}).map(mark => mark.label),
    ['Padrão de entrada', 'Padrão de saída']);
  assert.deepEqual(resolveInventoryDefaultMarks({in: 0, out: 2}).map(mark => mark.label), ['Padrão de saída']);
  assert.deepEqual(resolveInventoryDefaultMarks({in: null, out: undefined}), []);
  assert.deepEqual(resolveInventoryDefaultMarks(undefined), []);
});

test('balance filters become server params', () => {
  assert.deepEqual(buildBalanceParams({inventoryId: 20}), {inventory: '/inventories/20', 'order[id]': 'ASC'});
  assert.deepEqual(
    buildBalanceParams({inventoryId: 20, belowMinimum: true, openSales: true, autoManage: true}),
    {inventory: '/inventories/20', 'order[id]': 'ASC', belowMinimum: 1, 'sales[gt]': 0, autoManageStock: true},
  );
  assert.equal(isBelowMinimum({available: 2, minimum: 3}), true);
  assert.equal(isBelowMinimum({available: 2, minimum: 0}), false);
  assert.equal(isBelowMinimum({available: null, minimum: 3}), false);
});

test('suggestion failures are errors, not an empty list', () => {
  assert.equal(resolveSuggestionError({error: 'Empresa não encontrada'}), 'Empresa não encontrada');
  assert.match(resolveSuggestionError({items: []}), /groups/);
  assert.match(resolveSuggestionError(null), /não devolveu/);
  assert.equal(resolveSuggestionError({groups: []}), null);
});

test('suggestion rows keep their supplier group and selection totals', () => {
  const rows = flattenSuggestionGroups([
    {key: '7', supplierName: 'Acme', totalProfit: 50, neededCount: 1, rows: [
      {productId: '1', needed: 4, unitCost: 2.5},
      {productId: '2', needed: 0, unitCost: 9},
    ]},
  ]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].groupFirst, true);
  assert.equal(rows[1].groupFirst, false);
  assert.equal(rows[1].supplierLabel, 'Acme');
  const summary = summarizeSelection(rows, new Set(['1', '2']));
  assert.deepEqual({count: summary.count, units: summary.units, cost: summary.cost}, {count: 1, units: 4, cost: 10});
});

test('main suggestion action names the open draft', () => {
  assert.equal(resolveSuggestionActionLabel([74545]), 'Atualizar pedido 74545 (rascunho)');
  assert.equal(resolveSuggestionActionLabel([1, 2]), 'Atualizar 2 pedidos (rascunho)');
  assert.equal(resolveSuggestionActionLabel(undefined), 'Criar pedido de compra');
});

test('stock texts come from global.t (store products, type stock) and fill placeholders', () => {
  const previous = global.t;
  const calls = [];
  global.t = {t: (store, type, key) => { calls.push([store, type, key]); return previous.t(store, type, key); }};
  try {
    assert.equal(stockText('updateDraftOne', {id: 7}), 'Atualizar pedido 7 (rascunho)');
    assert.deepEqual(calls[0], ['products', 'stock', 'updateDraftOne']);
    assert.equal(stockCountText(1, 'unitProduct', 'unitProducts'), '1 produto');
    assert.equal(stockCountText(1200, 'unitProduct', 'unitProducts'), '1.200 produtos');
    // A missing placeholder value keeps the placeholder instead of printing "undefined".
    assert.equal(stockText('removeFilter', {}), 'Remover filtro {name}');
  } finally {
    global.t = previous;
  }
});

test('labels are read when used, so they follow translations loaded after import', () => {
  const previous = global.t;
  try {
    global.t = undefined;
    assert.equal(resolveInventoryType('sales').label, 'typeSales');
    global.t = {t: (_store, _type, key) => (key === 'typeSales' ? 'Sales' : key)};
    assert.equal(resolveInventoryType('sales').label, 'Sales');
    assert.equal(INVENTORY_TYPE_FILTER_OPTIONS[1].label, 'Sales');
  } finally {
    global.t = previous;
  }
});

test('every pt-BR stock text is filled and accented text is kept', () => {
  for (const [key, text] of Object.entries(STOCK_TEXT_PT_BR)) {
    assert.ok(typeof text === 'string' && text.trim().length > 0, key);
  }
  assert.equal(STOCK_TEXT_PT_BR.movementTransfer, 'Transferência');
});

test('every stock text fits the 255-char translate column (longer texts are saved cut off)', () => {
  const tooLong = Object.entries(STOCK_TEXT_PT_BR).filter(([, text]) => text.length > 255).map(([key]) => key);
  assert.deepEqual(tooLong, []);
});

test('sales period dates show in pt-BR, never as ISO (Design/UX on ui-products#76)', () => {
  // A plain calendar date keeps its day in every timezone (no UTC midnight shift).
  assert.equal(formatDate('2026-11-26'), '26/11/2026');
  assert.equal(formatDate('2026-12-25'), '25/12/2026');
  assert.equal(formatDate(new Date(2026, 0, 5, 10, 30).toISOString()), '05/01/2026');
  assert.equal(formatDate(''), MISSING_VALUE);
  assert.equal(formatDate(null), MISSING_VALUE);
  assert.equal(formatDate('ontem'), 'ontem');
});
