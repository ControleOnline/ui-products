import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildPurchaseItems,
  buildSuggestionParams,
  isValidIsoDate,
  normalizeSuggestionGroups,
  resolveMarginBadge,
  resolveProductMargin,
} from '../../../react/domain/autoManage.js';

test('margin comes from the API or from price and current cost', () => {
  assert.equal(resolveProductMargin({profitMarginPct: 37.5}), 37.5);
  assert.equal(resolveProductMargin({price: 200, currentCost: 120}), 40);
  assert.equal(resolveProductMargin({price: 100}), null);
  assert.equal(resolveProductMargin({price: 0, currentCost: 10}), null);
});

test('margin badge levels', () => {
  assert.equal(resolveMarginBadge({price: 80, currentCost: 90}).level, 'loss');
  assert.equal(resolveMarginBadge({price: 100, currentCost: 90}).level, 'low');
  assert.equal(resolveMarginBadge({price: 200, currentCost: 100}).level, 'ok');
  assert.deepEqual(resolveMarginBadge({price: 10}), {level: 'none', label: 'sem custo', margin: null, estimated: false});
  const estimated = resolveMarginBadge({price: 100, currentCost: 50, currentCostEstimated: true});
  assert.equal(estimated.estimated, true);
  assert.equal(estimated.label, '50,0% (est.)');
  assert.equal(resolveMarginBadge({price: 100, currentCost: 50}).label, '50,0%');
});

test('suggestion params by period', () => {
  assert.deepEqual(buildSuggestionParams({companyId: 1, period: 'week'}), {company: 1, period: 'week'});
  assert.deepEqual(
    buildSuggestionParams({companyId: 1, period: 'custom', from: '2026-11-01', to: '2026-11-30', onlyNeeded: false}),
    {company: 1, period: 'custom', from: '2026-11-01', to: '2026-11-30', all: 1},
  );
  assert.equal(isValidIsoDate('2026-12-15'), true);
  assert.equal(isValidIsoDate('15/12/2026'), false);
});

test('groups normalized and purchase items preset supplier and cost', () => {
  const groups = normalizeSuggestionGroups({
    groups: [
      {supplier_id: 9, supplier_name: 'Distribuidora', total_profit: '300.5', rows: [
        {product_id: 1, product_name: 'A', needed: 4.2, unit_cost: 10, own_inventory_id: 3, supplier_id: 9, supplier_name: 'Distribuidora', total_profit: 300.5, sold_quantity: 12},
        {product_id: 2, product_name: 'B', needed: 0, supplier_id: 9, supplier_name: 'Distribuidora'},
      ]},
      {supplier_id: null, supplier_name: null, rows: []},
    ],
  });
  assert.equal(groups.length, 1);
  assert.equal(groups[0].neededCount, 1);
  assert.equal(groups[0].rows[0].needed, 5);
  const items = buildPurchaseItems(groups[0].rows);
  assert.equal(items.length, 1);
  assert.deepEqual(items[0].supplier, {id: '9', name: 'Distribuidora'});
  assert.equal(items[0].inInventoryId, '3');
  assert.equal(items[0].price, '10');
  assert.equal(items[0].suggestedQty, 5);
});
