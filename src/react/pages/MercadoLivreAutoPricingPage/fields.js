import React, { createContext, useContext, useState } from 'react';
import { Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { getPath, isOverridden } from '@controleonline/ui-products/src/react/domain/mercadoLivreAutoPricing';
import { tt } from './i18n';
import styles from './styles';

// Shared form state: draft (effective values), scope ('company' | 'product'), product override, palette,
// field errors and setters. Each field shows the inheritance state in the product scope.
export const AutoPricingFormContext = createContext(null);

export const useAutoPricingForm = () => useContext(AutoPricingFormContext);

const HelpToggle = ({ help, colors }) => {
  const [open, setOpen] = useState(false);
  if (!help) return null;
  return (
    <>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={tt('help')}
        onPress={() => setOpen(value => !value)}
        hitSlop={8}
      >
        <Text style={[styles.fieldHelp, { color: colors.primary, fontWeight: '700' }]}>?</Text>
      </TouchableOpacity>
      {open ? <Text style={[styles.fieldHelp, { color: colors.textSecondary, width: '100%' }]}>{help}</Text> : null}
    </>
  );
};

export const FieldShell = ({ path, label, help, children }) => {
  const { scope, override, resetValue, errors, colors } = useAutoPricingForm();
  const custom = scope === 'product' && isOverridden(override, path);
  const error = errors?.[path];
  return (
    <View style={styles.field} testID={`field-${path}`}>
      <View style={styles.fieldHeader}>
        <View style={[styles.fieldLabelWrap, { flexWrap: 'wrap' }]}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>{label}</Text>
          <HelpToggle help={help} colors={colors} />
        </View>
        {scope === 'product' ? (
          <View style={styles.inheritRow}>
            <Text
              style={[
                styles.inheritTag,
                { color: custom ? colors.primary : colors.textSecondary, backgroundColor: colors.background },
              ]}
            >
              {custom ? tt('customValue') : tt('companyDefault')}
            </Text>
            {custom ? (
              <TouchableOpacity accessibilityRole="button" onPress={() => resetValue(path)}>
                <Text style={[styles.linkText, { color: colors.primary }]}>{tt('useDefault')}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </View>
      {children}
      {error ? <Text style={[styles.fieldError, { color: colors.error }]}>{tt(error)}</Text> : null}
    </View>
  );
};

export const SwitchField = ({ path, label, help }) => {
  const { draft, setValue, colors } = useAutoPricingForm();
  const value = Boolean(getPath(draft, path));
  return (
    <FieldShell path={path} label={label} help={help}>
      <View style={styles.inputRow}>
        <Switch
          accessibilityLabel={label}
          value={value}
          onValueChange={next => setValue(path, next)}
          trackColor={{ true: colors.switchOnTrack, false: colors.switchOffTrack }}
          thumbColor={value ? colors.switchOnThumb : colors.switchOffThumb}
          ios_backgroundColor={colors.switchOffTrack}
        />
        <Text style={[styles.suffix, { color: colors.text }]}>{value ? tt('on') : tt('off')}</Text>
      </View>
    </FieldShell>
  );
};

export const NumberField = ({ path, label, help, suffix = '%', prefix }) => {
  const { draft, setValue, colors } = useAutoPricingForm();
  const value = getPath(draft, path);
  return (
    <FieldShell path={path} label={label} help={help}>
      <View style={styles.inputRow}>
        {prefix ? <Text style={[styles.suffix, { color: colors.textSecondary }]}>{prefix}</Text> : null}
        <TextInput
          accessibilityLabel={label}
          value={value === null || value === undefined ? '' : String(value).replace('.', ',')}
          onChangeText={text => setValue(path, text)}
          keyboardType="decimal-pad"
          style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
        />
        {suffix ? <Text style={[styles.suffix, { color: colors.textSecondary }]}>{suffix}</Text> : null}
      </View>
    </FieldShell>
  );
};

export const OptionsField = ({ path, label, help, options }) => {
  const { draft, setValue, colors } = useAutoPricingForm();
  const value = getPath(draft, path);
  return (
    <FieldShell path={path} label={label} help={help}>
      <View style={styles.options} accessibilityRole="radiogroup">
        {options.map(option => {
          const selected = option.value === value;
          return (
            <TouchableOpacity
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setValue(path, option.value)}
              style={[
                styles.option,
                {
                  borderColor: selected ? colors.primary : colors.border,
                  backgroundColor: selected ? colors.primary : colors.surface,
                },
              ]}
            >
              <Text style={[styles.optionText, { color: selected ? colors.onPrimary : colors.text }]}>{option.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </FieldShell>
  );
};

export const Card = ({ title, text, children, testID }) => {
  const { colors } = useAutoPricingForm();
  return (
    <View testID={testID} style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      {title ? <Text accessibilityRole="header" style={[styles.cardTitle, { color: colors.text }]}>{title}</Text> : null}
      {text ? <Text style={[styles.cardText, { color: colors.textSecondary }]}>{text}</Text> : null}
      {children}
    </View>
  );
};

export const Notice = ({ tone = 'info', title, text }) => {
  const { colors } = useAutoPricingForm();
  const color = { info: colors.info, warning: colors.warning, error: colors.error, success: colors.success }[tone];
  return (
    <View style={[styles.notice, { borderColor: color, backgroundColor: colors.background }]}>
      {title ? <Text style={[styles.noticeTitle, { color }]}>{title}</Text> : null}
      {text ? <Text style={[styles.cardText, { color: colors.text }]}>{text}</Text> : null}
    </View>
  );
};

export const Grid = ({ children }) => (
  <View style={styles.grid}>
    {React.Children.toArray(children).filter(Boolean).map((child, index) => (
      <View key={index} style={styles.gridItem}>{child}</View>
    ))}
  </View>
);
