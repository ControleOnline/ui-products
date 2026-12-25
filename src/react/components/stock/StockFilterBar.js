import React, { useState } from 'react';
import { Modal, ScrollView, Text, TextInput, TouchableOpacity, TouchableWithoutFeedback, View, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import styles from './stockUi.styles';
import { tt } from './i18n';

const COMPACT_BREAKPOINT = 768;

const optionLabel = (options, value) =>
  (options.find(option => String(option.value) === String(value ?? '')) || options[0] || {}).label || '';

/** Choice list: bottom sheet on the phone, centered dialog on the desktop. */
const SelectSheet = ({ select, onClose, palette, compact }) => (
  <Modal transparent visible animationType="fade" onRequestClose={onClose}>
    <TouchableWithoutFeedback onPress={onClose}>
      <View style={[styles.sheetBackdrop, !compact && styles.sheetBackdropCentered]}>
        <View style={[styles.sheetDim, { backgroundColor: palette.text }]} pointerEvents="none" />
        <TouchableWithoutFeedback>
          <View style={[styles.sheet, !compact && styles.sheetCentered, { backgroundColor: palette.surface }]}>
            <Text style={[styles.sheetTitle, { color: palette.text }]}>{select.label}</Text>
            <ScrollView>
              {select.options.map(option => {
                const active = String(option.value) === String(select.value ?? '');
                return (
                  <TouchableOpacity
                    key={String(option.value)}
                    style={styles.sheetOption}
                    onPress={() => { select.onChange(option.value); onClose(); }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                  >
                    <Text style={[styles.sheetOptionText, { color: palette.text, fontWeight: active ? '700' : '400' }]}>{option.label}</Text>
                    {active && <MaterialCommunityIcons name="check" size={18} color={palette.primary} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableWithoutFeedback>
      </View>
    </TouchableWithoutFeedback>
  </Modal>
);

const ToggleChip = ({ toggle, palette }) => (
  <TouchableOpacity
    style={[styles.chip, {
      borderColor: toggle.active ? palette.primary : palette.border,
      backgroundColor: palette.surface,
    }]}
    onPress={toggle.onToggle}
    accessibilityRole="switch"
    accessibilityState={{ checked: !!toggle.active }}
  >
    {toggle.active && <MaterialCommunityIcons name="check" size={14} color={palette.primary} />}
    <Text style={[styles.chipText, { color: toggle.active ? palette.primary : palette.text }]}>{toggle.label}</Text>
  </TouchableOpacity>
);

/**
 * One filter bar for the four stock screens: required choices are labelled dropdowns
 * (Local, Tipo, Período, Fornecedor…), on/off filters are chips. On the phone a non-default
 * choice also shows as a removable chip. `search` (optional) adds a text field before the dropdowns.
 */
export default function StockFilterBar({ selects = [], toggles = [], search = null, palette }) {
  const { width } = useWindowDimensions();
  const compact = width <= COMPACT_BREAKPOINT;
  const [openKey, setOpenKey] = useState(null);
  const openSelect = selects.find(select => select.key === openKey) || null;
  const applied = selects.filter(select => select.clearable !== false && String(select.value ?? '') !== String(select.defaultValue ?? ''));

  return (
    <View style={[styles.filterBar, { backgroundColor: palette.surface }]}>
      <View style={styles.filterRow}>
        {!!search && (
          <View style={[styles.selectWrap, { maxWidth: 360, flexBasis: 220 }]}>
            <Text style={[styles.selectLabel, { color: palette.textSecondary }]}>{search.label || tt('search')}</Text>
            <View style={[styles.selectButton, { borderColor: palette.border, backgroundColor: palette.surface }]}>
              <MaterialCommunityIcons name="magnify" size={18} color={palette.textSecondary} />
              <TextInput
                style={[styles.selectValue, { color: palette.text, paddingVertical: 8 }]}
                value={search.value}
                onChangeText={search.onChange}
                placeholder={search.placeholder}
                placeholderTextColor={palette.textSecondary}
                accessibilityLabel={search.label || tt('search')}
                autoCorrect={false}
              />
              {!!search.value && (
                <TouchableOpacity onPress={() => search.onChange('')} accessibilityRole="button" accessibilityLabel={tt('clearSearch')}>
                  <MaterialCommunityIcons name="close" size={16} color={palette.textSecondary} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
        {selects.map(select => (
          <View key={select.key} style={styles.selectWrap}>
            <Text style={[styles.selectLabel, { color: palette.textSecondary }]}>{select.label}</Text>
            <TouchableOpacity
              style={[styles.selectButton, { borderColor: palette.border, backgroundColor: palette.surface }]}
              onPress={() => setOpenKey(select.key)}
              accessibilityRole="button"
              accessibilityLabel={`${select.label}: ${optionLabel(select.options, select.value)}`}
            >
              <Text style={[styles.selectValue, { color: palette.text }]} numberOfLines={1}>
                {optionLabel(select.options, select.value)}
              </Text>
              <MaterialCommunityIcons name="chevron-down" size={18} color={palette.textSecondary} />
            </TouchableOpacity>
          </View>
        ))}
      </View>
      {(toggles.length > 0 || (compact && applied.length > 0)) && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRowScroll}>
          {toggles.map(toggle => <ToggleChip key={toggle.key} toggle={toggle} palette={palette} />)}
          {compact && applied.map(select => (
            <TouchableOpacity
              key={`applied-${select.key}`}
              style={[styles.chip, { borderColor: palette.primary, backgroundColor: palette.surface }]}
              onPress={() => select.onChange(select.defaultValue ?? '')}
              accessibilityRole="button"
              accessibilityLabel={tt('removeFilter', { name: select.label })}
            >
              <Text style={[styles.chipText, { color: palette.primary }]}>{optionLabel(select.options, select.value)}</Text>
              <MaterialCommunityIcons name="close" size={14} color={palette.primary} />
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
      {!!openSelect && (
        <SelectSheet select={openSelect} onClose={() => setOpenKey(null)} palette={palette} compact={compact} />
      )}
    </View>
  );
}
