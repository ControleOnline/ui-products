import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AUTO_PRICING_CONFIG_KEY,
  AUTO_PRICING_DEFAULTS,
  AUTO_PRICING_OVERRIDES_KEY,
  buildCostComposition,
  buildOverridesMap,
  computeBurnFloor,
  computeBurnTarget,
  computeMinimumPrice,
  computePromotionExample,
  countChanges,
  isOverridden,
  normalizeSettings,
  resolveCompanySettings,
  resolveEffectiveSettings,
  resolveFullBand,
  resolveProductOverride,
  setPath,
  unsetPath,
  validateSettings,
} from '../../../react/domain/mercadoLivreAutoPricing.js';
import {
  contrastRatio,
  parseColor,
  pickReadableOn,
  resolveCssColor,
  resolveScreenPalette,
  setCssVariableReader,
} from '../../../react/pages/MercadoLivreAutoPricingPage/palette.js';

test('defaults follow the 20/12 emergency rules', () => {
  const settings = resolveCompanySettings({});
  assert.equal(settings.enabled, true);
  assert.equal(settings.strategy, 'match');
  assert.equal(settings.ads.enabled, false);
  assert.equal(settings.ads.startBand, 'band2');
  assert.equal(settings.fullBurn.ceilingBelowCostPct, 5);
  assert.deepEqual(
    ['band1', 'band2', 'band3'].map(band => settings.fullBurn.bands[band].discountPct),
    [5, 10, 15],
  );
  assert.equal(settings.fullBurn.bands.band3.daily, true);
  assert.equal(settings.promotions.targetCoveragePct, 100);
  assert.equal(settings.promotions.preferExisting, true);
  assert.deepEqual(validateSettings(settings), {});
});

test('company config JSON overrides defaults and ignores unknown keys', () => {
  const settings = resolveCompanySettings({
    [AUTO_PRICING_CONFIG_KEY]: JSON.stringify({strategy: 'win', fullBurn: {ceilingBelowCostPct: 3}, junk: 1}),
  });
  assert.equal(settings.strategy, 'win');
  assert.equal(settings.fullBurn.ceilingBelowCostPct, 3);
  assert.equal(settings.fullBurn.bands.band1.discountPct, 5);
  assert.equal(settings.junk, undefined);
});

test('product inherits company values and keeps only its own overrides', () => {
  const configs = {
    [AUTO_PRICING_CONFIG_KEY]: {strategy: 'match'},
    [AUTO_PRICING_OVERRIDES_KEY]: JSON.stringify({12: {strategy: 'profit'}}),
  };
  const company = resolveCompanySettings(configs);
  const override = resolveProductOverride(configs, 12);
  const effective = resolveEffectiveSettings(company, override);
  assert.equal(effective.strategy, 'profit');
  assert.equal(effective.enabled, true);
  assert.equal(isOverridden(override, 'strategy'), true);
  assert.equal(isOverridden(override, 'enabled'), false);

  const withBand = setPath(override, 'fullBurn.bands.band2.discountPct', 12);
  assert.equal(resolveEffectiveSettings(company, withBand).fullBurn.bands.band2.discountPct, 12);
  const back = unsetPath(withBand, 'fullBurn.bands.band2.discountPct');
  assert.deepEqual(back, {strategy: 'profit'});

  assert.deepEqual(buildOverridesMap(configs, 12, {}), {});
  assert.deepEqual(buildOverridesMap(configs, 7, {enabled: false}), {12: {strategy: 'profit'}, 7: {enabled: false}});
});

test('countChanges counts changed fields', () => {
  const saved = resolveCompanySettings({});
  const draft = setPath(setPath(saved, 'strategy', 'win'), 'ads.enabled', true);
  assert.equal(countChanges(saved, saved), 0);
  assert.equal(countChanges(saved, draft), 2);
});

test('cost composition sums supplier, taxes, fees, shipping and packaging', () => {
  const listing = {
    lines: [
      {key: 'commission', amount: 12},
      {key: 'fixed_fee', amount: 6.5},
      {key: 'shipping', amount: 20},
      {key: 'packaging', amount: 1.5},
      {key: 'product_cost', amount: 50},
      {key: 'tax', amount: 10},
    ],
    total_costs: 100,
    cost_estimated: false,
    complete: true,
  };
  assert.deepEqual(buildCostComposition(listing), {
    supplier: 50, taxes: 10, fees: 18.5, shipping: 20, packaging: 1.5, total: 100, proven: true,
  });
  assert.equal(buildCostComposition({...listing, cost_estimated: true}).proven, false);
  assert.equal(buildCostComposition({lines: [{key: 'shipping', amount: null}]}).proven, false);
  assert.equal(buildCostComposition({}), null);
});

test('burn floor is total cost -5% only with proven cost', () => {
  const minimumPrice = computeMinimumPrice(100, 0);
  assert.equal(minimumPrice, 100);
  assert.equal(computeBurnFloor({totalCost: 100, costProven: true, ceilingBelowCostPct: 5, minimumPrice}), 95);
  assert.equal(computeBurnFloor({totalCost: 100, costProven: false, ceilingBelowCostPct: 5, minimumPrice}), 100);
  assert.equal(computeMinimumPrice(null, 10), null);
});

test('Full band comes from the proven age; no age means no band', () => {
  const {fullBurn} = AUTO_PRICING_DEFAULTS;
  assert.equal(resolveFullBand(fullBurn, {}), null);
  assert.equal(resolveFullBand(fullBurn, {ageDays: 10}).key, 'band1');
  assert.equal(resolveFullBand(fullBurn, {ageDays: 75}).key, 'band2');
  assert.equal(resolveFullBand(fullBurn, {ageDays: 150}).key, 'band3');
  assert.equal(resolveFullBand(fullBurn, {ageDays: 400}).key, 'band3');
  const now = new Date('2026-12-20T12:00:00Z');
  assert.equal(resolveFullBand(fullBurn, {entryDate: '2026-09-01', now}).key, 'band2');
});

test('burn target never goes below the floor', () => {
  const band = {discountPct: 15};
  assert.equal(computeBurnTarget({referencePrice: 200, band, floor: 95}), 170);
  assert.equal(computeBurnTarget({referencePrice: 100, band, floor: 95}), 95);
  assert.equal(computeBurnTarget({referencePrice: 100, band: null, floor: 95}), null);
});

test('promotion example raises the list price so list - discount = target', () => {
  assert.deepEqual(
    computePromotionExample({targetPrice: 90, currentPrice: 100, displayedDiscountPct: 10, raiseListPrice: true, raiseListPriceMaxPct: 15}),
    {listPrice: 100, discountPct: 10, finalPrice: 90},
  );
  const capped = computePromotionExample({targetPrice: 100, currentPrice: 100, displayedDiscountPct: 30, raiseListPrice: true, raiseListPriceMaxPct: 10});
  assert.equal(capped.listPrice, 110);
  assert.equal(capped.finalPrice, 100);
  assert.equal(capped.discountPct, 9.1);
});

test('validation catches inconsistent discounts and bands', () => {
  const settings = resolveCompanySettings({});
  const bad = setPath(setPath(settings, 'promotions.minDiscountPct', 40), 'fullBurn.bands.band3.discountPct', 2);
  const errors = validateSettings(bad);
  assert.ok(errors['promotions.maxDiscountPct']);
  assert.ok(errors['promotions.displayedDiscountPct']);
  assert.ok(errors['fullBurn.bands.band3.discountPct']);
});

test('normalizeSettings turns typed text back into numbers', () => {
  const normalized = normalizeSettings({minMarginPct: '7,5', promotions: {maxSimultaneous: '3'}, strategy: 'win'});
  assert.deepEqual(normalized, {minMarginPct: 7.5, promotions: {maxSimultaneous: 3}, strategy: 'win'});
  const invalid = normalizeSettings({...resolveCompanySettings({}), minMarginPct: 'abc'});
  assert.equal(invalid.minMarginPct, null);
  assert.ok(validateSettings(invalid).minMarginPct);
});

// QA re-review of ui-products#57 (visual): a company theme that leaves tokens `transparent` must not make the
// selected state, the Mercado Livre badge, the switch track or the card surface invisible.
test('screen palette treats transparent theme tokens as missing', () => {
  const palette = resolveScreenPalette(
    {
      primary: 'transparent',
      background: '#F4F7FA',
      surface: 'transparent',
      warning: 'transparent',
      border: 'transparent',
      buttonBackground: '#2563EB',
      buttonText: '#FFFFFF',
      cardBackground: '#FFFFFF',
      inputBorder: '#CBD5E1',
      switchOnTrack: '#2563EB',
      switchOffTrack: '#CBD5E1',
      switchOnThumb: '#FFFFFF',
    },
    {
      primary: 'transparent',
      background: '#F4F7FA',
      text: '#0F172A',
      textSecondary: '#64748B',
      border: '#F1F5F9',
      warning: '#E67E22',
      error: '#C10015',
      success: '#10B981',
      info: '#3B82F6',
      white: '#FFFFFF',
    },
  );
  assert.equal(palette.primary, '#2563EB');
  assert.equal(palette.surface, '#FFFFFF');
  assert.notEqual(palette.surface, palette.background);
  assert.equal(palette.badge, '#E67E22');
  assert.equal(palette.border, '#CBD5E1');
  assert.equal(palette.onPrimary, '#FFFFFF');
  assert.equal(palette.switchOnTrack, '#2563EB');
  assert.equal(palette.switchOffTrack, '#CBD5E1');
  assert.equal(palette.switchOnThumb, '#FFFFFF');
});

test('screen palette keeps usable theme tokens and the warning badge token', () => {
  const palette = resolveScreenPalette(
    { primary: '#1D4ED8', warning: '#FACC15', mercadoLivre: 'transparent', surface: '#FFFFFF', background: '#F8FAFC' },
    { primary: '#1D4ED8', background: '#F8FAFC', text: '#0F172A', border: '#E2E8F0', warning: '#E67E22', white: '#FFFFFF' },
  );
  assert.equal(palette.primary, '#1D4ED8');
  assert.equal(palette.badge, '#FACC15');
  assert.equal(palette.surface, '#FFFFFF');
});

// Dev tenant theme: `buttonText` is a darker shade of the primary (2.6:1). The selected item must fall back
// to a readable theme token (AA 4.5:1) instead of teal-on-teal.
test('screen palette picks a readable text color on the primary and on the badge', () => {
  const palette = resolveScreenPalette(
    { primary: 'rgb(0, 186, 177)', buttonText: 'rgb(0, 109, 104)', warning: '#F5C02E' },
    { background: '#F4F7FA', text: '#0F172A', white: '#FFFFFF' },
  );
  assert.equal(palette.onPrimary, '#0F172A');
  assert.ok(contrastRatio(palette.onPrimary, palette.primary) >= 4.5);
  assert.equal(palette.onBadge, '#0F172A');

  const blue = resolveScreenPalette({ primary: '#1D4ED8', buttonText: '#FFFFFF' }, { text: '#0F172A', white: '#FFFFFF' });
  assert.equal(blue.onPrimary, '#FFFFFF');
});

test('contrast helpers parse hex and rgb tokens and ignore unparsable ones', () => {
  assert.deepEqual(parseColor('#fff'), [255, 255, 255]);
  assert.deepEqual(parseColor('rgba(0, 186, 177, 0.5)'), [0, 186, 177]);
  assert.equal(parseColor('transparent'), null);
  assert.equal(Math.round(contrastRatio('#000000', '#FFFFFF')), 21);
  assert.equal(pickReadableOn('var(--primary)', '#123456', '#FFFFFF'), '#123456');
  assert.equal(pickReadableOn('#FFFFFF', '#EEEEEE', '#DDDDDD'), '#DDDDDD');
});

// Web theme store hands out `var(--co-theme-*)`; dev tenant: primary #00BAB1, buttonText #006D68 (2.6:1).
test('contrast resolves CSS theme variables before picking the readable text', () => {
  const vars = {'--co-theme-primary': '#00BAB1', '--co-theme-buttonText': '#006D68', '--co-theme-warning': '#F2C037'};
  setCssVariableReader(name => vars[name] || '');
  try {
    assert.equal(resolveCssColor('var(--co-theme-primary)'), '#00BAB1');
    assert.equal(resolveCssColor('var(--missing, var(--co-theme-warning))'), '#F2C037');
    assert.equal(resolveCssColor('var(--missing)'), 'var(--missing)');
    const colors = resolveScreenPalette(
      {primary: 'var(--co-theme-primary)', buttonText: 'var(--co-theme-buttonText)', warning: 'var(--co-theme-warning)'},
      {text: 'rgb(15, 23, 42)', white: 'rgb(255, 255, 255)'},
    );
    assert.equal(colors.primary, 'var(--co-theme-primary)');
    assert.equal(colors.onPrimary, 'rgb(15, 23, 42)');
    assert.ok(contrastRatio(colors.onPrimary, colors.primary) >= 4.5);
    assert.ok(contrastRatio(colors.onBadge, colors.badge) >= 4.5);
  } finally {
    setCssVariableReader();
  }
});

// Guard for the QA review of ui-products#57: screen texts come from translations and colors from the theme.
test('screen files have no hardcoded hex colors, white surfaces or Portuguese literals', async () => {
  const {readdirSync, readFileSync} = await import('node:fs');
  const {fileURLToPath} = await import('node:url');
  const dir = fileURLToPath(new URL('../../../react/pages/MercadoLivreAutoPricingPage/', import.meta.url));
  for (const file of readdirSync(dir).filter(name => name.endsWith('.js'))) {
    const code = readFileSync(dir + file, 'utf8')
      .split('\n')
      .filter(line => !/^\s*(\/\/|\*|\/\*)/.test(line))
      .join('\n');
    assert.doesNotMatch(code, /['"]#[0-9a-fA-F]{3,8}['"]/, `${file}: hex color`);
    assert.doesNotMatch(code, /(backgroundColor|borderColor):[^,}]*colors\.white/, `${file}: white surface`);
    assert.doesNotMatch(code, /[ãâáàçéêíóôõú]/, `${file}: Portuguese literal`);
    // The theme store exposes `colors`, not `theme`; reading `getters.theme` silently drops the company theme.
    assert.doesNotMatch(code, /getters\?\.(theme)|\.getters\.theme\b/, `${file}: nonexistent theme getter`);
  }
  const read = name => readFileSync(dir + name, 'utf8');
  assert.match(read('index.js'), /getters \|\| \{\}/, 'index.js: theme colors accessor');
  assert.match(read('index.js'), /currentCompany\?\.theme\?\.colors/, 'index.js: company theme merge');
  assert.match(read('styles.js'), /sidebar: \{[^}]*flexShrink: 0/, 'styles.js: fixed sidebar must not grow');
  assert.match(read('fields.js'), /thumbColor=/, 'fields.js: switch thumb color');
  assert.match(read('fields.js'), /trackColor=\{\{ true: colors\.switchOnTrack/, 'fields.js: switch track color');
});
