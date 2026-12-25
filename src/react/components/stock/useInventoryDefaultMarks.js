import { useEffect, useRef, useState } from 'react';
import { api } from '@controleonline/ui-common/src/api';
import { INVENTORY_DEFAULT_MARKS } from '../../domain/inventoryStock';

const readTotal = response => {
  const total = response?.['hydra:totalItems'] ?? response?.totalItems;
  return Number.isFinite(Number(total)) ? Number(total) : null;
};

/**
 * "Padrão de entrada/saída" marks of each visible location (ui-products#79): how many products of the
 * company use the location as product.defaultInInventory / defaultOutInventory. One itemsPerPage=1
 * request per location and mark, read from the API so the products store is left untouched.
 * Returns {[inventoryId]: {in, out}}; a failed count stays null and shows no mark.
 */
export default function useInventoryDefaultMarks(inventories, companyId, version = 0) {
  const [marks, setMarks] = useState({});
  const mountedRef = useRef(true);
  useEffect(() => () => { mountedRef.current = false; }, []);

  useEffect(() => {
    const ids = (Array.isArray(inventories) ? inventories : []).map(inv => inv?.id).filter(Boolean);
    if (!companyId || ids.length === 0) return;
    Promise.all(ids.map(id =>
      Promise.all(INVENTORY_DEFAULT_MARKS.map(mark =>
        api.fetch('/products', {
          params: { company: companyId, [mark.productField]: `/inventories/${id}`, itemsPerPage: 1 },
        })
          .then(response => [mark.key, readTotal(response)])
          .catch(() => [mark.key, null]),
      )).then(entries => [String(id), Object.fromEntries(entries)]),
    )).then(entries => {
      if (mountedRef.current) setMarks(previous => ({ ...previous, ...Object.fromEntries(entries) }));
    });
  }, [inventories, companyId, version]);

  return marks;
}
