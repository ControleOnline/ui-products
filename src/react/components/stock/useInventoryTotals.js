import { useEffect, useRef, useState } from 'react';
import { api } from '@controleonline/ui-common/src/api';

const readTotal = response => {
  const total = response?.['hydra:totalItems'] ?? response?.totalItems;
  return Number.isFinite(Number(total)) ? Number(total) : null;
};

/**
 * Number of products with a balance in each visible location: one itemsPerPage=1 request per location,
 * read from the API so the product_inventories store of the Balances screen is left untouched.
 * `version` forces a recount after a save.
 */
export default function useInventoryTotals(inventories, version = 0) {
  const [totals, setTotals] = useState({});
  const mountedRef = useRef(true);
  useEffect(() => () => { mountedRef.current = false; }, []);

  useEffect(() => {
    const ids = (Array.isArray(inventories) ? inventories : []).map(inv => inv?.id).filter(Boolean);
    if (ids.length === 0) return;
    Promise.all(ids.map(id =>
      api.fetch('/product_inventories', { params: { inventory: `/inventories/${id}`, itemsPerPage: 1 } })
        .then(response => [String(id), readTotal(response)])
        .catch(() => [String(id), null]),
    )).then(entries => {
      if (mountedRef.current) setTotals(previous => ({ ...previous, ...Object.fromEntries(entries) }));
    });
  }, [inventories, version]);

  return totals;
}
