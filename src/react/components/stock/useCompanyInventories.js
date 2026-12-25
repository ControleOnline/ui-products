import { useCallback, useEffect, useMemo, useState } from 'react';
import { useStore } from '@store';
import { api } from '@controleonline/ui-common/src/api';

const hydraMembers = response =>
  Array.isArray(response) ? response : response?.['hydra:member'] || response?.member || [];

/**
 * Locations of the current company for filters and names. Read from the API so it never replaces
 * the rows of the "inventories" DefaultTable on the Locations screen.
 */
export default function useCompanyInventories() {
  const { currentCompany } = useStore('people').getters;
  const companyId = currentCompany?.id;
  const [inventories, setInventories] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    if (!companyId) return;
    try {
      const response = await api.fetch('/inventories', {
        params: { people: `/people/${companyId}`, 'order[inventory]': 'ASC', itemsPerPage: 200 },
      });
      setInventories(hydraMembers(response));
    } catch {
      setInventories([]);
    } finally {
      setLoaded(true);
    }
  }, [companyId]);

  useEffect(() => { setLoaded(false); reload(); }, [reload]);

  const names = useMemo(
    () => Object.fromEntries(inventories.filter(inv => inv?.id != null).map(inv => [String(inv.id), inv.inventory])),
    [inventories],
  );

  return { inventories, names, loaded, reload, companyId };
}
