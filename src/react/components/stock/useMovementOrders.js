import { useEffect, useRef, useState } from 'react';
import { api } from '@controleonline/ui-common/src/api';
import { iriToId } from '@controleonline/ui-products/src/react/domain/inventoryStock';

/**
 * GET /order_products returns the order as an IRI only, so the history loads the orders of the
 * visible page (deduplicated, cached across pages) to label each row by its order type and date.
 * Read straight from the API: the orders store "get" would replace the order open in other screens.
 */
export default function useMovementOrders(rows) {
  const [orders, setOrders] = useState({});
  const requestedRef = useRef(new Set());
  const mountedRef = useRef(true);

  useEffect(() => () => { mountedRef.current = false; }, []);

  useEffect(() => {
    const ids = [...new Set((Array.isArray(rows) ? rows : []).map(row => iriToId(row?.order)).filter(Boolean))]
      .filter(id => !requestedRef.current.has(id));
    if (ids.length === 0) return;
    ids.forEach(id => requestedRef.current.add(id));

    Promise.all(ids.map(id =>
      api.fetch(`/orders/${id}`)
        .then(order => [id, { orderType: order?.orderType || null, app: order?.app || null, orderDate: order?.orderDate || order?.alterDate || null }])
        // A failed order lookup leaves the row with "—" and can be retried on the next load.
        .catch(() => { requestedRef.current.delete(id); return [id, null]; }),
    )).then(entries => {
      // Not cancelled on a page change: the cache keeps the result for when the page comes back.
      if (!mountedRef.current) return;
      setOrders(previous => {
        const next = { ...previous };
        entries.forEach(([id, order]) => { if (order) next[id] = order; });
        return next;
      });
    });
  }, [rows]);

  return orders;
}
