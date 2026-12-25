import { StyleSheet } from 'react-native';

// Colors come from the theme palette in InventoryForm.js; only layout lives here (ui-products#78).
const styles = StyleSheet.create({
  container: { gap: 16 },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
  },
  errorBannerBody: { flex: 1, gap: 2 },
  errorBannerTitle: { fontSize: 14, fontWeight: '700' },
  errorBannerText: { fontSize: 13 },

  field: { gap: 8 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  label: { fontSize: 13, fontWeight: '600' },
  helpButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpBox: { gap: 6, borderWidth: 1, borderRadius: 10, padding: 12 },
  helpText: { fontSize: 13, lineHeight: 18 },
  helpTextStrong: { fontWeight: '700' },

  input: {
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  fieldError: { fontSize: 12 },

  typeGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeGroupCompact: {},
  typeGroupWide: {},
  typeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  // Phone: two columns; the odd last option grows to fill its row.
  typeOptionCompact: { flexBasis: '45%', flexGrow: 1, flexShrink: 1, minWidth: 0 },
  // Desktop: all options on one row; flexWrap on the group is the fallback for narrow modals.
  typeOptionWide: { flexBasis: 0, flexGrow: 1, flexShrink: 1, minWidth: 120 },
  typeOptionActive: { borderWidth: 2 },
  typeOptionDisabled: { opacity: 0.6 },
  typeOptionText: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  typeOptionTextActive: { fontWeight: '700' },

  savingText: { fontSize: 13 },
});

export default styles;
