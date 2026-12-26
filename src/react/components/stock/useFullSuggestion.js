import { useCallback, useRef, useState } from 'react';
import { api } from '@controleonline/ui-common/src/api';
import {
  buildFullSuggestionParams,
  normalizeFullSuggestion,
  resolveFullSuggestionError,
} from '@controleonline/ui-products/src/react/domain/fullSuggestion';

const ENDPOINT = '/products/auto-manage/full-suggestion';
const EMPTY = { rows: [], totals: null, settings: null };

/**
 * Loads the Full suggestion (api-platform-products#84). Every failure — no company, HTTP error or a body
 * without items/totals — becomes an error with technical details, never a silent empty list (ui-products#77).
 * The error keeps translation keys (`messageKey`, `detailsKey`), translated by the page when drawn: a failure
 * before the translations arrived froze the raw key "fullErrorLoad" on screen (Design/UX on #77).
 */
export default function useFullSuggestion(companyId) {
  const [state, setState] = useState({ loading: false, loaded: false, error: null, ...EMPTY });
  const runningRef = useRef(false);

  const load = useCallback(async ({ onlyToSend }) => {
    if (!companyId) {
      setState({ loading: false, loaded: true, ...EMPTY, error: {
        messageKey: 'fullErrorNoCompany',
        detailsKey: 'fullErrorNoCompanyDetails',
      } });
      return;
    }
    if (runningRef.current) return;
    runningRef.current = true;
    const params = buildFullSuggestionParams({ companyId, onlyToSend });
    setState(s => ({ ...s, loading: true, error: null }));
    try {
      const response = await api.fetch(ENDPOINT, { params });
      const problem = resolveFullSuggestionError(response);
      if (problem) {
        setState({ loading: false, loaded: true, ...EMPTY, error: {
          messageKey: 'fullErrorIncomplete',
          details: `${problem}\n${JSON.stringify(response)?.slice(0, 400) || ''}`,
        } });
        return;
      }
      setState({ loading: false, loaded: true, error: null, ...normalizeFullSuggestion(response) });
    } catch (exception) {
      setState({ loading: false, loaded: true, ...EMPTY, error: {
        messageKey: 'fullErrorLoad',
        details: [
          `GET ${ENDPOINT}?${new URLSearchParams(params).toString()}`,
          exception?.status ? `HTTP ${exception.status}` : null,
          exception?.message || String(exception || ''),
        ].filter(Boolean).join('\n'),
      } });
    } finally {
      runningRef.current = false;
    }
  }, [companyId]);

  return { ...state, load };
}
