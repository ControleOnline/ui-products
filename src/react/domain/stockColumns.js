// Column definitions for the DefaultTable grids of the stock screens (ui-products#76). Pure (no React) so
// node --test covers the rules below.
//
// 1. Cell text: DefaultTableInput resolves the column of a cell from the *store* columns, not from the
//    presentation columns, so a computed column (date/type of the order, location name, product totals)
//    rendered "-". Each stock column therefore carries `cellText(row)` and is drawn by the page's
//    `cellComponent`, which receives this presentation column directly.
// 2. Header text: DefaultTable first tries `t(store, 'label', name)`; for a camelCase name without a revised
//    row the formatted key ("Order Date") wins over our translated label. A single lowercase word is
//    rejected by that check, so the header shows `label` (products/stock translation).

export const STOCK_COLUMN_NAME = /^[a-z]+$/;

export const isStockColumnName = name => STOCK_COLUMN_NAME.test(String(name || ''));

/**
 * Read-only DefaultTable column. `cellText(row)` returns the text of the cell; `cellComponent` is the React
 * cell that draws it (injected by the caller so this module stays free of React).
 */
export const buildStockColumn = ({ name, label, cellText, cellComponent, align = 'left', color = null }) => {
  if (!isStockColumnName(name)) {
    throw new Error(`Stock column name must be a single lowercase word: "${name}"`);
  }
  if (typeof cellText !== 'function') {
    throw new Error(`Stock column "${name}" needs cellText(row)`);
  }
  return { name, label, align, sortable: false, filter: false, editable: false, cellText, cellComponent, cellColor: color };
};

/** Text of a stock cell: empty values show the em dash used by the cards. */
export const resolveStockCellText = (column, row) => {
  const text = column?.cellText ? column.cellText(row) : '';
  return text === null || text === undefined || String(text).trim() === '' ? '—' : String(text);
};
