import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StockBadge } from './StockUi';
import styles from './stockUi.styles';
import { formatQuantity } from '../../domain/inventoryStock';
import { formatAllowedRule, formatMissingNotice, formatSku } from '../../domain/fullSuggestion';
import { tt } from './i18n';

const Metric = ({ label, value, hint, palette }) => (
  <View style={[styles.metricCell, { flexBasis: '30%' }]}>
    <Text style={[styles.metricLabel, { color: palette.textSecondary }]}>{label}</Text>
    <Text style={[styles.metricValue, { color: palette.text }]}>{value}</Text>
    {!!hint && <Text style={[styles.metricLabel, { color: palette.textSecondary }]}>{hint}</Text>}
  </View>
);

/** "Falta N na loja" notice: the gap goes to the purchase suggestion, with a link to it. */
export const MissingNotice = ({ missing, palette, onOpenPurchase }) => {
  const notice = formatMissingNotice(missing);
  if (!notice) return null;
  const warning = palette.tones?.warning || palette.warning;
  return (
    <View style={[styles.cardMetaRow, { borderLeftWidth: 3, borderLeftColor: warning, paddingLeft: 8 }]}>
      <MaterialCommunityIcons name="alert-outline" size={14} color={warning} />
      <Text style={[styles.cardMeta, { color: palette.text, flexShrink: 1 }]}>{tt('fullMissingGoesToPurchase', { notice })}</Text>
      {!!onOpenPurchase && (
        <TouchableOpacity onPress={onOpenPurchase} accessibilityRole="link" accessibilityLabel={tt('fullSeeInPurchase')}>
          <Text style={[styles.linkText, { color: palette.primary }]}>{tt('fullSee')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

/** Card of one Full stock (phone): "A enviar" in front, then why (ML sugere, Permitido) and the balances. */
export default function FullSuggestionCard({ row, palette, onOpenPurchase }) {
  const allowedRule = formatAllowedRule(row);
  return (
    <View style={styles.card}>
      <View style={styles.cardTopRow}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.cardTitle, { color: palette.text }]} numberOfLines={2}>{row.productName}</Text>
          {!!row.sku && <Text style={[styles.cardMeta, { color: palette.textSecondary }]}>{formatSku(row.sku)}</Text>}
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.metricLabel, { color: palette.textSecondary }]}>{tt('fullColToSend')}</Text>
          <Text style={[styles.cardNumber, { color: row.toSend > 0 ? palette.primary : palette.textSecondary, fontSize: 22 }]}>
            {formatQuantity(row.toSend)}
          </Text>
        </View>
      </View>
      {row.urgent && <StockBadge label={tt('fullBelowMinimum')} tone="danger" palette={palette} />}
      <View style={styles.metricGrid}>
        <Metric
          label={tt('fullColInFull')}
          value={formatQuantity(row.fullAvailable)}
          hint={tt('fullMlHint', { quantity: formatQuantity(row.fullExternalStock) })}
          palette={palette}
        />
        <Metric label={tt('fullColMlSuggests')} value={formatQuantity(row.mlSuggestion)} palette={palette} />
        <Metric label={tt('fullColAllowed')} value={formatQuantity(row.commitment)} hint={allowedRule} palette={palette} />
        <Metric label={tt('fullColRange')} value={`${formatQuantity(row.fullMinimum)} / ${formatQuantity(row.fullMaximum)}`} palette={palette} />
        <Metric label={tt('fullColInStore')} value={formatQuantity(row.ownAvailable)} palette={palette} />
        <Metric label={tt('fullColSold')} value={formatQuantity(row.fullUnitsSold)} palette={palette} />
      </View>
      <MissingNotice missing={row.missing} palette={palette} onOpenPurchase={onOpenPurchase} />
    </View>
  );
}
