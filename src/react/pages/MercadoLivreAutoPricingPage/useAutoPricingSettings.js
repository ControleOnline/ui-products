import { useCallback, useEffect, useMemo, useState } from 'react';
import { useStore } from '@store';
import {
  AUTO_PRICING_CONFIG_KEY,
  AUTO_PRICING_OVERRIDES_KEY,
  buildOverridesMap,
  countChanges,
  normalizeSettings,
  resolveCompanySettings,
  resolveEffectiveSettings,
  resolveProductOverride,
  setPath,
  unsetPath,
  validateSettings,
} from '@controleonline/ui-products/src/react/domain/mercadoLivreAutoPricing';

// Loads the company configs, keeps the draft of the active scope and saves it. In the company scope the draft
// is the full settings object; in the product scope it is only the override (fields marked "Personalizado").
const CONFIG_MODULE = 4;

export default function useAutoPricingSettings({ scope, productId }) {
  const peopleStore = useStore('people');
  const { currentCompany } = peopleStore.getters;
  const configsStore = useStore('configs');
  const configActions = configsStore.actions;
  const configs = configsStore.getters.items;

  const [status, setStatus] = useState('loading');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [companyDraft, setCompanyDraft] = useState(null);
  const [overrideDraft, setOverrideDraft] = useState(null);

  const companyRef = currentCompany?.id ? `/people/${currentCompany.id}` : null;

  const load = useCallback(async () => {
    if (!companyRef) return;
    setStatus('loading');
    try {
      await configActions.discoveryMainConfigs({ people: companyRef });
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, [companyRef, configActions]);

  useEffect(() => {
    load();
  }, [load]);

  const companySaved = useMemo(() => resolveCompanySettings(configs), [configs]);
  const overrideSaved = useMemo(
    () => (productId ? resolveProductOverride(configs, productId) : {}),
    [configs, productId],
  );

  // Reset drafts whenever saved values change (load, save, company switch).
  useEffect(() => {
    setCompanyDraft(companySaved);
    setOverrideDraft(overrideSaved);
  }, [companySaved, overrideSaved]);

  const isProduct = scope === 'product';
  const company = companyDraft || companySaved;
  const override = overrideDraft || overrideSaved;
  const draft = isProduct ? resolveEffectiveSettings(companySaved, override) : company;
  const changes = isProduct ? countChanges(overrideSaved, override) : countChanges(companySaved, company);
  const errors = useMemo(() => validateSettings(normalizeSettings(draft)), [draft]);

  const setValue = useCallback(
    (path, value) => {
      setSaveError(null);
      if (isProduct) setOverrideDraft(previous => setPath(previous || {}, path, value));
      else setCompanyDraft(previous => setPath(previous || companySaved, path, value));
    },
    [isProduct, companySaved],
  );

  const resetValue = useCallback(path => {
    setOverrideDraft(previous => unsetPath(previous || {}, path));
  }, []);

  const discard = useCallback(() => {
    setSaveError(null);
    setCompanyDraft(companySaved);
    setOverrideDraft(overrideSaved);
  }, [companySaved, overrideSaved]);

  const save = useCallback(async () => {
    if (!companyRef || Object.keys(errors).length > 0) return false;
    const key = isProduct ? AUTO_PRICING_OVERRIDES_KEY : AUTO_PRICING_CONFIG_KEY;
    const value = isProduct
      ? buildOverridesMap(configs, productId, normalizeSettings(override))
      : normalizeSettings(company);
    const configValue = JSON.stringify(value);
    setSaving(true);
    setSaveError(null);
    try {
      // Same storage as the other Mercado Livre settings read by MercadoLivreFeesService (company config).
      await configActions.addConfigs({
        configKey: key,
        configValue,
        people: companyRef,
        module: CONFIG_MODULE,
        visibility: 'public',
      });
      configActions.setItems({ ...(configs || {}), [key]: configValue });
      return true;
    } catch (error) {
      // Keep every pending change so the user can retry.
      setSaveError(error?.message || 'Não foi possível salvar.');
      return false;
    } finally {
      setSaving(false);
    }
  }, [companyRef, errors, isProduct, configs, productId, override, company, configActions]);

  return {
    status: companyRef ? status : 'no-company',
    reload: load,
    draft,
    override,
    changes,
    errors,
    saving,
    saveError,
    setValue,
    resetValue,
    discard,
    save,
  };
}
