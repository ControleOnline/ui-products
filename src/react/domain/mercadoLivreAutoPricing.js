// Mercado Livre automatic pricing settings (ui-products#57, approved Design/UX prototype).
// Company defaults live in the company config `mercado-livre-auto-pricing` (JSON). Product overrides live in
// `mercado-livre-auto-pricing-overrides` as a map {productId: deep partial of the settings}, following the
// `product-packaging-overrides` convention read by MercadoLivreFeesService. A product field without override
// inherits the company value. The automation itself (api-platform-products#72, api-platform-integration#413)
// reads the same keys; this module only holds pure rules so the screen and tests share them.

export const AUTO_PRICING_CONFIG_KEY = 'mercado-livre-auto-pricing';
export const AUTO_PRICING_OVERRIDES_KEY = 'mercado-livre-auto-pricing-overrides';

export const STRATEGIES = ['win', 'match', 'profit'];
export const FULL_BANDS = ['band1', 'band2', 'band3'];
export const ADS_LEVELS = ['low', 'medium', 'high'];

// Initial company defaults = values of the manual emergency of 2026-12-20 described in ui-products#57
// comments: price automation on, strategy "match", every price is a minimum price, Full burn by age band
// (5% / 10% / 15% accumulated, 4-6 months lowers daily), burn ceiling = total cost -5%, promotions pilot on
// with 100% coverage using existing ML campaigns first, Mercado Livre Ads off by default and only from band 2.
export const AUTO_PRICING_DEFAULTS = Object.freeze({
  enabled: true,
  strategy: 'match',
  profitAbovePct: 5,
  outsideCatalog: {enabled: true, abovePct: 10, neverLower: true},
  minMarginPct: 0,
  promotions: {
    pilot: true,
    targetCoveragePct: 100,
    preferExisting: true,
    acceptCofunded: true,
    manualAsException: true,
    renewBeforeDays: 2,
    maxSimultaneous: 5,
    minDiscountPct: 5,
    maxDiscountPct: 30,
    displayedDiscountPct: 10,
    raiseListPrice: true,
    raiseListPriceMaxPct: 15,
  },
  fullBurn: {
    enabled: true,
    ceilingBelowCostPct: 5,
    dailyStepPct: 1,
    bands: {
      band1: {fromMonths: 0, toMonths: 2, discountPct: 5, daily: false},
      band2: {fromMonths: 2, toMonths: 4, discountPct: 10, daily: false},
      band3: {fromMonths: 4, toMonths: 6, discountPct: 15, daily: true},
    },
  },
  ads: {
    enabled: false,
    startBand: 'band2',
    monthlyCap: 0,
    bands: {
      band2: {level: 'medium', dailyBudget: 0},
      band3: {level: 'high', dailyBudget: 0},
    },
  },
  competition: {alertEnabled: true, autoAdjust: true},
});

const isPlainObject = value => !!value && typeof value === 'object' && !Array.isArray(value);

const clone = value => JSON.parse(JSON.stringify(value));

export const parseJsonObject = value => {
  if (isPlainObject(value)) return value;
  if (typeof value !== 'string' || value.trim() === '') return null;
  try {
    const parsed = JSON.parse(value);
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

/** Deep merge where `patch` wins; only keys known by `base` are kept, so stale keys never leak in. */
export const deepMerge = (base, patch) => {
  if (!isPlainObject(base)) return patch === undefined ? base : patch;
  const result = {};
  Object.keys(base).forEach(key => {
    const next = isPlainObject(patch) ? patch[key] : undefined;
    if (isPlainObject(base[key])) {
      result[key] = deepMerge(base[key], next);
    } else {
      result[key] = next === undefined || next === null ? base[key] : next;
    }
  });
  return result;
};

export const getPath = (object, path) =>
  String(path)
    .split('.')
    .reduce((current, key) => (isPlainObject(current) ? current[key] : undefined), object);

export const setPath = (object, path, value) => {
  const keys = String(path).split('.');
  const result = isPlainObject(object) ? clone(object) : {};
  let cursor = result;
  keys.slice(0, -1).forEach(key => {
    cursor[key] = isPlainObject(cursor[key]) ? cursor[key] : {};
    cursor = cursor[key];
  });
  cursor[keys[keys.length - 1]] = value;
  return result;
};

/** Removes `path` and prunes empty parents, so "Usar padrão" leaves no trace in the override. */
export const unsetPath = (object, path) => {
  if (!isPlainObject(object)) return {};
  const [head, ...rest] = String(path).split('.');
  const result = clone(object);
  if (rest.length === 0) {
    delete result[head];
    return result;
  }
  if (!isPlainObject(result[head])) return result;
  const child = unsetPath(result[head], rest.join('.'));
  if (Object.keys(child).length === 0) delete result[head];
  else result[head] = child;
  return result;
};

export const isOverridden = (override, path) => getPath(override, path) !== undefined;

export const resolveCompanySettings = configs =>
  deepMerge(clone(AUTO_PRICING_DEFAULTS), parseJsonObject(configs?.[AUTO_PRICING_CONFIG_KEY]) || {});

export const resolveOverridesMap = configs => parseJsonObject(configs?.[AUTO_PRICING_OVERRIDES_KEY]) || {};

export const resolveProductOverride = (configs, productId) => {
  const entry = resolveOverridesMap(configs)[String(productId)];
  return isPlainObject(entry) ? entry : {};
};

export const resolveEffectiveSettings = (companySettings, override) => deepMerge(companySettings, override || {});

/** Returns the overrides map with the product entry replaced (removed when empty). */
export const buildOverridesMap = (configs, productId, override) => {
  const map = clone(resolveOverridesMap(configs));
  if (isPlainObject(override) && Object.keys(override).length > 0) map[String(productId)] = override;
  else delete map[String(productId)];
  return map;
};

const leafPaths = (object, prefix = '') =>
  Object.keys(object || {}).flatMap(key => {
    const path = prefix ? `${prefix}.${key}` : key;
    return isPlainObject(object[key]) ? leafPaths(object[key], path) : [path];
  });

/** Number of fields that differ between two settings objects (drives "N alterações não salvas"). */
export const countChanges = (saved, draft) => {
  const paths = new Set([...leafPaths(saved), ...leafPaths(draft)]);
  return [...paths].filter(path => getPath(saved, path) !== getPath(draft, path)).length;
};

export const toNumber = value => {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  let text = String(value).replace(/R\$|%|\s/g, '');
  if (text.includes(',')) text = text.replace(/\./g, '').replace(',', '.');
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
};

const round2 = value => Math.round(value * 100) / 100;

/**
 * Total cost composition from a listing of GET /marketplace/integrations/mercadolivre/products/{id}/costs.
 * Cost = supplier + taxes + every fee + shipping + packaging (Luiz definition, ui-products#57). It is only
 * "proven" when the product cost is real (not estimated) and every line is known.
 */
export const buildCostComposition = listing => {
  const lines = Array.isArray(listing?.lines) ? listing.lines : [];
  const sum = keys =>
    lines.filter(line => keys.includes(line?.key)).reduce((total, line) => total + (toNumber(line.amount) || 0), 0);
  const missing = lines.some(line => toNumber(line?.amount) === null);
  if (lines.length === 0) return null;
  const parts = {
    supplier: round2(sum(['product_cost'])),
    taxes: round2(sum(['tax'])),
    fees: round2(sum(['commission', 'fixed_fee'])),
    shipping: round2(sum(['shipping'])),
    packaging: round2(sum(['packaging'])),
  };
  const total = toNumber(listing?.total_costs) ?? round2(Object.values(parts).reduce((a, b) => a + b, 0));
  return {...parts, total, proven: !listing?.cost_estimated && !missing && listing?.complete !== false};
};

/** Minimum price = total cost raised by the minimum margin. Never a fixed price. */
export const computeMinimumPrice = (totalCost, minMarginPct) => {
  const cost = toNumber(totalCost);
  if (cost === null || cost <= 0) return null;
  return round2(cost * (1 + (toNumber(minMarginPct) || 0) / 100));
};

/**
 * Lowest price the Full burn may reach: total cost minus the ceiling (default -5%). Without a proven total
 * cost the estimated cost cannot open the ceiling, so the known floor (minimum price) is kept.
 */
export const computeBurnFloor = ({totalCost, costProven, ceilingBelowCostPct, minimumPrice}) => {
  const cost = toNumber(totalCost);
  if (!costProven || cost === null || cost <= 0) return toNumber(minimumPrice);
  return round2(cost * (1 - (toNumber(ceilingBelowCostPct) || 0) / 100));
};

const MONTH_DAYS = 30;

/**
 * Age band of a product in Full. The age comes from the Full entry date (or ML age in days); without a proven
 * age no band is invented (returns null).
 */
export const resolveFullBand = (fullBurn, {entryDate, ageDays, now = new Date()} = {}) => {
  let days = toNumber(ageDays);
  if (days === null && entryDate) {
    const start = new Date(String(entryDate).replace(' ', 'T'));
    if (!Number.isNaN(start.getTime())) days = Math.floor((now.getTime() - start.getTime()) / 86400000);
  }
  if (days === null || days < 0) return null;
  const months = days / MONTH_DAYS;
  const bands = fullBurn?.bands || {};
  const key =
    FULL_BANDS.find(band => months >= toNumber(bands[band]?.fromMonths) && months < toNumber(bands[band]?.toMonths)) ||
    (months >= toNumber(bands.band3?.fromMonths) ? 'band3' : null);
  return key ? {key, days, ...bands[key]} : null;
};

/** Burn target of a Full product: reference price minus the accumulated band discount, never below the floor. */
export const computeBurnTarget = ({referencePrice, band, floor}) => {
  const price = toNumber(referencePrice);
  if (price === null || !band) return null;
  const target = round2(price * (1 - (toNumber(band.discountPct) || 0) / 100));
  const minimum = toNumber(floor);
  return minimum === null ? target : Math.max(target, minimum);
};

/**
 * Promotion example: list price raised so that list price - visible discount = target price, limited by
 * "subir o preço cheio até X%". When the cap is hit the visible discount shrinks.
 */
export const computePromotionExample = ({targetPrice, currentPrice, displayedDiscountPct, raiseListPrice, raiseListPriceMaxPct}) => {
  const target = toNumber(targetPrice);
  if (target === null || target <= 0) return null;
  const discount = Math.min(Math.max(toNumber(displayedDiscountPct) || 0, 0), 95);
  let listPrice = round2(target / (1 - discount / 100));
  const current = toNumber(currentPrice);
  if (current !== null && current > 0) {
    const cap = raiseListPrice ? current * (1 + (toNumber(raiseListPriceMaxPct) || 0) / 100) : current;
    listPrice = round2(Math.min(listPrice, Math.max(cap, target)));
  }
  const discountPct = listPrice > 0 ? Math.round((1 - target / listPrice) * 1000) / 10 : 0;
  return {listPrice, discountPct, finalPrice: target};
};

const pct = value => {
  const number = toNumber(value);
  return number !== null && number >= 0 && number <= 100;
};

/** Field errors keyed by settings path; empty object = valid. Messages in pt-BR for the screen. */
export const validateSettings = settings => {
  const errors = {};
  const check = (path, ok, message) => {
    if (!ok) errors[path] = message;
  };
  const p = settings?.promotions || {};
  const burn = settings?.fullBurn || {};
  check('profitAbovePct', pct(settings?.profitAbovePct), 'Use um percentual entre 0 e 100.');
  check('outsideCatalog.abovePct', pct(settings?.outsideCatalog?.abovePct), 'Use um percentual entre 0 e 100.');
  check('minMarginPct', pct(settings?.minMarginPct), 'Use um percentual entre 0 e 100.');
  check('promotions.targetCoveragePct', pct(p.targetCoveragePct), 'Use um percentual entre 0 e 100.');
  check('promotions.minDiscountPct', pct(p.minDiscountPct), 'Use um percentual entre 0 e 100.');
  check('promotions.maxDiscountPct', pct(p.maxDiscountPct), 'Use um percentual entre 0 e 100.');
  check('promotions.raiseListPriceMaxPct', pct(p.raiseListPriceMaxPct), 'Use um percentual entre 0 e 100.');
  check('promotions.maxSimultaneous', (toNumber(p.maxSimultaneous) || 0) >= 1, 'Informe pelo menos 1 promoção.');
  check('promotions.renewBeforeDays', (toNumber(p.renewBeforeDays) ?? -1) >= 0, 'Informe os dias (0 ou mais).');
  if (toNumber(p.minDiscountPct) > toNumber(p.maxDiscountPct)) {
    errors['promotions.maxDiscountPct'] = 'O desconto máximo precisa ser maior ou igual ao mínimo.';
  }
  const shown = toNumber(p.displayedDiscountPct);
  check(
    'promotions.displayedDiscountPct',
    shown !== null && shown >= toNumber(p.minDiscountPct) && shown <= toNumber(p.maxDiscountPct),
    'O desconto exibido precisa ficar entre o mínimo e o máximo.',
  );
  check('fullBurn.ceilingBelowCostPct', pct(burn.ceilingBelowCostPct), 'Use um percentual entre 0 e 100.');
  check('fullBurn.dailyStepPct', pct(burn.dailyStepPct), 'Use um percentual entre 0 e 100.');
  let previous = -1;
  FULL_BANDS.forEach(band => {
    const value = toNumber(burn.bands?.[band]?.discountPct);
    const path = `fullBurn.bands.${band}.discountPct`;
    check(path, pct(value), 'Use um percentual entre 0 e 100.');
    if (!errors[path] && value < previous) errors[path] = 'O desconto acumulado não pode ser menor que o da faixa anterior.';
    previous = value ?? previous;
  });
  ['band2', 'band3'].forEach(band => {
    check(`ads.bands.${band}.dailyBudget`, (toNumber(settings?.ads?.bands?.[band]?.dailyBudget) ?? -1) >= 0, 'Informe um valor (0 ou mais).');
  });
  check('ads.monthlyCap', (toNumber(settings?.ads?.monthlyCap) ?? -1) >= 0, 'Informe um valor (0 ou mais).');
  return errors;
};

/**
 * Normalizes numeric text typed in the form back to numbers before saving. Invalid or empty text becomes null
 * so validateSettings flags the field instead of silently saving the default.
 */
export const normalizeSettings = settings => {
  const walk = (base, value) => {
    if (isPlainObject(base)) {
      const result = {};
      Object.keys(value || {}).forEach(key => {
        result[key] = walk(base?.[key], value[key]);
      });
      return result;
    }
    if (typeof base === 'number') return toNumber(value);
    return value;
  };
  return walk(AUTO_PRICING_DEFAULTS, settings);
};
