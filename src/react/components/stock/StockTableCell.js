import React, { createContext, useContext } from 'react';
import { Text } from 'react-native';
import { buildStockColumn, resolveStockCellText } from '../../domain/stockColumns';

// DefaultTable re-renders its header when the column list changes, but the grid rows keep the column
// objects of their first render (no dates/locations and untranslated texts on desktop — QA on
// ui-products#76). Cells read the current column through this context instead; pages wrap the
// DefaultTable with <StockColumnsProvider columns={columns}>.
const StockColumnsContext = createContext(null);

export const StockColumnsProvider = ({ columns, children }) => (
  <StockColumnsContext.Provider value={columns}>{children}</StockColumnsContext.Provider>
);

// Same size/weight as DefaultInput's read text, so these cells match the other DefaultTable grids.
// Full width, not `flex: 1`: the DefaultTable cell is a column centered vertically, and `flex: 1` stretched
// the text to the row height, pinning it to the top of taller rows (Locais — Design/UX on ui-products#76).
/** Current version of a cell's column (falls back to the one DefaultTable handed the cell). */
export const useLiveStockColumn = column => {
  const columns = useContext(StockColumnsContext);
  return (Array.isArray(columns) && columns.find(item => item.name === column?.name)) || column;
};

const StockTextCell = ({ row, column }) => {
  const live = useLiveStockColumn(column);
  return (
    <Text
      numberOfLines={1}
      style={{ width: '100%', minWidth: 0, fontSize: 13, fontWeight: '600', color: live?.cellColor || undefined, textAlign: live?.align === 'right' ? 'right' : 'left' }}
    >
      {resolveStockCellText(live, row)}
    </Text>
  );
};

/** Read-only stock column drawn by StockTextCell (see domain/stockColumns for why). */
export const stockColumn = (name, label, cellText, { align = 'left', palette = null } = {}) =>
  buildStockColumn({ name, label, cellText, cellComponent: StockTextCell, align, color: palette?.text || null });

export default StockTextCell;
