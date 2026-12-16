import React, {memo} from 'react';
import {Text, View} from 'react-native';
import {MARGIN_COLORS, resolveMarginBadge} from '@controleonline/ui-products/src/react/domain/autoManage';

// Profit margin of the product (price × current cost), ui-products#42; "(est.)" when the cost is estimated (#45).
const MarginBadge = ({product, compact = false}) => {
  const badge = resolveMarginBadge(product);
  const colors = MARGIN_COLORS[badge.level];
  return (
    <View
      accessibilityLabel={
        badge.margin === null
          ? 'Margem: sem custo'
          : `Margem ${badge.label}${badge.estimated ? ', custo estimado' : ''}`
      }
      style={{
        alignSelf: compact ? 'flex-end' : 'flex-start',
        backgroundColor: colors.background,
        borderRadius: 6,
        paddingHorizontal: 8,
        paddingVertical: 3,
      }}>
      <Text style={{color: colors.text, fontSize: 12, fontWeight: '700'}} numberOfLines={1}>
        {compact || badge.margin === null ? badge.label : `Margem ${badge.label}`}
      </Text>
    </View>
  );
};

export default memo(MarginBadge);
