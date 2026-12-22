import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FILTERS,
  STATUS_META,
  belowMinimum,
  defaultFilter,
  filterRows,
  findForProduct,
  gapToWin,
  isStale,
  normalizeReport,
  shouldAlert,
  statusOf,
} from '../../../react/domain/mercadoLivreCompetition.js';

const payload = {
  summary: {competing: 2, sharing_first_place: 1, winning: 3, no_data: 1, total: 7},
  last_read_at: '2026-12-22T10:00:00+00:00',
  items: [
    {item_id: 'MLB1', product_id: 10, status: 'competing', our_price: 120, price_to_win: 100, minimum_price: 95},
    {item_id: 'MLB2', product_id: 11, status: 'competing', our_price: 50, price_to_win: 40, minimum_price: 45},
    {item_id: 'MLB3', product_id: 12, status: 'winning', our_price: 10, price_to_win: 10},
    {item_id: 'MLB4', product_id: 13, status: 'weird'},
  ],
};

test('every status has a label key, a filter key and a tone, and "all" is a filter', () => {
  Object.values(STATUS_META).forEach(meta => {
    assert.ok(meta.tone && meta.labelKey && meta.filterKey);
  });
  assert.deepEqual(FILTERS, ['competing', 'sharing_first_place', 'winning', 'no_data', 'all']);
});

test('an unknown or missing status is "sem dados", never "ganhando"', () => {
  assert.equal(statusOf({status: 'weird'}), 'no_data');
  assert.equal(statusOf({}), 'no_data');
  assert.equal(statusOf(null), 'no_data');
  assert.equal(statusOf({status: 'winning'}), 'winning');
});

test('normalizeReport keeps the API counts, completes missing ones and fixes unknown statuses', () => {
  const report = normalizeReport(payload);
  assert.equal(report.summary.competing, 2);
  assert.equal(report.summary.total, 7);
  assert.equal(report.items[3].status, 'no_data');
  assert.equal(report.lastReadAt, '2026-12-22T10:00:00+00:00');

  const empty = normalizeReport(null);
  assert.deepEqual(empty.items, []);
  assert.deepEqual(empty.summary, {total: 0, competing: 0, sharing_first_place: 0, winning: 0, no_data: 0});

  const counted = normalizeReport({items: payload.items});
  assert.equal(counted.summary.competing, 2);
  assert.equal(counted.summary.no_data, 1);
});

test('the screen opens on the losing listings, or on everything when none is losing', () => {
  assert.equal(defaultFilter({competing: 3}), 'competing');
  assert.equal(defaultFilter({competing: 0}), 'all');
  assert.equal(defaultFilter(null), 'all');
});

test('filterRows filters by status and "all" keeps every row', () => {
  const {items} = normalizeReport(payload);
  assert.deepEqual(filterRows(items, 'competing').map(item => item.item_id), ['MLB1', 'MLB2']);
  assert.deepEqual(filterRows(items, 'no_data').map(item => item.item_id), ['MLB4']);
  assert.equal(filterRows(items, 'all').length, 4);
  assert.equal(filterRows(items, 'banana').length, 4);
});

test('the products screen only warns when something is losing and the company alert is on', () => {
  assert.equal(shouldAlert({competing: 2}), true);
  assert.equal(shouldAlert({competing: 2}, true), true);
  assert.equal(shouldAlert({competing: 2}, false), false);
  assert.equal(shouldAlert({competing: 0}), false);
  assert.equal(shouldAlert(null), false);
});

test('gapToWin is only the distance while losing and with both prices known', () => {
  assert.deepEqual(gapToWin({status: 'competing', our_price: 120, price_to_win: 100}), {amount: 20, pct: 16.7});
  assert.equal(gapToWin({status: 'winning', our_price: 120, price_to_win: 100}), null);
  assert.equal(gapToWin({status: 'competing', our_price: 120}), null);
  assert.equal(gapToWin({status: 'competing', our_price: 'x', price_to_win: 100}), null);
});

test('winning would need selling below the minimum price', () => {
  const {items} = normalizeReport(payload);
  assert.equal(belowMinimum(items[0]), false);
  assert.equal(belowMinimum(items[1]), true);
  assert.equal(belowMinimum(items[2]), false);
  assert.equal(belowMinimum({status: 'competing', price_to_win: 40}), false, 'unknown minimum is not a warning');
});

test('a reading is stale after 36 hours or when it never happened', () => {
  const now = new Date('2026-12-22T12:00:00Z').getTime();
  assert.equal(isStale('2026-12-22T10:00:00Z', now), false);
  assert.equal(isStale('2026-12-20T10:00:00Z', now), true);
  assert.equal(isStale(null, now), true);
  assert.equal(isStale('not a date', now), true);
});

test('findForProduct matches the product id as number or text', () => {
  const {items} = normalizeReport(payload);
  assert.equal(findForProduct(items, '10').item_id, 'MLB1');
  assert.equal(findForProduct(items, 12).item_id, 'MLB3');
  assert.equal(findForProduct(items, 99), null);
  assert.equal(findForProduct(null, 1), null);
});
