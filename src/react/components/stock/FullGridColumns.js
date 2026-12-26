import React from 'react';
import { Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { stockColumn, useLiveStockColumn } from './StockTableCell';
import { resolveStockCellText } from '../../domain/stockColumns';
import { FULL_GRID_COLUMNS, formatMissingNotice } from '../../domain/fullSuggestion';
import { tt } from './i18n';

/**
 * "Na loja" cell: the store balance plus a warning icon when the store lacks units for the Full. The grid has
 * no row actions: DefaultTable also draws them as a footer strip under each phone card, which showed the
 * notice twice and left empty strips (Design/UX on ui-products#77). The full notice text stays in the
 * accessibility label here, in the phone card and in the summary above the grid.
 */
const FullInStoreCell = ({ row, column }) => {
  const live = useLiveStockColumn(column);
  const text = resolveStockCellText(live, row);
  const notice = formatMissingNotice(row?.missing);
  return (
    <View
      style={{ width: '100%', minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}
      accessibilityLabel={notice ? `${text} · ${notice}` : text}
    >
      {!!notice && <MaterialCommunityIcons name="alert-outline" size={14} color={live?.warningColor || undefined} />}
      <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '600', color: live?.cellColor || undefined, textAlign: 'right' }}>
        {text}
      </Text>
    </View>
  );
};

/** DefaultTable presentation columns of the Sugestão do Full, with the headers translated now. */
export const buildFullGridColumns = palette => FULL_GRID_COLUMNS.map(({ name, key, align, text }) => {
  const column = stockColumn(name, tt(key), text, { align, palette });
  if (name !== 'instore') return column;
  return { ...column, cellComponent: FullInStoreCell, warningColor: palette?.tones?.warning || palette?.warning || null };
});

export default buildFullGridColumns;
