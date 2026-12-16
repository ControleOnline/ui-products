// Cost and margin of a product per Mercado Livre listing (api-platform-integration#251, ui-products#49).
// The API answers GET /marketplace/integrations/mercadolivre/products/{id}/costs; these pure functions turn
// it into the rows of the "Custos e margem" tab.

export const LINE_KEYS = {
  commission: 'commission',
  fixed_fee: 'fixedFee',
  shipping: 'shipping',
  packaging: 'packaging',
  product_cost: 'productCost',
  tax: 'tax',
};

export const LOGISTIC_KEYS = {
  self_service: 'logisticFlex',
  xd_drop_off: 'logisticAgency',
  cross_docking: 'logisticPickup',
  drop_off: 'logisticDropOff',
  fulfillment: 'logisticFull',
};

export const toNumber = value => {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  let text = String(value).replace(/R\$|\s/g, '');
  if (text.includes(',')) text = text.replace(/\./g, '').replace(',', '.');
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
};

export const formatMoney = value => {
  const number = toNumber(value);
  return number === null ? '—' : number.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
};

export const formatPct = value => {
  const number = toNumber(value);
  return number === null ? '—' : `${number.toLocaleString('pt-BR', {minimumFractionDigits: 1, maximumFractionDigits: 1})}%`;
};

/** loss (red) | low (orange, below the minimum margin) | ok (green) | none */
export const marginLevel = (marginPct, minMarginPct = 20) => {
  const pct = toNumber(marginPct);
  if (pct === null) return 'none';
  if (pct < 0) return 'loss';
  return pct < minMarginPct ? 'low' : 'ok';
};

/** Option label of a listing: item · type · logistic · price (translate(key) gives the words). */
export const listingLabel = (listing, translate = key => key) => {
  if (!listing?.item) return translate('noListing');
  const parts = [listing.item];
  if (listing.listing_type_name) parts.push(listing.listing_type_name);
  if (listing.logistic_type) parts.push(translate(LOGISTIC_KEYS[listing.logistic_type] || 'logisticOther'));
  parts.push(formatMoney(listing.price));
  return parts.join(' · ');
};

/** Detail shown next to each cost line. */
const lineDetail = (line, listing, translate) => {
  switch (line.key) {
    case 'commission':
      return line.pct === null || line.pct === undefined ? translate('noFeeYet') : `${formatPct(line.pct)} · ${translate('commissionDetail')}`;
    case 'fixed_fee':
      return translate('fixedFeeDetail');
    case 'shipping':
      return translate(
        {flex_own: 'shippingFlexOwn', mercadolivre: 'shippingSeller', buyer: 'shippingBuyer', none: 'shippingNone'}[line.source] || 'shippingSeller',
      );
    case 'packaging':
      return translate(line.source === 'product' ? 'packagingOwn' : 'packagingDefault');
    case 'product_cost':
      return translate(String(line.source || '').startsWith('estimated') ? 'costEstimated' : line.source === 'supplier' ? 'costSupplier' : 'costReal');
    case 'tax':
      return `${formatPct(line.pct)} · ${translate('taxDetail')}`;
    default:
      return '';
  }
};

/** Rows of the composition table of one listing. */
export const buildCostRows = (listing, translate = key => key) =>
  (listing?.lines || []).map(line => ({
    key: line.key,
    label: translate(LINE_KEYS[line.key] || line.key),
    detail: lineDetail(line, listing, translate),
    value: line.amount === null || line.amount === undefined ? '—' : formatMoney(line.amount),
    estimated: line.key === 'product_cost' && Boolean(listing?.cost_estimated),
    missing: line.amount === null || line.amount === undefined,
  }));
