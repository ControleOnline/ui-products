// Stock screens (ui-products#76): pure helpers shared by the movement history, balances,
// purchase suggestions and locations pages. No React here, so node --test covers them.

import { stockText, withStockText } from './stockText.js';

export const MISSING_VALUE = '—';

const toNumber = value => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number.parseFloat(String(value).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

/** Number in pt-BR; a missing value is shown as "—", never as an invented 0. */
export const formatQuantity = value => {
  const n = toNumber(value);
  return n === null
    ? MISSING_VALUE
    : n.toLocaleString('pt-BR', {minimumFractionDigits: 0, maximumFractionDigits: 3});
};

export const formatMoney = value => {
  const n = toNumber(value);
  return (n ?? 0).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
};

export const formatDateTime = iso => {
  if (!iso) return MISSING_VALUE;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return MISSING_VALUE;
  const pad = n => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/**
 * Calendar date in pt-BR (dd/mm/aaaa). A plain "aaaa-mm-dd" is read as a local date — `new Date('2026-11-26')`
 * is UTC midnight and would show the previous day west of Greenwich. Unparseable values come back unchanged.
 */
export const formatDate = value => {
  if (!value) return MISSING_VALUE;
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value).trim());
  if (plain) return `${plain[3]}/${plain[2]}/${plain[1]}`;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = n => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
};

export const toIri = value => (typeof value === 'string' ? value : value?.['@id'] || null);

export const iriToId = value => {
  if (value && typeof value === 'object' && value.id != null) return String(value.id);
  const iri = toIri(value);
  if (!iri) return null;
  const match = String(iri).match(/\/(\d+)(?:\?.*)?$/);
  return match ? match[1] : null;
};

/* ─── Locations ─────────────────────────────────────────────────────── */

// The only map of location types (ui-products#79), used by the locations list, the location detail
// and the location form. Values follow the inventory.type enum. `label` is the full name shown in the
// form; `shortLabel` is the badge text in lists. Tones are theme tokens only (no marketplace colors).
// Texts are translation getters (store products, type stock), read when the screen renders.
export const INVENTORY_TYPES = [
  withStockText({value: 'sales', icon: 'cart-outline', tone: 'info'},
    {label: 'typeSales', shortLabel: 'typeSales', help: 'typeSalesHelp'}),
  withStockText({value: 'internal', icon: 'home-outline', tone: 'brandSecondary'},
    {label: 'typeInternal', shortLabel: 'typeInternal', help: 'typeInternalHelp'}),
  withStockText({value: 'consignment', icon: 'swap-horizontal', tone: 'brandSecondary'},
    {label: 'typeConsignment', shortLabel: 'typeConsignment', help: 'typeConsignmentHelp'}),
  withStockText({value: 'damaged', icon: 'alert-circle-outline', tone: 'danger'},
    {label: 'typeDamaged', shortLabel: 'typeDamaged', help: 'typeDamagedHelp'}),
  // Marketplace warehouse (Mercado Livre Full): only informative, never counted as own stock (ui-products#42).
  withStockText({value: 'fulfillment', icon: 'truck-fast-outline', tone: 'warning'},
    {label: 'typeFulfillment', shortLabel: 'typeFulfillmentShort', help: 'typeFulfillmentHelp'}),
];

// "Padrão" is not a location type (ui-products#79). Empty, unknown and legacy values
// ("default"/"warehouse") all read as "Sem tipo" with a dashed badge until the user picks a real type.
export const UNTYPED_INVENTORY = Object.freeze(withStockText(
  {value: '', icon: 'minus', tone: 'neutral', dashed: true, untyped: true},
  {label: 'typeNone', shortLabel: 'typeNone'},
));

export const resolveInventoryType = type =>
  INVENTORY_TYPES.find(option => option.value === type) || UNTYPED_INVENTORY;

export const isKnownInventoryType = type => INVENTORY_TYPES.some(option => option.value === type);

export const INVENTORY_TYPE_FILTER_OPTIONS = [
  withStockText({value: ''}, {label: 'allTypes'}),
  ...INVENTORY_TYPES.map(option => ({value: option.value, get label() { return option.shortLabel; }})),
];

// "Padrão" only as a mark of a location that is some product's default entry/exit location
// (product.defaultInInventory / product.defaultOutInventory), never as a type.
export const INVENTORY_DEFAULT_MARKS = [
  withStockText({key: 'in', productField: 'defaultInInventory'}, {label: 'defaultInMark'}),
  withStockText({key: 'out', productField: 'defaultOutInventory'}, {label: 'defaultOutMark'}),
];

/**
 * Marks of one location from the number of products that use it as default entry/exit location.
 * `counts` is {in, out}; undefined/null counts (not loaded or failed) give no mark.
 */
export const resolveInventoryDefaultMarks = counts =>
  INVENTORY_DEFAULT_MARKS.filter(mark => Number(counts?.[mark.key]) > 0);

export const isFulfillmentInventory = inventory => inventory?.type === 'fulfillment';

/* ─── Movement history ──────────────────────────────────────────────── */

export const MOVEMENT_TYPES = {
  sale: withStockText({tone: 'info'}, {label: 'movementSale'}),
  purchase: withStockText({tone: 'success'}, {label: 'movementPurchase'}),
  estimatedPurchase: withStockText({tone: 'success', dashed: true}, {label: 'movementEstimatedPurchase'}),
  transfer: withStockText({tone: 'brand'}, {label: 'movementTransfer'}),
  loss: withStockText({tone: 'danger'}, {label: 'movementLoss'}),
  unknown: {label: MISSING_VALUE, tone: 'neutral'},
};

export const MOVEMENT_TYPE_FILTER_OPTIONS = [
  withStockText({value: ''}, {label: 'allMovementTypes'}),
  withStockText({value: 'sale'}, {label: 'movementSale'}),
  withStockText({value: 'purchase'}, {label: 'movementPurchase'}),
  withStockText({value: 'transfer'}, {label: 'movementTransfer'}),
  withStockText({value: 'loss'}, {label: 'movementLoss'}),
];

const ESTIMATED_PURCHASE_APP = 'EstimatedPurchase';

/**
 * Type of a movement comes from the order type (never from a missing inventory side):
 * sale → Venda, purchase → Compra (app EstimatedPurchase → Compra estimada), transfer, loss.
 */
export const resolveMovementType = order => {
  const orderType = String(order?.orderType || '').toLowerCase();
  if (orderType === 'purchase') {
    return order?.app === ESTIMATED_PURCHASE_APP ? 'estimatedPurchase' : 'purchase';
  }
  if (orderType === 'sale' || orderType === 'transfer' || orderType === 'loss') return orderType;
  return 'unknown';
};

/**
 * Direction of the movement for the location being looked at: "in" (+) when the stock enters it,
 * "out" (−) when it leaves it. Without a location filter, a row with both sides is a transfer (↔).
 */
export const resolveMovementDirection = (item, inventoryId = null) => {
  const inId = iriToId(item?.inInventory);
  const outId = iriToId(item?.outInventory);
  if (inventoryId) {
    const target = String(inventoryId);
    if (inId === target && outId !== target) return 'in';
    if (outId === target && inId !== target) return 'out';
  }
  if (inId && outId) return 'both';
  if (inId) return 'in';
  if (outId) return 'out';
  return 'none';
};

export const formatSignedQuantity = (quantity, direction) => {
  const text = formatQuantity(quantity);
  if (text === MISSING_VALUE) return text;
  if (direction === 'in') return `+${text}`;
  if (direction === 'out') return `−${text}`;
  if (direction === 'both') return `↔ ${text}`;
  return text;
};

/** "Origem → Destino" for transfers, otherwise the single location name. */
export const resolveMovementLocation = (item, inventoryNames = {}) => {
  const nameOf = side => {
    if (!side) return null;
    if (typeof side === 'object' && side.inventory) return side.inventory;
    const id = iriToId(side);
    return id ? inventoryNames[id] || stockText('locationFallback', {id}) : null;
  };
  const inName = nameOf(item?.inInventory);
  const outName = nameOf(item?.outInventory);
  if (inName && outName) return `${outName} → ${inName}`;
  return inName || outName || MISSING_VALUE;
};

export const resolveProductName = product => {
  if (product && typeof product === 'object') {
    return product.product || product.name || (product.id ? stockText('productFallback', {id: product.id}) : MISSING_VALUE);
  }
  const id = iriToId(product);
  return id ? stockText('productFallback', {id}) : MISSING_VALUE;
};

const PERIOD_DAYS = {'7d': 7, '30d': 30, '90d': 90};

export const MOVEMENT_PERIOD_OPTIONS = [
  withStockText({value: ''}, {label: 'periodAll'}),
  withStockText({value: '7d'}, {label: 'periodLast7'}),
  withStockText({value: '30d'}, {label: 'periodLast30'}),
  withStockText({value: '90d'}, {label: 'periodLast90'}),
];

const pad2 = n => String(n).padStart(2, '0');
const isoDay = date => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

/**
 * Server-side query of GET /order_products (api-platform-orders#77): one paginated request,
 * newest first. Filters: location (in or out), direction, order type, period. Without a chosen
 * location the query still lists only stock movements: entry or exit in any company location.
 */
export const buildMovementParams = (
  {inventoryId = '', direction = '', orderType = '', period = ''} = {},
  companyInventoryIds = [],
  now = new Date(),
) => {
  const params = {'order[id]': 'DESC'};
  const ids = inventoryId ? [String(inventoryId)] : companyInventoryIds.map(String).filter(Boolean);
  const list = ids.join(',');
  if (direction === 'in') {
    if (list) params.inInventory = list; else params['exists[inInventory]'] = true;
  } else if (direction === 'out') {
    if (list) params.outInventory = list; else params['exists[outInventory]'] = true;
  } else if (list) {
    params.inventory = list;
  } else {
    params['exists[inInventory]'] = true;
  }
  if (orderType) params.orderType = orderType;
  const days = PERIOD_DAYS[period];
  if (days) {
    const start = new Date(now.getTime() - (days - 1) * 86400000);
    params['order.orderDate[after]'] = isoDay(start);
  }
  return params;
};

export const MOVEMENT_DIRECTION_OPTIONS = [
  withStockText({value: ''}, {label: 'directionAll'}),
  withStockText({value: 'in'}, {label: 'directionIn'}),
  withStockText({value: 'out'}, {label: 'directionOut'}),
];

/* ─── Balances ──────────────────────────────────────────────────────── */

export const isBelowMinimum = row => {
  const minimum = toNumber(row?.minimum);
  const available = toNumber(row?.available);
  return minimum !== null && minimum > 0 && available !== null && available <= minimum;
};

/**
 * GET /product_inventories?inventory=… with the toggles of the filter bar. "Abaixo do mínimo" and
 * "Com vendas em aberto" are server filters (belowMinimum, sales[gt]) from api-platform-products#89.
 */
export const buildBalanceParams = ({inventoryId, belowMinimum = false, openSales = false, autoManage = false} = {}) => {
  const params = {inventory: `/inventories/${inventoryId}`, 'order[id]': 'ASC'};
  if (belowMinimum) params.belowMinimum = 1;
  if (openSales) params['sales[gt]'] = 0;
  if (autoManage) params.autoManageStock = true;
  return params;
};

/* ─── Purchase suggestions ─────────────────────────────────────────── */

/** The API answers {error} or a body without groups when it fails: never show that as "nothing to buy". */
export const resolveSuggestionError = response => {
  if (!response || typeof response !== 'object') return stockText('suggestionNoData');
  if (response.error) return String(response.error);
  if (response['hydra:description']) return String(response['hydra:description']);
  if (!Array.isArray(response.groups)) return stockText('suggestionNoGroups');
  return null;
};

/** Flat rows for the table, each one carrying its supplier group summary; the first row opens the group. */
export const flattenSuggestionGroups = groups =>
  (Array.isArray(groups) ? groups : []).flatMap(group =>
    group.rows.map((row, index) => ({
      ...row,
      supplierKey: group.key,
      supplierLabel: group.supplierName,
      groupFirst: index === 0,
      groupSize: group.rows.length,
      groupProfit: group.totalProfit,
      groupNeeded: group.neededCount,
    })),
  );

export const summarizeSelection = (rows, selectedIds) => {
  const chosen = (Array.isArray(rows) ? rows : []).filter(row => row.needed > 0 && selectedIds.has(row.productId));
  return {
    rows: chosen,
    count: chosen.length,
    units: chosen.reduce((sum, row) => sum + (row.needed || 0), 0),
    cost: chosen.reduce((sum, row) => sum + (row.needed || 0) * (row.unitCost || 0), 0),
  };
};

/** Label of the main action: rebuild the open draft when there is one, otherwise create it. */
export const resolveSuggestionActionLabel = drafts => {
  const ids = (Array.isArray(drafts) ? drafts : []).map(id => String(id)).filter(Boolean);
  if (ids.length === 1) return stockText('updateDraftOne', {id: ids[0]});
  if (ids.length > 1) return stockText('updateDraftMany', {count: ids.length});
  return stockText('createPurchaseOrder');
};
