import React from 'react';
import { Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { INVENTORY_DEFAULT_MARKS } from '../../domain/inventoryStock';

// Exit first, then entry: same order the product stock card always used.
const MARK_STYLE = {
  out: { icon: 'arrow-up-circle-outline', tone: 'warning' },
  in: { icon: 'arrow-down-circle-outline', tone: 'info' },
};
const ORDER = ['out', 'in'];

/**
 * "Padrão de entrada/saída" marks of one location on the product stock card (ui-products#79).
 * Colors come only from the theme palette (warning/info). They can be CSS variables on web, so the
 * badge is outlined instead of using a tinted background (no color math on them).
 * Labels are read at render time: the mark labels are translation getters, and reading them once at
 * module load would freeze the text before the translations arrive.
 */
export default function ProductDefaultMarkBadges({ isDefaultIn, isDefaultOut, palette, styles }) {
  const active = { in: !!isDefaultIn, out: !!isDefaultOut };
  const marks = ORDER
    .filter(key => active[key])
    .map(key => INVENTORY_DEFAULT_MARKS.find(mark => mark.key === key))
    .filter(Boolean);
  if (marks.length === 0) return null;

  return (
    <View style={styles.badgesRow}>
      {marks.map(mark => {
        const { icon, tone } = MARK_STYLE[mark.key];
        const color = palette?.[tone] || palette?.textSecondary;
        return (
          <View key={mark.key} style={[styles.badge, { borderWidth: 1, borderColor: color }]}>
            <MaterialCommunityIcons name={icon} size={10} color={color} />
            <Text style={[styles.badgeText, { color }]}>{mark.label}</Text>
          </View>
        );
      })}
    </View>
  );
}
