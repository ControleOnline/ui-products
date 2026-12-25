import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MISSING_VALUE,
  buildBalanceParams,
  buildMovementParams,
  flattenSuggestionGroups,
  formatQuantity,
  formatSignedQuantity,
  isBelowMinimum,
  resolveInventoryType,
  resolveMovementDirection,
  resolveMovementLocation,
  resolveMovementType,
  resolveSuggestionActionLabel,
  resolveSuggestionError,
  summarizeSelection,
} from '../../../react/domain/inventoryStock.js';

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

test('real location type labels, legacy values included', () => {
  assert.equal(resolveInventoryType('fulfillment').label, 'Full (marketplace)');
  assert.equal(resolveInventoryType('damaged').tone, 'danger');
  assert.equal(resolveInventoryType('default').label, 'Padrão');
  assert.equal(resolveInventoryType(null).label, 'Sem tipo');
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
