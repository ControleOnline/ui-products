import React from 'react';
import { Text, View } from 'react-native';
import styles from './stockUi.styles';
import { formatQuantity } from '../../domain/inventoryStock';
import { formatMissingNotice } from '../../domain/fullSuggestion';
import { tt } from './i18n';

const Cell = ({ label, value, strong, palette }) => (
  <View style={[styles.metricCell, { minWidth: 90 }]}>
    <Text style={[styles.metricLabel, { color: palette.textSecondary }]}>{label}</Text>
    <Text style={[styles.metricValue, { color: strong ? palette.primary : palette.text, fontSize: strong ? 20 : 16, fontWeight: '700' }]}>
      {value}
    </Text>
  </View>
);

/**
 * Top summary: ML sugere × Permitido × A enviar from the API `totals`. It describes the whole list the API
 * returned, so search and filters do not change it (Design/UX decision, ui-products#77).
 */
export default function FullSuggestionSummary({ totals, palette }) {
  if (!totals) return null;
  const missing = formatMissingNotice(totals.missing);
  return (
    <View style={[styles.filterBar, { backgroundColor: palette.surface, paddingTop: 4 }]} accessibilityLabel={tt('fullSummaryLabel')}>
      <View style={[styles.metricGrid, { borderWidth: 1, borderColor: palette.border, borderRadius: 12, padding: 12, marginTop: 0 }]}>
        <Cell label={tt('fullColMlSuggests')} value={formatQuantity(totals.mlSuggestion)} palette={palette} />
        <Cell label={tt('fullColAllowed')} value={formatQuantity(totals.commitment)} palette={palette} />
        <Cell label={tt('fullColToSend')} value={formatQuantity(totals.toSend)} strong palette={palette} />
        {!!missing && (
          <View style={[styles.metricCell, { minWidth: 160, justifyContent: 'center' }]}>
            <Text style={[styles.cardMeta, { color: palette.tones?.warning || palette.warning, fontWeight: '600' }]}>{missing}</Text>
          </View>
        )}
      </View>
    </View>
  );
}
