import { useCallback, useRef, useState } from 'react';
import { api } from '@controleonline/ui-common/src/api';
import {
  buildSuggestionParams,
  isValidIsoDate,
  normalizeSuggestionGroups,
} from '@controleonline/ui-products/src/react/domain/autoManage';
import { resolveSuggestionError } from '@controleonline/ui-products/src/react/domain/inventoryStock';

const describeFailure = (exception, companyId) => [
  `GET /products/auto-manage/purchasing-suggestion?company=${companyId ?? ''}`,
  exception?.status ? `HTTP ${exception.status}` : null,
  exception?.message || String(exception || ''),
].filter(Boolean).join('\n');

/**
 * Loads the purchase suggestion (api-platform-products#27). Every failure becomes an error with
 * technical details — no company selected, HTTP error, or a body without groups — instead of the
 * silent empty list the screen used to show (ui-products#76).
 */
export default function usePurchaseSuggestions(companyId) {
  const [state, setState] = useState({ loading: false, loaded: false, error: null, groups: [], meta: null, drafts: [] });
  const runningRef = useRef(false);

  const load = useCallback(async ({ period, from, to, onlyNeeded }) => {
    if (!companyId) {
      setState(s => ({ ...s, loading: false, loaded: true, groups: [], error: {
        message: 'Nenhuma empresa selecionada. Escolha a empresa no topo da tela e tente de novo.',
        details: 'currentCompany vazio: a sugestão precisa do parâmetro company.',
      } }));
      return;
    }
    if (period === 'custom' && (!isValidIsoDate(from) || !isValidIsoDate(to))) {
      setState(s => ({ ...s, loaded: true, error: { message: 'Informe as datas no formato AAAA-MM-DD.', details: `from=${from} to=${to}` } }));
      return;
    }
    if (runningRef.current) return;
    runningRef.current = true;
    setState(s => ({ ...s, loading: true, error: null }));
    try {
      const response = await api.fetch('/products/auto-manage/purchasing-suggestion', {
        params: buildSuggestionParams({ companyId, period, from, to, onlyNeeded }),
      });
      const problem = resolveSuggestionError(response);
      if (problem) {
        setState(s => ({ ...s, loading: false, loaded: true, groups: [], error: {
          message: 'A sugestão de compra não veio completa da API.',
          details: `${problem}\n${JSON.stringify(response)?.slice(0, 400) || ''}`,
        } }));
        return;
      }
      setState({
        loading: false,
        loaded: true,
        error: null,
        groups: normalizeSuggestionGroups(response),
        meta: { from: response.from, to: response.to },
        drafts: Array.isArray(response.drafts) ? response.drafts : [],
      });
    } catch (exception) {
      setState(s => ({ ...s, loading: false, loaded: true, groups: [], error: {
        message: 'Não foi possível carregar a sugestão de compra. Confira a conexão e tente de novo.',
        details: describeFailure(exception, companyId),
      } }));
    } finally {
      runningRef.current = false;
    }
  }, [companyId]);

  return { ...state, load };
}
