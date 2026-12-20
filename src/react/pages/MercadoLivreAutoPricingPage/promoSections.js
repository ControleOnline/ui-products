import React from 'react';
import { Text, View } from 'react-native';
import { formatMoney } from '@controleonline/ui-products/src/react/domain/productCostBreakdown';
import { computePromotionExample } from '@controleonline/ui-products/src/react/domain/mercadoLivreAutoPricing';
import { Card, Grid, Notice, NumberField, OptionsField, SwitchField, useAutoPricingForm } from './fields';
import { tt } from './i18n';
import styles from './styles';

// Translation keys of the Full age bands (up to 2 months, 2-4 months, 4-6 months).
export const BAND_KEYS = { band1: 'band1', band2: 'band2', band3: 'band3' };
export const bandLabel = band => tt(BAND_KEYS[band]);

export const PromotionsSection = () => {
  const { draft, insights, colors } = useAutoPricingForm();
  const p = draft.promotions || {};
  const example = computePromotionExample({
    targetPrice: insights?.minimumPrice || 90,
    currentPrice: insights?.currentPrice || 100,
    displayedDiscountPct: p.displayedDiscountPct,
    raiseListPrice: p.raiseListPrice,
    raiseListPriceMaxPct: p.raiseListPriceMaxPct,
  });
  return (
    <>
      <Card testID="section-promotions" title={tt('sectionPromotions')} text={tt('promotionsIntro')}>
        <Grid>
          <SwitchField path="promotions.pilot" label={tt('promotionsPilot')} />
          <NumberField path="promotions.targetCoveragePct" label={tt('promotionsCoverage')} help={tt('promotionsCoverageHelp')} />
          <SwitchField path="promotions.preferExisting" label={tt('promotionsPreferExisting')} />
          <SwitchField path="promotions.acceptCofunded" label={tt('promotionsCofunded')} />
          <SwitchField path="promotions.manualAsException" label={tt('promotionsManual')} help={tt('promotionsManualHelp')} />
          <NumberField path="promotions.renewBeforeDays" label={tt('promotionsRenew')} suffix={tt('days')} />
          <NumberField path="promotions.maxSimultaneous" label={tt('promotionsMaxSimultaneous')} suffix="" />
        </Grid>
      </Card>
      <Card title={tt('discountTitle')}>
        <Grid>
          <NumberField path="promotions.minDiscountPct" label={tt('discountMin')} />
          <NumberField path="promotions.maxDiscountPct" label={tt('discountMax')} />
          <NumberField path="promotions.displayedDiscountPct" label={tt('discountDisplayed')} />
          <SwitchField path="promotions.raiseListPrice" label={tt('raiseListPrice')} />
          {p.raiseListPrice ? <NumberField path="promotions.raiseListPriceMaxPct" label={tt('raiseListPriceMax')} /> : null}
        </Grid>
        {example ? (
          <View testID="promotion-example" style={[styles.notice, { borderColor: colors.border, backgroundColor: colors.background }]}>
            <Text style={[styles.noticeTitle, { color: colors.text }]}>{tt('example')}</Text>
            <Text style={[styles.cardText, { color: colors.text }]}>
              {`${tt('listPrice')} ${formatMoney(example.listPrice)} − ${tt('discount')} ${String(example.discountPct).replace('.', ',')}% = ${tt('finalPrice')} ${formatMoney(example.finalPrice)}`}
            </Text>
          </View>
        ) : null}
      </Card>
    </>
  );
};

const FullStatus = () => {
  const { insights } = useAutoPricingForm();
  if (!insights?.isFull) return <Notice tone="info" text={tt('notFull')} />;
  if (!insights.band) return <Notice tone="warning" title={tt('noFullDateTitle')} text={tt('noFullDateText')} />;
  return (
    <Notice
      tone={insights.band.key === 'band3' ? 'error' : 'warning'}
      title={`${bandLabel(insights.band.key)} · ${insights.band.days} ${tt('days')}`}
      text={`${tt('burnTarget')}: ${formatMoney(insights.burnTarget)} · ${tt('burnFloor')}: ${formatMoney(insights.burnFloor)}`}
    />
  );
};

export const FullBurnSection = () => {
  const { scope, draft } = useAutoPricingForm();
  return (
    <Card testID="section-full-burn" title={tt('sectionFullBurn')} text={tt('fullBurnIntro')}>
      <SwitchField path="fullBurn.enabled" label={tt('sectionFullBurn')} />
      <Grid>
        <NumberField path="fullBurn.bands.band1.discountPct" label={`${tt('bandPrefix')} 1 · ${bandLabel('band1')}`} />
        <NumberField path="fullBurn.bands.band2.discountPct" label={`${tt('bandPrefix')} 2 · ${bandLabel('band2')}`} />
        <NumberField path="fullBurn.bands.band3.discountPct" label={`${tt('bandPrefix')} 3 · ${bandLabel('band3')} (${tt('critical')})`} />
      </Grid>
      <Grid>
        <SwitchField path="fullBurn.bands.band3.daily" label={tt('band3Daily')} />
        {draft.fullBurn?.bands?.band3?.daily ? <NumberField path="fullBurn.dailyStepPct" label={tt('dailyStep')} /> : null}
        <NumberField path="fullBurn.ceilingBelowCostPct" label={tt('ceilingBelowCost')} help={tt('ceilingBelowCostHelp')} />
      </Grid>
      {scope === 'product' ? <FullStatus /> : null}
    </Card>
  );
};

const levelOptions = () => [
  { value: 'low', label: tt('levelLow') },
  { value: 'medium', label: tt('levelMedium') },
  { value: 'high', label: tt('levelHigh') },
];

export const AdsSection = () => {
  const { draft } = useAutoPricingForm();
  const startsAtBand3 = draft.ads?.startBand === 'band3';
  const currency = tt('currency');
  return (
    <Card testID="section-ads" title={tt('sectionAds')} text={tt('adsIntro')}>
      <SwitchField path="ads.enabled" label={tt('sectionAds')} />
      <OptionsField
        path="ads.startBand"
        label={tt('adsStartBand')}
        options={[
          { value: 'band2', label: bandLabel('band2') },
          { value: 'band3', label: bandLabel('band3') },
        ]}
      />
      <Grid>
        {startsAtBand3 ? null : <OptionsField path="ads.bands.band2.level" label={`${tt('adsLevel')} · ${bandLabel('band2')}`} options={levelOptions()} />}
        {startsAtBand3 ? null : <NumberField path="ads.bands.band2.dailyBudget" label={`${tt('adsDailyBudget')} · ${bandLabel('band2')}`} prefix={currency} suffix="" />}
        <OptionsField path="ads.bands.band3.level" label={`${tt('adsLevel')} · ${bandLabel('band3')}`} options={levelOptions()} />
        <NumberField path="ads.bands.band3.dailyBudget" label={`${tt('adsDailyBudget')} · ${bandLabel('band3')}`} prefix={currency} suffix="" />
        <NumberField path="ads.monthlyCap" label={tt('adsMonthlyCap')} prefix={currency} suffix="" help={tt('adsMonthlyCapHelp')} />
      </Grid>
      <Notice tone="info" text={tt('adsRuleNote')} />
    </Card>
  );
};

export const MovementsSection = () => {
  const { insights, colors } = useAutoPricingForm();
  const movements = Array.isArray(insights?.listing?.auto_pricing_movements) ? insights.listing.auto_pricing_movements : [];
  return (
    <Card testID="section-movements" title={tt('sectionMovements')} text={tt('movementsIntro')}>
      {movements.length === 0 ? (
        <Notice tone="info" text={tt('movementsEmpty')} />
      ) : (
        movements.map((movement, index) => (
          <View key={movement.id || index} style={[styles.row, { borderBottomWidth: 1, borderColor: colors.border }]}>
            <Text style={[styles.cardText, { color: colors.text, flex: 1 }]}>{movement.action || movement.reason}</Text>
            <Text style={[styles.cardText, { color: colors.text }]}>
              {`${formatMoney(movement.before)} → ${formatMoney(movement.after)}`}
            </Text>
          </View>
        ))
      )}
    </Card>
  );
};
