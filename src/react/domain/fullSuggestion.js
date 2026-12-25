// "Sugestão do Full" (ui-products#77): pure helpers over GET /products/auto-manage/full-suggestion
// (api-platform-products#84). No React here, so node --test covers every rule.

const toNumber = value => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number.parseFloat(String(value).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

const toCount = value => toNumber(value) ?? 0;

const formatCount = value => toCount(value).toLocaleString('pt-BR', { maximumFractionDigits: 3 });

/** A body without `items[]` or `totals` is an API problem, never an empty list. */
export const resolveFullSuggestionError = response => {
  if (!response || typeof response !== 'object') return 'Resposta vazia da API.';
  if (response.error) return String(response.error);
  if (!Array.isArray(response.items)) return 'A resposta não trouxe items[].';
  if (!response.totals || typeof response.totals !== 'object') return 'A resposta não trouxe totals.';
  return null;
};

/**
 * Urgent = the Full (ERP balance) is below its minimum. The API has no "this week" field, so the
 * rule uses what it already returns (Design/UX decision on ui-products#77).
 */
export const isFullUrgent = row => row.fullMinimum > 0 && row.fullAvailable < row.fullMinimum;

export const normalizeFullSuggestionRow = item => {
  const row = {
    key: `${item.product_id}-${item.full_product_inventory_id ?? item.full_inventory_id ?? ''}`,
    productId: item.product_id,
    productName: String(item.product_name || '').trim() || `Produto ${item.product_id}`,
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
  // Desktop grid labels (DefaultTable cells show one field each).
  row.productLabel = row.sku ? `${row.productName} · SKU ${row.sku}` : row.productName;
  row.rangeLabel = `${formatCount(row.fullMinimum)} / ${formatCount(row.fullMaximum)}`;
  const rule = formatAllowedRule(row);
  row.allowedLabel = rule ? `${formatCount(row.commitment)} (${rule})` : formatCount(row.commitment);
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
  { value: 'toSend', label: 'A enviar (maior primeiro)' },
  { value: 'sold', label: 'Vendas 30 dias' },
  { value: 'name', label: 'Nome do produto' },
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
  const units = n.toLocaleString('pt-BR');
  return n === 1 ? `Falta ${units} unidade na loja` : `Faltam ${units} unidades na loja`;
};

/** "40% · teto 12" — why "A enviar" can be lower than what Mercado Livre suggests. */
export const formatAllowedRule = row => {
  const parts = [];
  if (row.limitPct !== null) parts.push(`${row.limitPct.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`);
  if (row.cap !== null && row.cap > 0) parts.push(`teto ${row.cap.toLocaleString('pt-BR')}`);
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
  const header = [`Envio ao Full${companyName ? ` · ${companyName}` : ''} · ${day}`];
  const lines = items.map(row => `${row.toSend.toLocaleString('pt-BR')} un · ${row.productName}${row.sku ? ` (SKU ${row.sku})` : ''}`);
  return [...header, ...lines, `Total: ${units.toLocaleString('pt-BR')} un em ${items.length} ${items.length === 1 ? 'produto' : 'produtos'}`].join('\n');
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
  const title = `Envio ao Full${companyName ? ` · ${companyName}` : ''}`;
  const body = items.map(row => `<tr><td>${escapeHtml(row.productName)}</td><td>${escapeHtml(row.sku)}</td>`
    + `<td class="n">${escapeHtml(row.toSend.toLocaleString('pt-BR'))}</td><td class="c">☐</td></tr>`).join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>`
    + '<style>body{font-family:sans-serif;margin:24px}table{border-collapse:collapse;width:100%}'
    + 'th,td{border-bottom:1px solid #ccc;padding:6px;text-align:left}.n{text-align:right}.c{text-align:center}</style></head><body>'
    + `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(date.toLocaleDateString('pt-BR'))} · do estoque da loja para o Full</p>`
    + `<table><thead><tr><th>Produto</th><th>SKU</th><th class="n">A enviar</th><th class="c">Conferido</th></tr></thead><tbody>${body}</tbody></table>`
    + `<p><strong>Total: ${escapeHtml(units.toLocaleString('pt-BR'))} un em ${items.length} ${items.length === 1 ? 'produto' : 'produtos'}</strong></p>`
    + '</body></html>';
};
