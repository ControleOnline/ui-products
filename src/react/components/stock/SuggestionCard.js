import React from 'react';
import { Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StockBadge } from './StockUi';
import styles from './stockUi.styles';
import { formatMoney, formatQuantity } from '../../domain/inventoryStock';

/** Supplier summary shown above the first product of each group. */
const GroupHeader = ({ row, palette }) => (
  <View style={[styles.groupHeader, { borderColor: palette.border, backgroundColor: palette.background }]}>
    <MaterialCommunityIcons name={row.supplierId ? 'truck-outline' : 'help-circle-outline'} size={16} color={palette.textSecondary} />
    <Text style={[styles.groupTitle, { color: palette.text }]} numberOfLines={1}>{row.supplierLabel}</Text>
    <Text style={[styles.groupMeta, { color: palette.textSecondary }]}>
      {row.groupNeeded} a comprar · lucro {formatMoney(row.groupProfit)}
    </Text>
  </View>
);

/** Card of one suggested product (phone). Selection is toggled by the row action below the card. */
export default function SuggestionCard({ row, selected, palette }) {
  const buyable = row.needed > 0;
  return (
    <View>
      {row.groupFirst && <GroupHeader row={row} palette={palette} />}
      <View style={styles.card}>
        <View style={styles.cardTopRow}>
          <MaterialCommunityIcons
            name={!buyable ? 'checkbox-blank-off-outline' : selected ? 'checkbox-marked' : 'checkbox-blank-outline'}
            size={20}
            color={selected ? palette.primary : palette.textSecondary}
            accessibilityLabel={selected ? 'Marcado para comprar' : 'Não marcado'}
          />
          <Text style={[styles.cardTitle, { color: palette.text }]} numberOfLines={2}>{row.productName}</Text>
          {buyable
            ? <Text style={[styles.cardNumber, { color: palette.text }]}>+{formatQuantity(row.needed)}</Text>
            : <StockBadge label="Em dia" tone="success" palette={palette} />}
        </View>
        <View style={styles.cardMetaRow}>
          {row.stock <= row.minimum && row.minimum > 0 && <StockBadge label="Abaixo do mínimo" tone="warning" palette={palette} />}
          <Text style={[styles.cardMeta, { color: palette.textSecondary }]}>
            {formatQuantity(row.stock)} no estoque · mín {formatQuantity(row.minimum)} · máx {formatQuantity(row.maximum)}
          </Text>
        </View>
        <Text style={[styles.cardMeta, { color: palette.textSecondary }]}>
          Vendidos {formatQuantity(row.sold)} · lucro {formatMoney(row.totalProfit)}
          {row.unitCost !== null ? ` · custo ${formatMoney(row.unitCost)}${row.costEstimated ? ' (est.)' : ''}` : ''}
        </Text>
        {(row.fullCommitment > 0 || row.fullStock !== null) && (
          <Text style={[styles.cardMeta, { color: palette.textSecondary }]}>
            Full: {row.fullStock !== null ? `${formatQuantity(row.fullStock)} no Full` : 'sem saldo informado'}
            {row.fullCommitment > 0 ? ` · enviar ${formatQuantity(row.fullCommitment)}` : ''}
          </Text>
        )}
      </View>
    </View>
  );
}
