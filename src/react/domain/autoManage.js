// Stock/price auto management helpers (ControleOnline/api-platform-products#27, ui-products#42).
// Pure functions: the screens only render what these return.

import { stockText } from './stockText.js';

export const MIN_MARGIN_PCT = 20;

const toNumber = value => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number.parseFloat(String(value).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

/** Margin on the sale price, from the API (profitMarginPct) or price × currentCost. */
export const resolveProductMargin = product => {
  const fromApi = toNumber(product?.profitMarginPct);
  if (fromApi !== null) return fromApi;
  const price = toNumber(product?.price);
  const cost = toNumber(product?.currentCost);
  if (!price || price <= 0 || !cost || cost <= 0) return null;
  return Math.round(((price - cost) / price) * 1000) / 10;
};

/** True when the API says the current cost is only an estimate (api-platform-products#48). */
export const isEstimatedCost = product =>
  product?.currentCostEstimated === true || product?.currentCostEstimated === 1 || product?.currentCostEstimated === '1';

/**
 * level: loss (red) | low (orange, below the minimum margin) | ok (green) | none (no cost).
 * estimated: the margin uses an estimated cost; the label gets " (est.)".
 */
export const resolveMarginBadge = (product, minMarginPct = MIN_MARGIN_PCT) => {
  const margin = resolveProductMargin(product);
  if (margin === null) return {level: 'none', label: 'sem custo', margin: null, estimated: false};
  const level = margin < 0 ? 'loss' : margin < minMarginPct ? 'low' : 'ok';
  const estimated = isEstimatedCost(product);
  return {
    level,
    margin,
    estimated,
    label: `${margin.toLocaleString('pt-BR', {minimumFractionDigits: 1, maximumFractionDigits: 1})}%${estimated ? ' (est.)' : ''}`,
  };
};

export const MARGIN_COLORS = {
  loss: {text: '#B91C1C', background: '#FEE2E2'},
  low: {text: '#9A3412', background: '#FFEDD5'},
  ok: {text: '#166534', background: '#DCFCE7'},
  none: {text: '#475569', background: '#F1F5F9'},
};

const pad = n => String(n).padStart(2, '0');
export const toIsoDate = date =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Query params of the purchase suggestion: week | month | custom (from/to as YYYY-MM-DD). */
export const buildSuggestionParams = ({companyId, period = 'month', from, to, onlyNeeded = true}) => {
  const params = {company: companyId, period};
  if (period === 'custom') {
    if (from) params.from = from;
    if (to) params.to = to;
  }
  if (!onlyNeeded) params.all = 1;
  return params;
};

export const isValidIsoDate = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) &&
  !Number.isNaN(new Date(`${value}T00:00:00`).getTime());

/**
 * Normalizes the API groups (already ranked by total profit) for the screen; rows keep the
 * fields the purchase form needs.
 */
export const normalizeSuggestionGroups = response => {
  const groups = Array.isArray(response?.groups) ? response.groups : [];
  return groups
    .map(group => {
      const rows = (Array.isArray(group?.rows) ? group.rows : []).map(row => ({
        id: String(row.product_id),
        productId: String(row.product_id),
        productName: row.product_name || `#${row.product_id}`,
        productType: row.type || null,
        sku: row.sku || '',
        unity: row.unity || '',
        sold: toNumber(row.sold_quantity) || 0,
        totalProfit: toNumber(row.total_profit) || 0,
        marginPct: toNumber(row.margin_pct),
        unitCost: toNumber(row.unit_cost),
        costEstimated: row.cost_estimated === true,
        stock: toNumber(row.stock) || 0,
        minimum: toNumber(row.minimum) || 0,
        maximum: toNumber(row.maximum) || 0,
        needed: Math.max(0, Math.ceil(toNumber(row.needed) || 0)),
        fullStock: toNumber(row.full_stock),
        fullCommitment: toNumber(row.full_commitment) || 0,
        inInventoryId: row.own_inventory_id ? String(row.own_inventory_id) : null,
        supplierId: row.supplier_id ? String(row.supplier_id) : null,
        supplierName: row.supplier_name || null,
      }));
      return {
        key: group?.supplier_id ? String(group.supplier_id) : 'none',
        supplierId: group?.supplier_id ? String(group.supplier_id) : null,
        supplierName: group?.supplier_name || stockText('noSupplier'),
        totalProfit: toNumber(group?.total_profit) || 0,
        neededCount: rows.filter(r => r.needed > 0).length,
        rows,
      };
    })
    .filter(group => group.rows.length > 0);
};

/** Items for PurchaseFormPage: only rows with something to buy, supplier and cost preset. */
export const buildPurchaseItems = rows =>
  rows
    .filter(row => row.needed > 0)
    .map(row => ({
      piId: null,
      productId: row.productId,
      productName: row.productName,
      productType: row.productType,
      suggestedQty: row.needed,
      inInventoryId: row.inInventoryId,
      inInventoryName: null,
      supplier: row.supplierId ? {id: row.supplierId, name: row.supplierName} : null,
      price: row.unitCost ? String(row.unitCost) : undefined,
    }));
