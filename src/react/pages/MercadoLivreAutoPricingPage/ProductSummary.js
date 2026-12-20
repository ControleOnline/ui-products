import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { formatMoney } from '@controleonline/ui-products/src/react/domain/productCostBreakdown';
import { BAND_LABELS } from './promoSections';
import styles from './styles';

const Metric = ({ label, value, hint, colors, hintColor }) => (
  <View style={[styles.metric, { borderColor: colors.border }]}>
    <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>{label}</Text>
    <Text style={[styles.metricValue, { color: colors.text }]}>{value}</Text>
    {hint ? <Text style={[styles.metricLabel, { color: hintColor || colors.textSecondary }]}>{hint}</Text> : null}
  </View>
);

const fullAgeLabel = insights => {
  if (!insights?.isFull) return 'Fora do Full';
  if (!insights.band) return 'Sem data de entrada';
  return `${insights.band.days} dias · ${BAND_LABELS[insights.band.key]}`;
};

export default function ProductSummary({ status, product, insights, colors, onRetry, onLinkListing }) {
  if (status === 'loading') {
    return (
      <View style={[styles.summary, { borderColor: colors.border, backgroundColor: colors.white }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (status === 'error') {
    return (
      <View style={[styles.summary, { borderColor: colors.error, backgroundColor: colors.white }]}>
        <Text style={[styles.cardText, { color: colors.error }]}>Não foi possível carregar os dados do produto.</Text>
        <TouchableOpacity accessibilityRole="button" onPress={onRetry} style={[styles.button, { borderWidth: 1, borderColor: colors.border, alignSelf: 'flex-start' }]}>
          <Text style={[styles.buttonText, { color: colors.text }]}>Tentar de novo</Text>
        </TouchableOpacity>
      </View>
    );
  }
  const composition = insights?.composition;
  const promotions = Array.isArray(insights?.listing?.promotions) ? insights.listing.promotions.length : null;
  return (
    <View testID="product-summary" style={[styles.summary, { borderColor: colors.border, backgroundColor: colors.white }]}>
      <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
        {product?.product || 'Produto'}
        {insights?.listing?.item ? ` · ${insights.listing.item}` : ''}
      </Text>
      {insights && !insights.hasListing ? (
        <View style={styles.headerRow}>
          <Text style={[styles.cardText, { color: colors.warning }]}>Produto sem anúncio no Mercado Livre.</Text>
          <TouchableOpacity accessibilityRole="button" onPress={onLinkListing}>
            <Text style={[styles.linkText, { color: colors.primary }]}>Vincular anúncio</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      <View style={styles.metrics}>
        <Metric
          label="Custo total"
          value={formatMoney(composition?.total)}
          hint={composition ? (composition.proven ? 'Comprovado' : 'Estimado') : null}
          hintColor={composition?.proven ? colors.success : colors.warning}
          colors={colors}
        />
        <Metric label="Preço mínimo" value={formatMoney(insights?.minimumPrice)} colors={colors} />
        <Metric label="Preço atual de venda" value={formatMoney(insights?.currentPrice)} colors={colors} />
        <Metric label="Idade no Full" value={fullAgeLabel(insights)} colors={colors} />
        <Metric label="Promoções" value={promotions === null ? '—' : String(promotions)} colors={colors} />
      </View>
    </View>
  );
}
