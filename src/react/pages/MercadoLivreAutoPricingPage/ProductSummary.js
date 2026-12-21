import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { formatMoney } from '@controleonline/ui-products/src/react/domain/productCostBreakdown';
import { bandLabel } from './promoSections';
import { tt } from './i18n';
import styles from './styles';

const Metric = ({ label, value, hint, colors, hintColor }) => (
  <View style={[styles.metric, { borderColor: colors.border }]}>
    <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>{label}</Text>
    <Text style={[styles.metricValue, { color: colors.text }]}>{value}</Text>
    {hint ? <Text style={[styles.metricLabel, { color: hintColor || colors.textSecondary }]}>{hint}</Text> : null}
  </View>
);

const fullAgeLabel = insights => {
  if (!insights?.isFull) return tt('outsideFull');
  if (!insights.band) return tt('noFullDate');
  return `${insights.band.days} ${tt('days')} · ${bandLabel(insights.band.key)}`;
};

export default function ProductSummary({ status, product, insights, colors, onRetry, onLinkListing }) {
  const box = [styles.summary, { borderColor: colors.border, backgroundColor: colors.surface }];
  if (status === 'loading') {
    return (
      <View style={box}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (status === 'error') {
    return (
      <View style={[box, { borderColor: colors.error }]}>
        <Text style={[styles.cardText, { color: colors.error }]}>{tt('productLoadError')}</Text>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={onRetry}
          style={[styles.button, { borderWidth: 1, borderColor: colors.border, alignSelf: 'flex-start' }]}
        >
          <Text style={[styles.buttonText, { color: colors.text }]}>{tt('retry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }
  const composition = insights?.composition;
  const promotions = Array.isArray(insights?.listing?.promotions) ? insights.listing.promotions.length : null;
  return (
    <View testID="product-summary" style={box}>
      <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
        {product?.product || tt('product')}
        {insights?.listing?.item ? ` · ${insights.listing.item}` : ''}
      </Text>
      {insights && !insights.hasListing ? (
        <View style={styles.headerRow}>
          <Text style={[styles.cardText, { color: colors.warning }]}>{tt('noListing')}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={onLinkListing}>
            <Text style={[styles.linkText, { color: colors.primary }]}>{tt('linkListing')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      <View style={styles.metrics}>
        <Metric
          label={tt('totalCost')}
          value={formatMoney(composition?.total)}
          hint={composition ? (composition.proven ? tt('costProven') : tt('costEstimated')) : null}
          hintColor={composition?.proven ? colors.success : colors.warning}
          colors={colors}
        />
        <Metric label={tt('minimumPrice')} value={formatMoney(insights?.minimumPrice)} colors={colors} />
        <Metric label={tt('currentPrice')} value={formatMoney(insights?.currentPrice)} colors={colors} />
        <Metric label={tt('fullAge')} value={fullAgeLabel(insights)} colors={colors} />
        <Metric label={tt('promotions')} value={promotions === null ? '—' : String(promotions)} colors={colors} />
      </View>
    </View>
  );
}
