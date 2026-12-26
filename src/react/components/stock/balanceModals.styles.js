import { StyleSheet } from 'react-native';

// Layout of the Movimentar / Editar saldo modals (ui-products#76). No colors here: every color comes from
// useStockPalette at render time (web theme colors are CSS variables, so no color math either).
const styles = StyleSheet.create({
  modal: { justifyContent: 'flex-end' },
  container: { borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '92%', width: '100%' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    paddingHorizontal: 24, paddingVertical: 20, borderBottomWidth: 1,
  },
  headerText: { flex: 1 },
  title: { fontSize: 20, fontWeight: '800' },
  subtitle: { fontSize: 13, marginTop: 2 },
  closeBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
  scroll: { flexShrink: 1 },
  body: { padding: 24, gap: 18 },

  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, padding: 12, borderWidth: 1 },
  errorText: { fontSize: 13, flex: 1 },

  balanceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12 },
  balanceLabel: { fontSize: 13, fontWeight: '600' },
  balanceValue: { fontSize: 22, fontWeight: '800' },

  opsRow: { flexDirection: 'row', gap: 8 },
  opChip: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 12, borderRadius: 12, borderWidth: 1.5 },
  opLabel: { fontSize: 11, fontWeight: '700', textAlign: 'center' },

  field: { gap: 6 },
  fieldsRow: { flexDirection: 'row', gap: 12 },
  fieldFlex: { flex: 1, gap: 6 },
  fieldLabel: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  qtyInput: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 14, fontSize: 24, fontWeight: '800', textAlign: 'center' },
  limitInput: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, fontSize: 18, fontWeight: '700', textAlign: 'center' },

  infoBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 10, padding: 12 },
  infoText: { fontSize: 13, flex: 1, lineHeight: 18 },

  footer: { flexDirection: 'row', gap: 12, paddingHorizontal: 24, paddingVertical: 16, borderTopWidth: 1 },
  cancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  cancelText: { fontSize: 15, fontWeight: '600' },
  confirmBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  confirmText: { fontSize: 15, fontWeight: '700' },
  busy: { opacity: 0.7 },
});

export default styles;
