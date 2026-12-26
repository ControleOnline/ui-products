import { StyleSheet } from 'react-native';

// Neutral surfaces only; every accent color comes from the theme palette at render time
// (web theme colors are CSS variables, so no color math here).
const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  headerText: { flex: 1, minWidth: 0 },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  headerContext: { fontSize: 13, marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  helpButton: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  helpText: { fontSize: 13, lineHeight: 18, paddingHorizontal: 16, paddingBottom: 8 },
  primaryButton: { minHeight: 40, paddingHorizontal: 16, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  primaryButtonText: { fontSize: 14, fontWeight: '700' },
  secondaryButton: { minHeight: 36, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  secondaryButtonText: { fontSize: 13, fontWeight: '600' },

  filterBar: { paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 8 },
  filterRowScroll: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 16 },
  selectWrap: { minWidth: 150, flexGrow: 1, flexBasis: 150, maxWidth: 260 },
  selectLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  selectButton: { minHeight: 40, borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  selectValue: { flex: 1, fontSize: 14 },
  chip: { minHeight: 32, borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 4 },
  chipText: { fontSize: 13, fontWeight: '600' },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end' },
  // Dim layer painted with the theme text token at render time (no color math on CSS variables).
  sheetDim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.45 },
  sheetBackdropCentered: { justifyContent: 'center', alignItems: 'center' },
  sheet: { borderTopLeftRadius: 12, borderTopRightRadius: 12, paddingVertical: 8, maxHeight: '70%' },
  sheetCentered: { borderRadius: 12, width: 360, maxWidth: '92%' },
  sheetTitle: { fontSize: 15, fontWeight: '700', paddingHorizontal: 16, paddingVertical: 12 },
  sheetOption: { minHeight: 44, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetOptionText: { fontSize: 14 },

  badge: { alignSelf: 'flex-start', borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 12, fontWeight: '700' },

  alert: { marginHorizontal: 16, marginVertical: 8, borderRadius: 12, borderWidth: 1, padding: 16, gap: 8 },
  alertTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  alertTitle: { fontSize: 15, fontWeight: '700', flex: 1 },
  alertText: { fontSize: 13, lineHeight: 18 },
  alertActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  alertDetails: { fontSize: 12, fontFamily: 'monospace', lineHeight: 16 },
  linkText: { fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' },

  card: { padding: 12, gap: 6 },
  cardTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '700' },
  cardMeta: { fontSize: 12 },
  cardMetaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  cardNumber: { fontSize: 16, fontWeight: '700', textAlign: 'right' },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  metricCell: { minWidth: 72, flexGrow: 1 },
  metricLabel: { fontSize: 11 },
  metricValue: { fontSize: 14, fontWeight: '600' },

  groupHeader: { borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  groupTitle: { flex: 1, fontSize: 14, fontWeight: '700' },
  groupMeta: { fontSize: 12 },
  selectionFooter: { borderTopWidth: 1, paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  selectionFooterRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  selectionSummary: { flex: 1, fontSize: 13, minWidth: 180 },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 88, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 12 },
  toastText: { fontSize: 14, fontWeight: '600' },
});

export default styles;
