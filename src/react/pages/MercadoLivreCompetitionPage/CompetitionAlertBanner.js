import React, { useEffect } from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { useStore } from '@store';
import { resolveThemePalette } from '@controleonline/ui-layout/src/styles/branding';
import { colors as baseColors } from '@controleonline/ui-layout/src/styles/colors';
import { resolveCompanySettings } from '@controleonline/ui-products/src/react/domain/mercadoLivreAutoPricing';
import { shouldAlert } from '@controleonline/ui-products/src/react/domain/mercadoLivreCompetition';
import useMercadoLivreCompetition from '@controleonline/ui-products/src/react/hooks/useMercadoLivreCompetition';
import { resolveScreenPalette, tt, useTranslationsRefresh } from './i18n';
import styles from './styles';

// Notice at the top of the products screen (ui-products#55): "N anúncios perdendo para a concorrência".
// Hidden while loading, on error, when nothing is losing, or when the company turned the alert off in the
// auto pricing settings (competition.alertEnabled). It never blocks the products list.
export default function CompetitionAlertBanner({ navigation }) {
  useTranslationsRefresh();
  const { colors: themeColors } = useStore('theme')?.getters || {};
  const { currentCompany } = useStore('people')?.getters || {};
  const configsStore = useStore('configs');
  const { status, report } = useMercadoLivreCompetition();

  useEffect(() => {
    if (currentCompany?.id) configsStore?.actions?.discoveryMainConfigs?.({ people: `/people/${currentCompany.id}` })?.catch?.(() => {});
  }, [currentCompany?.id]);

  const alertEnabled = resolveCompanySettings(configsStore?.getters?.items).competition?.alertEnabled;
  if (status !== 'ready' || !shouldAlert(report?.summary, alertEnabled)) return null;

  const merged = { ...themeColors, ...(currentCompany?.theme?.colors || {}) };
  const colors = resolveScreenPalette(merged, resolveThemePalette(merged, baseColors));
  const count = report.summary.competing;
  return (
    <TouchableOpacity
      testID="competition-alert-banner"
      accessibilityRole="button"
      onPress={() => navigation?.navigate?.('MercadoLivreCompetitionPage')}
      style={[styles.banner, { backgroundColor: colors.surface, borderColor: colors.error }]}
    >
      <Text style={[styles.bannerText, { color: colors.text }]}>
        {`${count} ${count === 1 ? tt('bannerOne') : tt('bannerMany')}`}
      </Text>
      <Text style={[styles.buttonText, { color: colors.primary }]}>{tt('bannerAction')}</Text>
    </TouchableOpacity>
  );
}
