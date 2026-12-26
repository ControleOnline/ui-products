// Helpers of the Movimentar / Editar saldo modals (ui-products#76), moved out of InventoryBalanceModals.js.

/** Quantity in pt-BR; the modals show 0 for a missing balance (they edit it). */
export const fmtN = value => {
  const n = parseFloat(String(value ?? 0).replace(',', '.'));
  return Number.isNaN(n) ? '0' : n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
};

export const parseQuantity = value => parseFloat(String(value ?? '').replace(',', '.'));

/** id/name/type/sku/description of the `product` field (IRI or object). */
export const extractProduct = product => {
  if (!product) return { id: null, name: null, type: null, sku: null, description: null };
  if (typeof product === 'object') {
    return {
      id: product.id || null,
      name: product.product || null,
      type: product.type || null,
      sku: product.sku || null,
      description: product.description || null,
    };
  }
  return { id: String(product).replace(/\D/g, '') || null, name: null, type: null, sku: null, description: null };
};

export const modalIriToId = iri => {
  if (!iri) return null;
  const text = String(iri);
  const match = text.match(/\/(\d+)(?:\?.*)?$/);
  if (match?.[1]) return match[1];
  return text.replace(/\D/g, '') || null;
};

/** Location id of the row being moved: the row's own inventory IRI, else the location on screen. */
export const resolveRowInventoryId = (row, currentInventory) => {
  if (row?._inventoryIRI) return String(modalIriToId(row._inventoryIRI));
  return currentInventory?.id ? String(currentInventory.id) : null;
};

// Pending order status, cached so each loss does not query it again.
let pendingOrderStatusIri = null;

export const fetchPendingOrderStatus = async statusStore => {
  if (pendingOrderStatusIri) return pendingOrderStatusIri;
  const data = await statusStore.actions.getItems({ context: 'order', realStatus: 'pending' }).catch(() => []);
  const status = (data || [])[0];
  if (status?.id) {
    pendingOrderStatusIri = `/statuses/${status.id}`;
    return pendingOrderStatusIri;
  }
  return null;
};
