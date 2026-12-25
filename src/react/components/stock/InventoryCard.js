import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StockBadge } from './StockUi';
import styles from './stockUi.styles';
import { tt, stockCountText } from './i18n';
import { resolveInventoryDefaultMarks, resolveInventoryType } from '../../domain/inventoryStock';

export const formatProductTotal = total => {
  if (total === undefined) return tt('countingProducts');
  if (total === null) return tt('totalUnavailable');
  return stockCountText(total, 'unitProduct', 'unitProducts');
};

/** Type badge of a location (ui-products#79): text badge, dashed "Sem tipo" when the type is unknown. */
export const InventoryTypeBadge = ({ type, palette }) => {
  const resolved = resolveInventoryType(type);
  return <StockBadge label={resolved.shortLabel} tone={resolved.tone} dashed={!!resolved.dashed} palette={palette} />;
};

/** "Padrão de entrada" / "Padrão de saída" marks, separate from the type; null when there is none. */
export const InventoryDefaultMarks = ({ counts, palette }) => {
  const marks = resolveInventoryDefaultMarks(counts);
  if (marks.length === 0) return null;
  return (
    <View style={styles.cardMetaRow}>
      {marks.map(mark => <StockBadge key={mark.key} label={mark.label} tone="neutral" palette={palette} />)}
    </View>
  );
};

/** Card of one location: real type in a text badge, default marks and the number of products with balance. */
export default function InventoryCard({ inventory, total, defaultCounts, palette, onOpen }) {
  const type = resolveInventoryType(inventory?.type);
  return (
    <TouchableOpacity style={styles.card} onPress={onOpen} accessibilityRole="button" accessibilityLabel={tt('openBalancesOf', { name: inventory?.inventory })}>
      <View style={styles.cardTopRow}>
        <MaterialCommunityIcons name={type.icon} size={22} color={palette.tones[type.tone] || palette.textSecondary} />
        <Text style={[styles.cardTitle, { color: palette.text }]} numberOfLines={2}>{inventory?.inventory}</Text>
        <MaterialCommunityIcons name="chevron-right" size={20} color={palette.textSecondary} />
      </View>
      <View style={styles.cardMetaRow}>
        <InventoryTypeBadge type={inventory?.type} palette={palette} />
        <Text style={[styles.cardMeta, { color: palette.textSecondary }]}>{formatProductTotal(total)}</Text>
      </View>
      <InventoryDefaultMarks counts={defaultCounts} palette={palette} />
    </TouchableOpacity>
  );
}
