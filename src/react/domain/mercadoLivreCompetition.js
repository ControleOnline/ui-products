// "Perdendo para concorrência" of the Mercado Livre catalog listings (ui-products#55). Pure helpers shared by
// the screen, the products banner and the tests. The data comes from
// GET /marketplace/integrations/mercadolivre/competition (api-platform-integration#413): the ERP never decides
// "winning" on its own, a listing without a reading is "no_data".

export const COMPETITION_ENDPOINT = '/marketplace/integrations/mercadolivre/competition';
export const COMPETITION_SYNC_ENDPOINT = '/marketplace/integrations/mercadolivre/competition/sync';

export const STATUS_ORDER = ['competing', 'sharing_first_place', 'winning', 'no_data'];
export const FILTERS = [...STATUS_ORDER, 'all'];

// tone: theme token used by the screen; labelKey/filterKey: translation keys (store products, type competition).
export const STATUS_META = Object.freeze({
  competing: {tone: 'error', labelKey: 'statusLosing', filterKey: 'filterLosing'},
  sharing_first_place: {tone: 'warning', labelKey: 'statusSharing', filterKey: 'filterSharing'},
  winning: {tone: 'success', labelKey: 'statusWinning', filterKey: 'filterWinning'},
  no_data: {tone: 'neutral', labelKey: 'statusNoData', filterKey: 'filterNoData'},
});

export const statusOf = item => (STATUS_META[item?.status] ? item.status : 'no_data');

const asNumber = value => {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

/** Normalizes the API answer: every status is counted (zero when absent) and rows always have a known status. */
export const normalizeReport = payload => {
  const items = (Array.isArray(payload?.items) ? payload.items : []).map(item => ({...item, status: statusOf(item)}));
  const summary = {total: items.length};
  STATUS_ORDER.forEach(status => {
    summary[status] = asNumber(payload?.summary?.[status]) ?? items.filter(item => item.status === status).length;
  });
  summary.total = asNumber(payload?.summary?.total) ?? items.length;
  return {items, summary, lastReadAt: payload?.last_read_at || null};
};

/** First screen filter: the listings that are losing; when none, everything. */
export const defaultFilter = summary => ((summary?.competing || 0) > 0 ? 'competing' : 'all');

export const filterRows = (items, filter) =>
  filter === 'all' || !FILTERS.includes(filter) ? items : items.filter(item => statusOf(item) === filter);

/** True when the products screen should warn: at least one listing is losing and the company alert is on. */
export const shouldAlert = (summary, alertEnabled = true) => alertEnabled !== false && (summary?.competing || 0) > 0;

/** Difference to win: money and percent, only while the listing is losing and both prices are known. */
export const gapToWin = item => {
  if (statusOf(item) !== 'competing') return null;
  const ours = asNumber(item.our_price);
  const target = asNumber(item.price_to_win);
  if (ours === null || target === null) return null;
  const amount = Math.round((ours - target) * 100) / 100;
  return {amount, pct: ours > 0 ? Math.round((amount / ours) * 1000) / 10 : null};
};

/** The price to win is below the configured minimum: winning would need selling under the floor. */
export const belowMinimum = item => {
  const target = asNumber(item?.price_to_win);
  const minimum = asNumber(item?.minimum_price);
  return statusOf(item) === 'competing' && target !== null && minimum !== null && target < minimum;
};

/** Reading older than `hours` (or never read). */
export const isStale = (readAt, now = Date.now(), hours = 36) => {
  const time = readAt ? new Date(readAt).getTime() : NaN;
  return Number.isNaN(time) || now - time > hours * 3600 * 1000;
};

/** Row of the product screen: finds the reading of a product in the report. */
export const findForProduct = (items, productId) =>
  (items || []).find(item => String(item?.product_id) === String(productId)) || null;
