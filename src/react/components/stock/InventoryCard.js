import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StockBadge } from './StockUi';
import styles from './stockUi.styles';
import { resolveInventoryType } from '../../domain/inventoryStock';

export const formatProductTotal = total => {
  if (total === undefined) return 'Contando produtos…';
  if (total === null) return 'Total indisponível';
  return `${total.toLocaleString('pt-BR')} ${total === 1 ? 'produto' : 'produtos'}`;
};

/** Card of one location: real type in a text badge and the number of products with balance. */
export default function InventoryCard({ inventory, total, palette, onOpen }) {
  const type = resolveInventoryType(inventory?.type);
  return (
    <TouchableOpacity style={styles.card} onPress={onOpen} accessibilityRole="button" accessibilityLabel={`Abrir saldos de ${inventory?.inventory}`}>
      <View style={styles.cardTopRow}>
        <MaterialCommunityIcons name={type.icon} size={22} color={palette.tones[type.tone] || palette.textSecondary} />
        <Text style={[styles.cardTitle, { color: palette.text }]} numberOfLines={2}>{inventory?.inventory}</Text>
        <MaterialCommunityIcons name="chevron-right" size={20} color={palette.textSecondary} />
      </View>
      <View style={styles.cardMetaRow}>
        <StockBadge label={type.label} tone={type.tone} palette={palette} />
        <Text style={[styles.cardMeta, { color: palette.textSecondary }]}>{formatProductTotal(total)}</Text>
      </View>
    </TouchableOpacity>
  );
}
