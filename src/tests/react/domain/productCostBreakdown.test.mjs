import test from 'node:test';
import assert from 'node:assert/strict';

import {buildCostRows, listingLabel, marginLevel, toNumber} from '../../../react/domain/productCostBreakdown.js';

const listing = {
  item: 'MLB1',
  listing_type_name: 'Clássico',
  logistic_type: 'fulfillment',
  price: 59.9,
  cost_estimated: true,
  lines: [
    {key: 'commission', amount: 7.19, pct: 12, source: 'mercadolivre'},
    {key: 'fixed_fee', amount: 0, pct: null, source: 'mercadolivre'},
    {key: 'shipping', amount: null, pct: null, source: 'mercadolivre'},
    {key: 'packaging', amount: 0.5, pct: null, source: 'product'},
    {key: 'product_cost', amount: 29.95, pct: null, source: 'estimated_half_price'},
  ],
};

test('rows carry the estimated flag and missing values', () => {
  const rows = buildCostRows(listing);
  assert.equal(rows.length, 5);
  assert.equal(rows[0].label, 'commission');
  assert.match(rows[0].detail, /12,0%/);
  assert.equal(rows[2].value, '—');
  assert.equal(rows[2].missing, true);
  assert.equal(rows[3].detail, 'packagingOwn');
  assert.equal(rows[4].estimated, true);
  assert.equal(rows[4].detail, 'costEstimated');
  assert.deepEqual(buildCostRows(null), []);
});

test('listing label and margin level', () => {
  assert.match(listingLabel(listing), /^MLB1 · Clássico · logisticFull · R\$/);
  assert.equal(listingLabel({item: null}), 'noListing');
  assert.equal(marginLevel(-1), 'loss');
  assert.equal(marginLevel(10), 'low');
  assert.equal(marginLevel(25), 'ok');
  assert.equal(marginLevel(null), 'none');
  assert.equal(toNumber('1,5'), 1.5);
});
