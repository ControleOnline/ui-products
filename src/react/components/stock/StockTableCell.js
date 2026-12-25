import React from 'react';
import { Text } from 'react-native';
import { buildStockColumn, resolveStockCellText } from '../../domain/stockColumns';

// Same size/weight as DefaultInput's read text, so these cells match the other DefaultTable grids.
const StockTextCell = ({ row, column }) => (
  <Text
    numberOfLines={1}
    style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: '600', color: column?.cellColor || undefined, textAlign: column?.align === 'right' ? 'right' : 'left' }}
  >
    {resolveStockCellText(column, row)}
  </Text>
);

/** Read-only stock column drawn by StockTextCell (see domain/stockColumns for why). */
export const stockColumn = (name, label, cellText, { align = 'left', palette = null } = {}) =>
  buildStockColumn({ name, label, cellText, cellComponent: StockTextCell, align, color: palette?.text || null });

export default StockTextCell;
