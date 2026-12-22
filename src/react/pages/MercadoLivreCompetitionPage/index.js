import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '@store';
import { resolveThemePalette } from '@controleonline/ui-layout/src/styles/branding';
import { colors as baseColors } from '@controleonline/ui-layout/src/styles/colors';
import {
  FILTERS,
  STATUS_META,
  defaultFilter,
  filterRows,
  isStale,
} from '@controleonline/ui-products/src/react/domain/mercadoLivreCompetition';
import useMercadoLivreCompetition from '@controleonline/ui-products/src/react/hooks/useMercadoLivreCompetition';
import CompetitionRow from './CompetitionRow';
import { resolveScreenPalette, tt, useTranslationsRefresh } from './i18n';
import styles from './styles';

// "Perdendo para concorrência" screen (ui-products#55): summary that doubles as filter, listings with our price,
// price to win, best competitor and the configured minimum. Read only: the price is adjusted in the product /
// auto pricing screens, after the report is seen (api-platform-integration#413).
const filterLabel = filter => (filter === 'all' ? tt('filterAll') : tt(STATUS_META[filter].filterKey));

export default function MercadoLivreCompetitionPage({ navigation }) {
  useTranslationsRefresh();
  const themeStore = useStore('theme');
  const { colors: themeColors } = themeStore?.getters || {};
  const { currentCompany } = useStore('people')?.getters || {};
  // Not memoized: on web the theme colors are CSS variables that are read again on every render.
  const merged = { ...themeColors, ...(currentCompany?.theme?.colors || {}) };
  const colors = resolveScreenPalette(merged, resolveThemePalette(merged, baseColors));

  const { status, report, reload, refresh, refreshing, refreshError } = useMercadoLivreCompetition();
  const [filter, setFilter] = useState(null);
  const active = filter || defaultFilter(report?.summary);
  useEffect(() => {
    setFilter(null);
  }, [currentCompany?.id]);

  const rows = useMemo(() => filterRows(report?.items || [], active), [report, active]);
  const stale = report ? isStale(report.lastReadAt) : false;

  const openProduct = item => navigation?.navigate?.('ProductDetails', { ProductId: item.product_id });
  const openAutoPricing = item => navigation?.navigate?.('MercadoLivreAutoPricingPage', { ProductId: item.product_id });

  const renderBody = () => {
    if (status === 'loading') {
      return (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.cardText, { color: colors.textSecondary }]}>{tt('loading')}</Text>
        </View>
      );
    }
    if (status === 'error' || status === 'no-company') {
      return (
        <View style={styles.centered}>
          <Text style={[styles.cardText, { color: colors.error }]}>{status === 'no-company' ? tt('selectCompany') : tt('loadError')}</Text>
          {status === 'error' ? (
            <TouchableOpacity accessibilityRole="button" onPress={reload} style={[styles.button, { borderWidth: 1, borderColor: colors.border }]}>
              <Text style={[styles.buttonText, { color: colors.text }]}>{tt('retry')}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      );
    }
    return (
      <>
        <View style={styles.chips} accessibilityRole="tablist">
          {FILTERS.map(item => {
            const selected = item === active;
            const count = item === 'all' ? report.summary.total : report.summary[item];
            return (
              <TouchableOpacity
                key={item}
                testID={`competition-filter-${item}`}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setFilter(item)}
                style={[styles.chip, { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primary : colors.surface }]}
              >
                <Text style={[styles.chipCount, { color: selected ? colors.onPrimary : colors.text }]}>{count}</Text>
                <Text style={[styles.chipLabel, { color: selected ? colors.onPrimary : colors.textSecondary }]}>{filterLabel(item)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {stale ? (
          <View style={[styles.notice, { borderColor: colors.warning, backgroundColor: colors.surface }]}>
            <Text style={[styles.cardText, { color: colors.text }]}>{report.lastReadAt ? tt('staleReading') : tt('neverReadAny')}</Text>
          </View>
        ) : null}
        {rows.length === 0 ? (
          <View style={styles.centered}>
            <Text style={[styles.cardText, { color: colors.textSecondary }]}>
              {active === 'competing' ? tt('emptyLosing') : tt('emptyFilter')}
            </Text>
            {active !== 'all' ? (
              <TouchableOpacity accessibilityRole="button" onPress={() => setFilter('all')} style={[styles.button, { borderWidth: 1, borderColor: colors.border }]}>
                <Text style={[styles.buttonText, { color: colors.text }]}>{tt('showAll')}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          rows.map(item => (
            <CompetitionRow key={item.item_id} item={item} colors={colors} onOpenProduct={openProduct} onOpenAutoPricing={openAutoPricing} />
          ))
        )}
      </>
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['left', 'right']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} testID="ml-competition-page">
        <View style={styles.headerRow}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{tt('title')}</Text>
          <View style={[styles.badge, { backgroundColor: colors.badge }]}>
            <Text style={[styles.badgeText, { color: colors.onBadge }]}>{tt('mercadoLivre')}</Text>
          </View>
          <View style={{ flex: 1 }} />
          <TouchableOpacity
            accessibilityRole="button"
            onPress={refresh}
            disabled={refreshing || status !== 'ready'}
            style={[styles.button, { backgroundColor: colors.primary, opacity: refreshing || status !== 'ready' ? 0.6 : 1 }]}
          >
            <Text style={[styles.buttonText, { color: colors.onPrimary }]}>{refreshing ? tt('refreshing') : tt('refresh')}</Text>
          </TouchableOpacity>
        </View>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{tt('intro')}</Text>
        {refreshError ? (
          <View style={[styles.notice, { borderColor: colors.error, backgroundColor: colors.surface }]}>
            <Text style={[styles.cardText, { color: colors.text }]}>{tt('refreshError')}</Text>
          </View>
        ) : null}
        {renderBody()}
      </ScrollView>
    </SafeAreaView>
  );
}
