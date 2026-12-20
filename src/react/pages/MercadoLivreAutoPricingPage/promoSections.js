import React from 'react';
import { Text, View } from 'react-native';
import { formatMoney } from '@controleonline/ui-products/src/react/domain/productCostBreakdown';
import { computePromotionExample } from '@controleonline/ui-products/src/react/domain/mercadoLivreAutoPricing';
import { Card, Grid, Notice, NumberField, OptionsField, SwitchField, useAutoPricingForm } from './fields';
import styles from './styles';

export const BAND_LABELS = { band1: 'Até 2 meses', band2: '2 a 4 meses', band3: '4 a 6 meses' };

export const PromotionsSection = () => {
  const { draft, insights, colors } = useAutoPricingForm();
  const p = draft.promotions || {};
  const target = insights?.minimumPrice || 90;
  const example = computePromotionExample({
    targetPrice: target,
    currentPrice: insights?.currentPrice || 100,
    displayedDiscountPct: p.displayedDiscountPct,
    raiseListPrice: p.raiseListPrice,
    raiseListPriceMaxPct: p.raiseListPriceMaxPct,
  });
  return (
    <>
      <Card
        testID="section-promotions"
        title="Promoções"
        text="Preferir baixar o preço por promoção: dá mais visibilidade. O piloto inscreve, renova e sai das promoções sozinho, respeitando o preço mínimo e o teto da queima."
      >
        <Grid>
          <SwitchField path="promotions.pilot" label="Piloto automático de promoções" />
          <NumberField path="promotions.targetCoveragePct" label="Meta de anúncios em promoção" help="Produto fora de promoção vira alerta." />
          <SwitchField path="promotions.preferExisting" label="Usar campanhas existentes do Mercado Livre primeiro" />
          <SwitchField path="promotions.acceptCofunded" label="Aceitar campanhas cofinanciadas" />
          <SwitchField
            path="promotions.manualAsException"
            label="Promoção manual só como exceção"
            help="Só para quem ficar fora das campanhas existentes, com motivo registrado."
          />
          <NumberField path="promotions.renewBeforeDays" label="Renovar antes de vencer" suffix="dias" />
          <NumberField path="promotions.maxSimultaneous" label="Máximo de promoções simultâneas" suffix="" />
        </Grid>
      </Card>
      <Card title="Desconto e preço cheio">
        <Grid>
          <NumberField path="promotions.minDiscountPct" label="Desconto mínimo" />
          <NumberField path="promotions.maxDiscountPct" label="Desconto máximo" />
          <NumberField path="promotions.displayedDiscountPct" label="Desconto exibido" />
          <SwitchField path="promotions.raiseListPrice" label="Subir o preço cheio para promover" />
          {p.raiseListPrice ? <NumberField path="promotions.raiseListPriceMaxPct" label="Subir o preço cheio até" /> : null}
        </Grid>
        {example ? (
          <View testID="promotion-example" style={[styles.notice, { borderColor: colors.border, backgroundColor: colors.background }]}>
            <Text style={[styles.noticeTitle, { color: colors.text }]}>Exemplo</Text>
            <Text style={[styles.cardText, { color: colors.text }]}>
              {`Preço cheio ${formatMoney(example.listPrice)} − desconto ${String(example.discountPct).replace('.', ',')}% = preço final ${formatMoney(example.finalPrice)}`}
            </Text>
          </View>
        ) : null}
      </Card>
    </>
  );
};

const FullStatus = () => {
  const { insights } = useAutoPricingForm();
  if (!insights?.isFull) {
    return <Notice tone="info" text="Este produto não tem anúncio no Full. A queima não se aplica." />;
  }
  if (!insights.band) {
    return (
      <Notice
        tone="warning"
        title="Sem data de entrada no Full"
        text="Sem idade comprovada no Full, nenhum degrau de queima é aplicado."
      />
    );
  }
  return (
    <Notice
      tone={insights.band.key === 'band3' ? 'error' : 'warning'}
      title={`${BAND_LABELS[insights.band.key]} no Full (${insights.band.days} dias)`}
      text={`Preço alvo da queima: ${formatMoney(insights.burnTarget)} · piso: ${formatMoney(insights.burnFloor)}`}
    />
  );
};

export const FullBurnSection = () => {
  const { scope, draft } = useAutoPricingForm();
  return (
    <Card
      testID="section-full-burn"
      title="Queima Full"
      text="Degrau pela faixa de idade do produto no Full (não pela data em que a queima começou). Desconto acumulado por faixa."
    >
      <SwitchField path="fullBurn.enabled" label="Queima Full" />
      <Grid>
        <NumberField path="fullBurn.bands.band1.discountPct" label={`Faixa 1 · ${BAND_LABELS.band1}`} />
        <NumberField path="fullBurn.bands.band2.discountPct" label={`Faixa 2 · ${BAND_LABELS.band2}`} />
        <NumberField path="fullBurn.bands.band3.discountPct" label={`Faixa 3 · ${BAND_LABELS.band3} (crítico)`} />
      </Grid>
      <Grid>
        <SwitchField path="fullBurn.bands.band3.daily" label="Faixa 3 baixa todos os dias" />
        {draft.fullBurn?.bands?.band3?.daily ? <NumberField path="fullBurn.dailyStepPct" label="Baixa por dia" /> : null}
        <NumberField
          path="fullBurn.ceilingBelowCostPct"
          label="Teto: abaixo do custo total"
          help="Nenhuma baixa, promoção ou mínimo passa deste teto, nem na faixa crítica. Custo estimado não libera o teto."
        />
      </Grid>
      {scope === 'product' ? <FullStatus /> : null}
    </Card>
  );
};

const LEVEL_OPTIONS = [
  { value: 'low', label: 'Baixa' },
  { value: 'medium', label: 'Média' },
  { value: 'high', label: 'Alta' },
];

export const AdsSection = () => {
  const { draft } = useAutoPricingForm();
  const startsAtBand3 = draft.ads?.startBand === 'band3';
  return (
    <Card
      testID="section-ads"
      title="Mercado Livre Ads"
      text="Desligado por padrão. Só produto Full: começa na faixa 2 a 4 meses e fica mais agressivo na faixa crítica."
    >
      <SwitchField path="ads.enabled" label="Mercado Livre Ads" />
      <OptionsField
        path="ads.startBand"
        label="Faixa que liga o Ads"
        options={[
          { value: 'band2', label: BAND_LABELS.band2 },
          { value: 'band3', label: BAND_LABELS.band3 },
        ]}
      />
      <Grid>
        {startsAtBand3 ? null : <OptionsField path="ads.bands.band2.level" label="Agressividade · 2 a 4 meses" options={LEVEL_OPTIONS} />}
        {startsAtBand3 ? null : <NumberField path="ads.bands.band2.dailyBudget" label="Orçamento diário · 2 a 4 meses" prefix="R$" suffix="" />}
        <OptionsField path="ads.bands.band3.level" label="Agressividade · 4 a 6 meses" options={LEVEL_OPTIONS} />
        <NumberField path="ads.bands.band3.dailyBudget" label="Orçamento diário · 4 a 6 meses" prefix="R$" suffix="" />
        <NumberField path="ads.monthlyCap" label="Teto de gasto mensal" prefix="R$" suffix="" help="0 = sem gasto." />
      </Grid>
      <Notice tone="info" text="Faixa até 2 meses nunca usa Ads. Produtos fora do Full não usam Ads por esta regra." />
    </Card>
  );
};

export const MovementsSection = () => {
  const { insights, colors } = useAutoPricingForm();
  const movements = Array.isArray(insights?.listing?.auto_pricing_movements) ? insights.listing.auto_pricing_movements : [];
  return (
    <Card testID="section-movements" title="Movimentos" text="Antes e depois de cada ação do piloto neste produto.">
      {movements.length === 0 ? (
        <Notice tone="info" text="Nenhum movimento registrado ainda." />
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
