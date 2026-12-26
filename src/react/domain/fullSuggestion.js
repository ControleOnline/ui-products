// "Sugestão do Full" (ui-products#77): pure helpers over GET /products/auto-manage/full-suggestion
// (api-platform-products#84). No React here, so node --test covers every rule.
// Every text comes from translations (store `products`, type `stock`, keys `full*`) and is read when shown,
// never at load time: translations can arrive after the rows (QA on ui-products#76/#77).
import { stockText, withStockText } from './stockText.js';

const toNumber = value => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number.parseFloat(String(value).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

const toCount = value => toNumber(value) ?? 0;

const formatCount = value => toCount(value).toLocaleString('pt-BR', { maximumFractionDigits: 3 });

/** A body without `items[]` or `totals` is an API problem, never an empty list. */
export const resolveFullSuggestionError = response => {
  if (!response || typeof response !== 'object') return stockText('fullErrorEmptyResponse');
  if (response.error) return String(response.error);
  if (!Array.isArray(response.items)) return stockText('fullErrorNoItems');
  if (!response.totals || typeof response.totals !== 'object') return stockText('fullErrorNoTotals');
  return null;
};

/**
 * Urgent = the Full (ERP balance) is below its minimum. The API has no "this week" field, so the
 * rule uses what it already returns (Design/UX decision on ui-products#77).
 */
export const isFullUrgent = row => row.fullMinimum > 0 && row.fullAvailable < row.fullMinimum;

const defineTextGetter = (row, prop, get) => {
  Object.defineProperty(row, prop, { enumerable: true, configurable: true, get });
};

/** "SKU CAN-01". */
export const formatSku = sku => stockText('fullSkuLabel', { sku });

/** "4 un". */
export const formatUnits = value => stockText('fullUnits', { quantity: formatCount(value) });

/** "5 un em 2 produtos". */
export const formatShipmentCount = ({ units, count }) => stockText('fullShipmentCount', {
  units: formatCount(units),
  count: formatCount(count),
  products: stockText(count === 1 ? 'fullProductOne' : 'fullProductMany'),
});

export const normalizeFullSuggestionRow = item => {
  const row = {
    key: `${item.product_id}-${item.full_product_inventory_id ?? item.full_inventory_id ?? ''}`,
    productId: item.product_id,
    apiProductName: String(item.product_name || '').trim(),
    sku: item.sku ? String(item.sku) : '',
    unity: item.unity || '',
    fullInventoryId: item.full_inventory_id ?? null,
    fullAvailable: toCount(item.full_available),
    fullExternalStock: toNumber(item.full_external_stock),
    fullMinimum: toCount(item.full_minimum),
    fullMaximum: toCount(item.full_maximum),
    fullUnitsSold: toCount(item.full_units_sold),
    mlSuggestion: toNumber(item.ml_suggestion),
    limitPct: toNumber(item.limit_pct),
    cap: toNumber(item.cap),
    commitment: toCount(item.commitment),
    ownAvailable: toCount(item.own_available),
    toSend: toCount(item.to_send),
    missing: toCount(item.missing),
  };
  row.urgent = isFullUrgent(row);
  row.rangeLabel = `${formatCount(row.fullMinimum)} / ${formatCount(row.fullMaximum)}`;
  // Texts are getters: they follow translations that arrive after the rows were loaded.
  defineTextGetter(row, 'productName', () => row.apiProductName || stockText('fullProductFallback', { id: row.productId }));
  // Desktop grid labels (DefaultTable cells show one field each).
  defineTextGetter(row, 'productLabel', () => (row.sku ? `${row.productName} · ${formatSku(row.sku)}` : row.productName));
  defineTextGetter(row, 'allowedLabel', () => {
    const rule = formatAllowedRule(row);
    return rule ? `${formatCount(row.commitment)} (${rule})` : formatCount(row.commitment);
  });
  return row;
};

export const normalizeFullSuggestion = response => ({
  rows: (response?.items || []).map(normalizeFullSuggestionRow),
  totals: {
    products: toCount(response?.totals?.products),
    mlSuggestion: toCount(response?.totals?.ml_suggestion),
    commitment: toCount(response?.totals?.commitment),
    toSend: toCount(response?.totals?.to_send),
    missing: toCount(response?.totals?.missing),
  },
  settings: {
    fullRestockPct: toNumber(response?.settings?.full_restock_pct),
    referenceDays: toNumber(response?.settings?.reference_days),
  },
});

/** Query string of the endpoint: `all=1` lists every Full product, not only those with a commitment. */
export const buildFullSuggestionParams = ({ companyId, onlyToSend }) => (
  onlyToSend ? { company: companyId } : { company: companyId, all: 1 }
);

const normalizeText = value => String(value || '')
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .toLowerCase();

export const FULL_SORT_OPTIONS = [
  withStockText({ value: 'toSend' }, { label: 'fullSortToSend' }),
  withStockText({ value: 'sold' }, { label: 'fullSortSold' }),
  withStockText({ value: 'name' }, { label: 'fullSortName' }),
];

const SORTERS = {
  toSend: (a, b) => b.toSend - a.toSend || b.commitment - a.commitment || b.fullUnitsSold - a.fullUnitsSold,
  sold: (a, b) => b.fullUnitsSold - a.fullUnitsSold || b.toSend - a.toSend,
  name: (a, b) => a.productName.localeCompare(b.productName, 'pt-BR'),
};

/** Search (name or SKU), urgency filter and sort; the summary keeps using the API totals. */
export const filterFullSuggestionRows = (rows, { search = '', urgentOnly = false, sort = 'toSend' } = {}) => {
  const term = normalizeText(search).trim();
  const filtered = rows.filter(row => {
    if (urgentOnly && !row.urgent) return false;
    if (!term) return true;
    return normalizeText(row.productName).includes(term) || normalizeText(row.sku).includes(term);
  });
  return [...filtered].sort(SORTERS[sort] || SORTERS.toSend);
};

/** "Falta 1 unidade na loja" / "Faltam 3 unidades na loja"; empty when nothing is missing. */
export const formatMissingNotice = missing => {
  const n = toCount(missing);
  if (n <= 0) return '';
  return stockText(n === 1 ? 'fullMissingOne' : 'fullMissingMany', { quantity: n.toLocaleString('pt-BR') });
};

/** "40% · teto 12" — why "A enviar" can be lower than what Mercado Livre suggests. */
export const formatAllowedRule = row => {
  const parts = [];
  if (row.limitPct !== null) parts.push(`${row.limitPct.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`);
  if (row.cap !== null && row.cap > 0) parts.push(stockText('fullCapRule', { cap: row.cap.toLocaleString('pt-BR') }));
  return parts.join(' · ');
};

/** Products that go in the shipment (to_send > 0) and the units total. */
export const buildShipmentList = rows => {
  const items = rows.filter(row => row.toSend > 0);
  return { items, units: items.reduce((sum, row) => sum + row.toSend, 0) };
};

/** Plain text of the shipment, for "Copiar lista" and the native share sheet. */
export const buildShipmentText = (rows, { companyName = '', date = new Date() } = {}) => {
  const { items, units } = buildShipmentList(rows);
  const pad = n => String(n).padStart(2, '0');
  const day = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
  const header = [`${stockText('fullShipmentTitle')}${companyName ? ` · ${companyName}` : ''} · ${day}`];
  const lines = items.map(row => `${formatUnits(row.toSend)} · ${row.productName}${row.sku ? ` (${formatSku(row.sku)})` : ''}`);
  const total = stockText('fullShipmentTotal', { count: formatShipmentCount({ units, count: items.length }) });
  return [...header, ...lines, total].join('\n');
};

const escapeHtml = value => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

/** Printable HTML of the shipment (web print window). Every value is escaped. */
export const buildShipmentHtml = (rows, { companyName = '', date = new Date() } = {}) => {
  const { items, units } = buildShipmentList(rows);
  const title = `${stockText('fullShipmentTitle')}${companyName ? ` · ${companyName}` : ''}`;
  const total = stockText('fullShipmentTotal', { count: formatShipmentCount({ units, count: items.length }) });
  const body = items.map(row => `<tr><td>${escapeHtml(row.productName)}</td><td>${escapeHtml(row.sku)}</td>`
    + `<td class="n">${escapeHtml(row.toSend.toLocaleString('pt-BR'))}</td><td class="c">☐</td></tr>`).join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>`
    + '<style>body{font-family:sans-serif;margin:24px}table{border-collapse:collapse;width:100%}'
    + 'th,td{border-bottom:1px solid silver;padding:6px;text-align:left}.n{text-align:right}.c{text-align:center}</style></head><body>'
    + `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(date.toLocaleDateString('pt-BR'))} · ${escapeHtml(stockText('fullShipmentRoute'))}</p>`
    + `<table><thead><tr><th>${escapeHtml(stockText('fullColProduct'))}</th><th>${escapeHtml(stockText('fullColSku'))}</th>`
    + `<th class="n">${escapeHtml(stockText('fullColToSend'))}</th><th class="c">${escapeHtml(stockText('fullColChecked'))}</th></tr></thead>`
    + `<tbody>${body}</tbody></table>`
    + `<p><strong>${escapeHtml(total)}</strong></p>`
    + '</body></html>';
};

/** Print/send only make sense with at least one product to send (Design/UX on ui-products#77). */
export const hasShipment = rows => buildShipmentList(Array.isArray(rows) ? rows : []).items.length > 0;

const countOrBlank = value => (toNumber(value) === null ? '' : formatCount(value));

/**
 * Desktop grid of the Sugestão do Full: { name, key (header text), align, text(row) }. Names are single
 * lowercase words and every cell is drawn from `text(row)` (see domain/stockColumns): with camelCase field
 * names DefaultTable showed "Product Label"/"To Send" headers and "-" in every cell (Design/UX on #77).
 */
export const FULL_GRID_COLUMNS = [
  { name: 'product', key: 'fullColProduct', align: 'left', text: row => row?.productLabel },
  { name: 'tosend', key: 'fullColToSend', align: 'right', text: row => countOrBlank(row?.toSend) },
  { name: 'infull', key: 'fullColInFull', align: 'right', text: row => countOrBlank(row?.fullAvailable) },
  { name: 'mlinfull', key: 'fullColMlInFull', align: 'right', text: row => countOrBlank(row?.fullExternalStock) },
  { name: 'range', key: 'fullColRange', align: 'right', text: row => row?.rangeLabel },
  { name: 'sold', key: 'fullColSold', align: 'right', text: row => countOrBlank(row?.fullUnitsSold) },
  { name: 'mlsuggests', key: 'fullColMlSuggests', align: 'right', text: row => countOrBlank(row?.mlSuggestion) },
  { name: 'allowed', key: 'fullColAllowed', align: 'right', text: row => row?.allowedLabel },
  { name: 'instore', key: 'fullColInStore', align: 'right', text: row => countOrBlank(row?.ownAvailable) },
];
