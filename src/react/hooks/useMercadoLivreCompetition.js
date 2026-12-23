import {useCallback, useEffect, useState} from 'react';
import {useStore} from '@store';
import {api} from '@controleonline/ui-common/src/api';
import {
  COMPETITION_ENDPOINT,
  COMPETITION_SYNC_ENDPOINT,
  normalizeReport,
} from '@controleonline/ui-products/src/react/domain/mercadoLivreCompetition';

// Loads the stored competition readings of the current company and, on demand, asks the API to read the
// listings again. status: loading | ready | error | no-company. Nothing here changes a price.
export default function useMercadoLivreCompetition({enabled = true} = {}) {
  const {currentCompany} = useStore('people').getters;
  const companyId = currentCompany?.id;
  const [status, setStatus] = useState(companyId ? 'loading' : 'no-company');
  const [report, setReport] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);

  const load = useCallback(async () => {
    if (!enabled) return;
    if (!companyId) {
      setStatus('no-company');
      return;
    }
    setStatus(previous => (previous === 'ready' ? previous : 'loading'));
    try {
      const response = await api.fetch(COMPETITION_ENDPOINT, {params: {provider_id: companyId}});
      setReport(normalizeReport(response));
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, [companyId, enabled]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = useCallback(async () => {
    if (!companyId) return;
    setRefreshing(true);
    setRefreshError(false);
    try {
      const result = await api.fetch(COMPETITION_SYNC_ENDPOINT, {method: 'POST', body: {provider_id: companyId, limit: 100}});
      if (result?.success === false) setRefreshError(true);
      await load();
    } catch {
      setRefreshError(true);
    } finally {
      setRefreshing(false);
    }
  }, [companyId, load]);

  return {status, report, reload: load, refresh, refreshing, refreshError, companyId};
}
