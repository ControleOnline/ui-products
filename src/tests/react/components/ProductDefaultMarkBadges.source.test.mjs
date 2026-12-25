import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

// ui-products#79 (QA): the "Padrão de entrada/saída" marks of the product stock card use theme
// colors only and read their translated label at render time.
const here = dirname(fileURLToPath(import.meta.url));
const read = rel => readFileSync(resolve(here, '../../../react/components', rel), 'utf8');

const badges = read('stock/ProductDefaultMarkBadges.js');
const form = read('ProductStockForm.js');

test('default mark badges take colors from the theme palette, never hex', () => {
  assert.doesNotMatch(badges, /#[0-9A-Fa-f]{3,8}\b/);
  assert.match(badges, /tone: 'warning'/);
  assert.match(badges, /tone: 'info'/);
});

test('product stock form renders the shared badges and drops the hardcoded mark colors', () => {
  assert.match(form, /<ProductDefaultMarkBadges/);
  for (const hex of ['#FFF7ED', '#D97706', '#EFF6FF', '#2563EB']) {
    assert.equal(form.includes(hex), false, `${hex} still in ProductStockForm.js`);
  }
});

test('mark labels are not frozen at module load', () => {
  assert.doesNotMatch(form, /DEFAULT_(IN|OUT)_LABEL/);
  assert.match(badges, /\{mark\.label\}/);
});
