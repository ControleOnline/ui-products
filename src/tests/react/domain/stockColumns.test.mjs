import test from 'node:test';
import assert from 'node:assert/strict';

import { buildStockColumn, isStockColumnName, resolveStockCellText } from '../../../react/domain/stockColumns.js';

const Cell = () => null;

test('stock column names are single lowercase words (DefaultTable header rule)', () => {
  ['date', 'product', 'movement', 'location', 'quantity', 'supplier', 'profit', 'marks', 'external'].forEach(name => {
    assert.equal(isStockColumnName(name), true, name);
  });
  ['orderDate', 'movementType', 'supplierLabel', 'productName', 'totalProfit', 'defaultMarks', 'externalStock', 'order_date', ''].forEach(name => {
    assert.equal(isStockColumnName(name), false, name);
  });
});

test('buildStockColumn rejects camelCase names and missing cellText', () => {
  assert.throws(() => buildStockColumn({ name: 'orderDate', label: 'Data', cellText: () => '', cellComponent: Cell }), /single lowercase word/);
  assert.throws(() => buildStockColumn({ name: 'date', label: 'Data', cellComponent: Cell }), /cellText/);
});

test('buildStockColumn is read-only and carries the presentation formatter', () => {
  const column = buildStockColumn({ name: 'location', label: 'Local', cellText: row => row.place, cellComponent: Cell, align: 'right', color: 'var(--co-theme-text)' });
  assert.deepEqual(
    { name: column.name, label: column.label, align: column.align, sortable: column.sortable, filter: column.filter, editable: column.editable, cellColor: column.cellColor },
    { name: 'location', label: 'Local', align: 'right', sortable: false, filter: false, editable: false, cellColor: 'var(--co-theme-text)' },
  );
  assert.equal(column.cellComponent, Cell);
  assert.equal(resolveStockCellText(column, { place: 'Depósito' }), 'Depósito');
});

test('resolveStockCellText shows the em dash for empty values, not the store column fallback', () => {
  const column = buildStockColumn({ name: 'date', label: 'Data', cellText: row => row.date, cellComponent: Cell });
  assert.equal(resolveStockCellText(column, { date: '' }), '—');
  assert.equal(resolveStockCellText(column, {}), '—');
  assert.equal(resolveStockCellText(column, { date: 0 }), '0');
  assert.equal(resolveStockCellText(null, {}), '—');
});
