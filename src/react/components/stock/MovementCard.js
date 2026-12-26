import React from 'react';
import { Text, View } from 'react-native';
import { StockBadge } from './StockUi';
import styles from './stockUi.styles';
import { tt } from './i18n';
import { MISSING_VALUE } from '../../domain/inventoryStock';

/** Card of one movement (phone): product, type badge, location, date and signed quantity. */
export default function MovementCard({ movement, palette }) {
  const quantityColor = movement.direction === 'in'
    ? palette.tones.success
    : movement.direction === 'out' ? palette.tones.danger : palette.text;
  return (
    <View style={styles.card}>
      <View style={styles.cardTopRow}>
        <Text style={[styles.cardTitle, { color: palette.text }]} numberOfLines={2}>{movement.productName}</Text>
        <Text
          style={[styles.cardNumber, { color: quantityColor }]}
          accessibilityLabel={`${movement.directionLabel} ${movement.quantityText}`}
        >
          {movement.signedQuantity}
        </Text>
      </View>
      <View style={styles.cardMetaRow}>
        {/* No badge without a type: an outlined "—" read as an empty tag (Design/UX on ui-products#76). */}
        {movement.type?.label && movement.type.label !== MISSING_VALUE
          ? <StockBadge label={movement.type.label} tone={movement.type.tone} dashed={movement.type.dashed} palette={palette} />
          : <Text style={[styles.cardMeta, { color: palette.textSecondary }]}>{MISSING_VALUE}</Text>}
        <Text style={[styles.cardMeta, { color: palette.textSecondary }]} numberOfLines={1}>{movement.location}</Text>
      </View>
      <Text style={[styles.cardMeta, { color: palette.textSecondary }]}>
        {movement.date}{movement.orderId ? ` · ${tt('orderNumber', { id: movement.orderId })}` : ''}
      </Text>
    </View>
  );
}
