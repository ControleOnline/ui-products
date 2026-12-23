import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { formatMoney, formatPct } from '@controleonline/ui-products/src/react/domain/productCostBreakdown';
import {
  STATUS_META,
  belowMinimum,
  gapToWin,
  statusOf,
} from '@controleonline/ui-products/src/react/domain/mercadoLivreCompetition';
import { pickReadableOn } from '../MercadoLivreAutoPricingPage/palette';
import { tt } from './i18n';
import styles from './styles';

const toneColor = (colors, tone) =>
  ({ error: colors.error, warning: colors.warning, success: colors.success }[tone] || colors.textSecondary);

const formatDate = value => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString('pt-BR') : tt('neverRead');
};

const Metric = ({ label, value, colors, testID }) => (
  <View testID={testID} style={[styles.metric, { borderColor: colors.border, backgroundColor: colors.surface }]}>
    <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>{label}</Text>
    <Text style={[styles.metricValue, { color: colors.text }]}>{value}</Text>
  </View>
);

export const StatusBadge = ({ status, colors }) => {
  const meta = STATUS_META[status] || STATUS_META.no_data;
  const background = toneColor(colors, meta.tone);
  return (
    <View style={[styles.badge, { backgroundColor: background }]} accessibilityLabel={tt(meta.labelKey)}>
      <Text style={[styles.badgeText, { color: pickReadableOn(background, colors.text, colors.white) }]}>{tt(meta.labelKey)}</Text>
    </View>
  );
};

const competitorText = competitor => {
  if (!competitor || competitor.price === undefined) return '—';
  const shipping = competitor.free_shipping === true ? tt('freeShipping') : competitor.free_shipping === false ? tt('paidShipping') : null;
  return shipping ? `${formatMoney(competitor.price)} · ${shipping}` : formatMoney(competitor.price);
};

const noDataText = item => {
  const known = { never_read: 'noDataNeverRead', not_in_catalog: 'noDataNotInCatalog' }[item.no_data_reason];
  return tt(known || 'noDataGeneric');
};

// One listing: product, status, prices to compare and where to act. Nothing here changes a price.
export default function CompetitionRow({ item, colors, onOpenProduct, onOpenAutoPricing }) {
  const status = statusOf(item);
  const gap = gapToWin(item);
  const noData = status === 'no_data';
  return (
    <View testID={`competition-row-${item.item_id}`} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.cardHeader}>
        <View style={{ flexShrink: 1, gap: 4 }}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{item.product || item.item_id}</Text>
          <Text style={[styles.cardText, { color: colors.textSecondary }]}>
            {[item.sku, item.item_id].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <StatusBadge status={status} colors={colors} />
      </View>
      {noData ? (
        <View style={[styles.notice, { borderColor: colors.border }]}>
          <Text style={[styles.cardText, { color: colors.textSecondary }]}>{noDataText(item)}</Text>
        </View>
      ) : (
        <View style={styles.metrics}>
          <Metric colors={colors} label={tt('ourPrice')} value={formatMoney(item.our_price)} />
          <Metric colors={colors} label={tt('priceToWin')} value={formatMoney(item.price_to_win)} />
          {gap ? (
            <Metric
              colors={colors}
              label={tt('difference')}
              value={`${formatMoney(gap.amount)}${gap.pct !== null ? ` (${formatPct(gap.pct)})` : ''}`}
            />
          ) : null}
          <Metric colors={colors} label={tt('bestCompetitor')} value={competitorText(item.best_competitor)} />
          <Metric colors={colors} label={tt('minimumPrice')} value={formatMoney(item.minimum_price)} />
        </View>
      )}
      {belowMinimum(item) ? (
        <View style={[styles.notice, { borderColor: colors.warning }]}>
          <Text style={[styles.cardText, { color: colors.text }]}>{tt('belowMinimum')}</Text>
        </View>
      ) : null}
      {!noData && (item.boosts || []).length > 0 ? (
        <Text style={[styles.cardText, { color: colors.textSecondary }]}>
          {`${tt('opportunities')}: ${item.boosts.map(boost => boost.description || boost.id).join(', ')}`}
        </Text>
      ) : null}
      <Text style={[styles.cardText, { color: colors.textSecondary }]}>{`${tt('lastRead')}: ${formatDate(item.read_at)}`}</Text>
      <View style={styles.actions}>
        <TouchableOpacity accessibilityRole="button" onPress={() => onOpenProduct(item)} style={[styles.button, { borderWidth: 1, borderColor: colors.border }]}>
          <Text style={[styles.buttonText, { color: colors.text }]}>{tt('openProduct')}</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" onPress={() => onOpenAutoPricing(item)} style={[styles.button, { borderWidth: 1, borderColor: colors.border }]}>
          <Text style={[styles.buttonText, { color: colors.text }]}>{tt('autoPricing')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
