import React from 'react';
import { Text, View } from 'react-native';
import { StockBadge } from './StockUi';
import styles from './stockUi.styles';
import { formatQuantity, isBelowMinimum, resolveProductName } from '../../domain/inventoryStock';

/** Card of one product balance (phone). "No Mercado Livre" only on the Full location. */
export default function BalanceCard({ row, palette, showExternal = false, noInventory = false }) {
  const product = row?.product && typeof row.product === 'object' ? row.product : null;
  const below = !noInventory && isBelowMinimum(row);
  const metrics = noInventory ? [] : [
    { label: 'Vendas', value: row.sales },
    { label: 'Pedidos', value: row.purchases },
    { label: 'Trânsito', value: row.transit },
    { label: 'Mínimo', value: row.minimum },
    { label: 'Máximo', value: row.maximum },
  ];
  return (
    <View style={styles.card}>
      <View style={styles.cardTopRow}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.cardTitle, { color: palette.text }]} numberOfLines={2}>
            {resolveProductName(noInventory ? row : row?.product)}
          </Text>
          {!!product?.sku && <Text style={[styles.cardMeta, { color: palette.textSecondary }]}>SKU {product.sku}</Text>}
        </View>
        {!noInventory && (
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.cardNumber, { color: below ? palette.tones.warning : palette.text }]}>{formatQuantity(row.available)}</Text>
            <Text style={[styles.metricLabel, { color: palette.textSecondary }]}>disponível</Text>
            {showExternal && (
              <Text style={[styles.cardMeta, { color: palette.textSecondary }]}>
                No Mercado Livre: {formatQuantity(row.externalStock ?? row.external_stock)}
              </Text>
            )}
          </View>
        )}
      </View>
      {(below || (row.autoManageStock && !noInventory)) && (
        <View style={styles.cardMetaRow}>
          {below && <StockBadge label="Abaixo do mínimo" tone="warning" palette={palette} />}
          {!!row.autoManageStock && <StockBadge label="Auto gestão" tone="brand" palette={palette} />}
        </View>
      )}
      {metrics.length > 0 && (
        <View style={styles.metricGrid}>
          {metrics.map(metric => (
            <View key={metric.label} style={styles.metricCell}>
              <Text style={[styles.metricLabel, { color: palette.textSecondary }]}>{metric.label}</Text>
              <Text style={[styles.metricValue, { color: palette.text }]}>{formatQuantity(metric.value)}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
