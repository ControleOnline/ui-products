import React, { useMemo, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, useWindowDimensions } from 'react-native';
import { useStore } from '@store';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { resolveThemePalette } from '@controleonline/ui-layout/src/styles/branding';
import { colors } from '@controleonline/ui-layout/src/styles/colors';
import styles from './InventoryForm.styles';
import { INVENTORY_TYPES, isKnownInventoryType } from '../domain/inventoryStock';
import { tt, useStockTranslations } from './stock/i18n';

// Below this width the Tipo options use a 2-column grid; at or above it they share one row (ui-products#78).
const WIDE_BREAKPOINT = 768;

// Order and labels approved by Design/UX (ui-products#78), from the single type map of the domain
// (ui-products#79). No per-type color here: only theme tokens.
// The entries themselves, not copies: `label`/`help` are translation getters, and copying them at module
// load froze the raw keys ("typeInternal") before the translations arrived (QA on ui-products#76).
const TYPE_OPTIONS = INVENTORY_TYPES;

const InventoryForm = forwardRef(({ inventory, onSaved, onSavingChange }, ref) => {
  const inventoriesStore = useStore('inventories');
  const peopleStore = useStore('people');
  const themeStore = useStore('theme');
  // Re-render when the translations of the type options arrive (their texts are read on render).
  useStockTranslations();
  const { currentCompany } = peopleStore.getters;
  const { colors: themeColors } = themeStore.getters;
  const { width } = useWindowDimensions();
  const wide = width >= WIDE_BREAKPOINT;

  const palette = useMemo(
    () => resolveThemePalette(
      { ...(themeColors || {}), ...(currentCompany?.theme?.colors || {}) },
      colors,
    ),
    [themeColors, currentCompany?.id],
  );
  // menuActiveBackground is an optional theme token; fall back to the page background token.
  const selectedBackground = themeColors?.menuActiveBackground || palette.background;

  const [name, setName] = useState(inventory?.inventory || '');
  // A new location starts as Vendas. A saved location with an empty/legacy type ("default",
  // "warehouse") starts with no choice, so the user must pick a real type before saving (ui-products#79).
  const [type, setType] = useState(() => {
    if (isKnownInventoryType(inventory?.type)) return inventory.type;
    return inventory?.id ? '' : 'sales';
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const savingRef = useRef(false);

  const setSavingState = value => {
    savingRef.current = value;
    setSaving(value);
    onSavingChange?.(value);
  };

  const validate = () => {
    // Errors keep the text key and are translated on render: a text that arrives after the submit
    // (re-render from useStockTranslations) replaces the humanized key (ui-products#79 QA).
    const errs = {};
    if (!name.trim()) errs.name = 'locationNameRequired';
    if (!isKnownInventoryType(type)) errs.type = 'locationTypeRequired';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submit = async () => {
    // Ignore repeated taps on Salvar while a save is in flight.
    if (savingRef.current) return;
    if (!validate()) return;
    setSavingState(true);
    try {
      const payload = {
        inventory: name.trim(),
        type,
        people: `/people/${currentCompany.id}`,
      };
      if (inventory?.id) payload.id = inventory.id;
      const saved = await inventoriesStore.actions.save(payload);
      setSavingState(false);
      onSaved?.(saved);
    } catch (e) {
      const msg = e?.response?.data?.['hydra:description'] || e?.message || '';
      // The filled data stays in the form so the user can retry.
      setErrors({ general: msg || true });
      setSavingState(false);
    }
  };

  useImperativeHandle(ref, () => ({ submit, isSaving: () => savingRef.current }));

  // Arrow keys move the selection inside the radio group on web.
  const handleTypeKeyDown = event => {
    const key = event?.nativeEvent?.key || event?.key;
    const step = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 0;
    if (!step || saving) return;
    event.preventDefault?.();
    const index = TYPE_OPTIONS.findIndex(opt => opt.value === type);
    const next = TYPE_OPTIONS[(index + step + TYPE_OPTIONS.length) % TYPE_OPTIONS.length];
    setType(next.value);
  };

  return (
    <View style={styles.container}>
      {!!errors.general && (
        <View
          style={[styles.errorBanner, { borderColor: palette.error }]}
          accessibilityRole="alert"
        >
          <MaterialCommunityIcons name="alert-circle-outline" size={18} color={palette.error} />
          <View style={styles.errorBannerBody}>
            <Text style={[styles.errorBannerTitle, { color: palette.error }]}>
              {tt('locationSaveError')}
            </Text>
            {typeof errors.general === 'string' && (
              <Text style={[styles.errorBannerText, { color: palette.text }]}>{errors.general}</Text>
            )}
            <Text style={[styles.errorBannerText, { color: palette.textSecondary }]}>
              {tt('locationSaveErrorHint')}
            </Text>
          </View>
        </View>
      )}

      <View style={styles.field}>
        <Text style={[styles.label, { color: palette.text }]}>
          {tt('locationName')} <Text style={{ color: palette.error }}>*</Text>
        </Text>
        <TextInput
          style={[
            styles.input,
            { color: palette.text, backgroundColor: palette.background, borderColor: palette.border },
            !!errors.name && { borderColor: palette.error },
          ]}
          value={name}
          editable={!saving}
          onChangeText={v => {
            setName(v);
            setErrors(p => ({ ...p, name: undefined }));
          }}
          placeholder={tt('locationNamePlaceholder')}
          placeholderTextColor={palette.textSecondary}
          accessibilityLabel={tt('locationName')}
        />
        {!!errors.name && (
          <Text style={[styles.fieldError, { color: palette.error }]}>{tt(errors.name)}</Text>
        )}
      </View>

      <View style={styles.field}>
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: palette.text }]} nativeID="inventory-type-label">
            {tt('locationType')} <Text style={{ color: palette.error }}>*</Text>
          </Text>
          <TouchableOpacity
            onPress={() => setHelpOpen(open => !open)}
            style={styles.helpButton}
            accessibilityRole="button"
            accessibilityLabel={tt('locationTypeHelpButton')}
            accessibilityState={{ expanded: helpOpen }}
          >
            <MaterialCommunityIcons name="help-circle-outline" size={20} color={palette.textSecondary} />
          </TouchableOpacity>
        </View>

        {helpOpen && (
          <View style={[styles.helpBox, { backgroundColor: palette.background, borderColor: palette.border }]}>
            {TYPE_OPTIONS.map(opt => (
              <Text key={opt.value} style={[styles.helpText, { color: palette.textSecondary }]}>
                <Text style={[styles.helpTextStrong, { color: palette.text }]}>{opt.label}: </Text>
                {opt.help}
              </Text>
            ))}
          </View>
        )}

        <View
          style={[styles.typeGroup, wide ? styles.typeGroupWide : styles.typeGroupCompact]}
          accessibilityRole="radiogroup"
          accessibilityLabel={tt('locationType')}
          aria-labelledby="inventory-type-label"
          onKeyDown={handleTypeKeyDown}
        >
          {TYPE_OPTIONS.map(opt => {
            const active = type === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                style={[
                  styles.typeOption,
                  wide ? styles.typeOptionWide : styles.typeOptionCompact,
                  { borderColor: palette.border, backgroundColor: palette.background },
                  active && [styles.typeOptionActive, { borderColor: palette.primary, backgroundColor: selectedBackground }],
                  saving && styles.typeOptionDisabled,
                ]}
                onPress={() => { setType(opt.value); setErrors(prev => ({ ...prev, type: undefined })); }}
                disabled={saving}
                activeOpacity={0.75}
                accessibilityRole="radio"
                accessibilityLabel={opt.label}
                accessibilityState={{ checked: active, disabled: saving }}
              >
                <MaterialCommunityIcons
                  name={active ? 'check-circle' : opt.icon}
                  size={18}
                  color={active ? palette.primary : palette.textSecondary}
                />
                {/* No numberOfLines and no fixed width: long labels wrap instead of overflowing. */}
                <Text
                  style={[
                    styles.typeOptionText,
                    { color: active ? palette.text : palette.textSecondary },
                    active && styles.typeOptionTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {!!errors.type && (
          <Text style={[styles.fieldError, { color: palette.error }]} accessibilityRole="alert">{tt(errors.type)}</Text>
        )}
      </View>

    </View>
  );
});

export default InventoryForm;
