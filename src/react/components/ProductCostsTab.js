import React, {useCallback, useEffect, useState} from 'react';
import {ActivityIndicator, ScrollView, Text, TextInput, TouchableOpacity, View} from 'react-native';
import {Picker} from '@react-native-picker/picker';
import {useStore} from '@store';
import {api} from '@controleonline/ui-common/src/api';
import {
  buildCostRows,
  formatMoney,
  formatPct,
  listingLabel,
  marginLevel,
  toNumber,
} from '@controleonline/ui-products/src/react/domain/productCostBreakdown';

// "Custos e margem" tab of the product (api-platform-integration#251, approved prototype): price, Mercado Livre
// commission, fixed fee, shipping or own Flex delivery, packaging, product cost (flagged when estimated) and the
// margin in R$ and %, per listing. The packaging can be overridden for this product.
const tt = key => global.t?.t('products', 'cost_breakdown', key);

const LEVEL_COLORS = {
  loss: {fg: '#A3321E', bg: '#FBE9E6'},
  low: {fg: '#8A5300', bg: '#FFF4E0'},
  ok: {fg: '#1F6B34', bg: '#E8F3EA'},
  none: {fg: '#5E4B3F', bg: '#F1ECE8'},
};

const extractId = value => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object') return extractId(value.id || value['@id']);
  const match = String(value).match(/(\d+)\s*$/);
  return match ? match[1] : null;
};

export default function ProductCostsTab({ProductId, product, brandColors = {}}) {
  const peopleStore = useStore('people');
  const {currentCompany} = peopleStore.getters;
  const companyId = extractId(product?.company) || extractId(currentCompany);
  const primary = brandColors.primary || '#7A3B1E';
  const border = '#E8DED6';
  const text = '#3D2A1E';
  const muted = '#7D6A5D';

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(0);
  const [mode, setMode] = useState('default');
  const [own, setOwn] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const apply = useCallback(response => {
    setData(response);
    const override = response?.packaging?.override;
    setMode(override === null || override === undefined ? 'default' : 'own');
    setOwn(override === null || override === undefined ? '' : Number(override).toFixed(2).replace('.', ','));
  }, []);

  const load = useCallback(async () => {
    if (!ProductId || !companyId) return;
    setError(null);
    try {
      apply(await api.fetch(`/marketplace/integrations/mercadolivre/products/${ProductId}/costs`, {params: {provider_id: companyId}}));
    } catch (exception) {
      setError(exception?.message || tt('loadError'));
    }
  }, [ProductId, companyId, apply]);

  useEffect(() => {
    load();
  }, [load]);

  const savePackaging = useCallback(async () => {
    setSaving(true);
    setSaved(false);
    try {
      const response = await api.fetch(`/marketplace/integrations/mercadolivre/products/${ProductId}/packaging`, {
        method: 'POST',
        body: {provider_id: companyId, cost: mode === 'own' ? toNumber(own) : null},
      });
      apply(response);
      setSaved(true);
    } catch (exception) {
      setError(exception?.message || tt('saveError'));
    } finally {
      setSaving(false);
    }
  }, [ProductId, companyId, mode, own, apply]);

  if (error && !data) {
    return <Text style={{padding: 24, color: '#A3321E'}}>{error}</Text>;
  }
  if (!data) {
    return <ActivityIndicator style={{padding: 24}} color={primary} />;
  }

  const listings = data.listings || [];
  const listing = listings[Math.min(selected, Math.max(0, listings.length - 1))];
  const rows = buildCostRows(listing, tt);
  const level = LEVEL_COLORS[marginLevel(listing?.margin_pct)];
  const card = {backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: border, borderRadius: 12, padding: 20, gap: 16};
  const cell = {paddingVertical: 10, paddingHorizontal: 14, fontSize: 15, color: text};

  return (
    <ScrollView contentContainerStyle={{padding: 16, gap: 16}}>
      <View style={card}>
        <View style={{flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12}}>
          <View style={{gap: 6, flexShrink: 1, minWidth: 0}}>
            <Text accessibilityRole="header" style={{fontSize: 18, fontWeight: '700', color: text}}>{tt('title')}</Text>
            <Text style={{fontSize: 13, color: muted}}>
              {data.fees_updated_at ? `${tt('feesUpdatedAt')} ${new Date(String(data.fees_updated_at).replace(' ', 'T')).toLocaleString('pt-BR', {dateStyle: 'short', timeStyle: 'short'})}` : tt('feesNeverUpdated')}
            </Text>
          </View>
          {listings.length > 1 ? (
            <View style={{gap: 6, minWidth: 260}}>
              <Text style={{fontSize: 13, fontWeight: '600', color: text}}>{tt('listing')}</Text>
              <View style={{height: 44, borderWidth: 1, borderColor: border, borderRadius: 8, justifyContent: 'center', overflow: 'hidden'}}>
                <Picker
                  accessibilityLabel={tt('listing')}
                  selectedValue={String(selected)}
                  onValueChange={value => setSelected(Number(value) || 0)}
                  style={{height: 42, borderWidth: 0, paddingHorizontal: 12, backgroundColor: 'transparent', color: text, fontSize: 14}}>
                  {listings.map((item, index) => (
                    <Picker.Item key={`${item.item}-${index}`} label={listingLabel(item, tt)} value={String(index)} />
                  ))}
                </Picker>
              </View>
            </View>
          ) : (
            <Text style={{fontSize: 13, color: muted}}>{listingLabel(listing, tt)}</Text>
          )}
        </View>

        {listing ? (
          <View style={{borderWidth: 1, borderColor: border, borderRadius: 10, overflow: 'hidden'}}>
            <View style={{flexDirection: 'row'}}>
              <Text style={[cell, {flex: 1, fontWeight: '600'}]}>{tt('salePrice')}</Text>
              <Text style={[cell, {fontWeight: '600'}]}>{formatMoney(listing.price)}</Text>
            </View>
            {rows.map(row => (
              <View key={row.key} style={{flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#F0E8E2', alignItems: 'center'}}>
                <View style={{flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 14}}>
                  <Text style={{fontSize: 15, color: text}}>{`− ${row.label}`}</Text>
                  <Text style={{fontSize: 13, color: muted}}>{row.detail}</Text>
                  {row.estimated ? (
                    <Text style={{fontSize: 12, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: '#FFF4E0', color: '#8A5300', overflow: 'hidden'}}>
                      {tt('estimated')}
                    </Text>
                  ) : null}
                </View>
                <Text style={[cell, {color: row.missing ? muted : '#5E4B3F'}]}>{row.value}</Text>
              </View>
            ))}
            <View style={{flexDirection: 'row', borderTopWidth: 2, borderTopColor: border, backgroundColor: '#FCFAF8', alignItems: 'center'}}>
              <Text style={[cell, {flex: 1, fontWeight: '700'}]}>{tt('margin')}</Text>
              <View style={{flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14}}>
                <Text style={{fontSize: 17, fontWeight: '700', color: level.fg}}>{formatMoney(listing.margin)}</Text>
                <Text style={{fontSize: 13, fontWeight: '600', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: level.bg, color: level.fg, overflow: 'hidden'}}>
                  {formatPct(listing.margin_pct)}
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <Text style={{fontSize: 14, color: muted}}>{tt('noPrice')}</Text>
        )}
        {listing?.cost_estimated ? <Text style={{fontSize: 13, color: '#8A5300'}}>{tt('estimatedHint')}</Text> : null}
        {listing && !listing.complete ? <Text style={{fontSize: 13, color: muted}}>{tt('incompleteHint')}</Text> : null}
        {listing?.flex && listing.logistic_type !== 'self_service' ? (
          <Text style={{fontSize: 13, color: muted}}>{`${tt('flexAlsoHint')} ${formatMoney(listing.flex_delivery_cost)}`}</Text>
        ) : null}
      </View>

      <View style={card}>
        <Text accessibilityRole="header" style={{fontSize: 18, fontWeight: '700', color: text}}>{tt('packagingTitle')}</Text>
        {[
          {value: 'default', label: `${tt('useDefaultPackaging')} (${formatMoney(data.packaging?.default)})`},
          {value: 'own', label: tt('ownPackaging')},
        ].map(option => (
          <TouchableOpacity
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{checked: mode === option.value}}
            onPress={() => {
              setMode(option.value);
              setSaved(false);
            }}
            style={{flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44}}>
            <View style={{width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: primary, alignItems: 'center', justifyContent: 'center'}}>
              {mode === option.value ? <View style={{width: 10, height: 10, borderRadius: 5, backgroundColor: primary}} /> : null}
            </View>
            <Text style={{fontSize: 14, color: text}}>{option.label}</Text>
          </TouchableOpacity>
        ))}
        {mode === 'own' ? (
          <View style={{gap: 6, maxWidth: 240, paddingLeft: 30}}>
            <Text style={{fontSize: 13, fontWeight: '600', color: text}}>{tt('ownPackagingValue')}</Text>
            <TextInput
              value={own}
              onChangeText={value => {
                setOwn(value);
                setSaved(false);
              }}
              accessibilityLabel={tt('ownPackagingValue')}
              keyboardType="decimal-pad"
              placeholder="0,00"
              style={{minHeight: 44, borderWidth: 1, borderColor: '#D9CCC2', borderRadius: 8, paddingHorizontal: 12, fontSize: 14, color: text}}
            />
          </View>
        ) : null}
        <View style={{flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap'}}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{disabled: saving}}
            disabled={saving}
            onPress={savePackaging}
            style={{minHeight: 44, paddingHorizontal: 22, borderRadius: 8, backgroundColor: primary, alignItems: 'center', justifyContent: 'center'}}>
            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{fontSize: 14, fontWeight: '600', color: '#FFFFFF'}}>{tt('save')}</Text>}
          </TouchableOpacity>
          {saved ? <Text style={{fontSize: 13, fontWeight: '600', color: '#1F6B34'}}>{tt('packagingSaved')}</Text> : null}
          {error ? <Text style={{fontSize: 13, color: '#A3321E'}}>{error}</Text> : null}
        </View>
        <Text style={{fontSize: 13, color: muted}}>{tt('defaultPackagingWhere')}</Text>
      </View>
    </ScrollView>
  );
}
