import {
  MarketView,
  OptionLeg,
  OptionStrategyResult,
  PayoffPoint,
  RiskTier,
  StrategyBuilderParams,
  StrategyDirectionType,
  UnderlyingInstrument,
} from '../types/options';

/**
 * Standard normal probability density function N'(x)
 */
export function normPDF(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

/**
 * Standard normal cumulative distribution function N(x)
 * Abramowitz & Stegun approximation (max error < 7.5e-8)
 */
export function normCDF(x: number): number {
  if (x < -8) return 0;
  if (x > 8) return 1;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1 / (1 + 0.2316419 * absX);
  const d = 0.3989422804014327 * Math.exp((-absX * absX) / 2);
  const poly =
    t *
    (0.31938153 +
      t *
        (-0.356563782 +
          t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const cdf = 1 - d * poly;
  return sign === 1 ? cdf : 1 - cdf;
}

export interface BlackScholesInput {
  spot: number;
  strike: number;
  /** Time to expiry in years (days / 365) */
  timeYears: number;
  /** Annual risk-free interest rate as decimal (e.g. 0.068 for 6.8%) */
  rate: number;
  /** Annual implied volatility as decimal (e.g. 0.142 for 14.2%) */
  volatility: number;
  optionType: 'CE' | 'PE';
}

export interface BlackScholesOutput {
  price: number;
  intrinsic: number;
  timeValue: number;
  delta: number;
  gamma: number;
  thetaDaily: number;
  vegaPerPct: number;
  itmProb: number;
}

/**
 * Computes European Black-Scholes option theoretical price and Greeks (in INR).
 */
export function blackScholesPriceAndGreeks(
  input: BlackScholesInput
): BlackScholesOutput {
  const { spot, strike, timeYears, rate, volatility, optionType } = input;
  const safeS = Math.max(spot, 0.01);
  const safeK = Math.max(strike, 0.01);
  const intrinsic =
    optionType === 'CE' ? Math.max(safeS - safeK, 0) : Math.max(safeK - safeS, 0);

  if (timeYears <= 1e-6 || volatility <= 1e-6) {
    const itm =
      optionType === 'CE' ? (safeS > safeK ? 1 : 0) : safeS < safeK ? 1 : 0;
    return {
      price: Number(intrinsic.toFixed(2)),
      intrinsic: Number(intrinsic.toFixed(2)),
      timeValue: 0,
      delta: optionType === 'CE' ? itm : -itm,
      gamma: 0,
      thetaDaily: 0,
      vegaPerPct: 0,
      itmProb: itm * 100,
    };
  }

  const sqrtT = Math.sqrt(timeYears);
  const volSqrtT = volatility * sqrtT;
  const d1 =
    (Math.log(safeS / safeK) + (rate + 0.5 * volatility * volatility) * timeYears) /
    volSqrtT;
  const d2 = d1 - volSqrtT;
  const discK = safeK * Math.exp(-rate * timeYears);
  const pdfD1 = normPDF(d1);

  let price: number;
  let delta: number;
  let thetaAnnual: number;
  let itmProb: number;

  if (optionType === 'CE') {
    const nd1 = normCDF(d1);
    const nd2 = normCDF(d2);
    price = safeS * nd1 - discK * nd2;
    delta = nd1;
    thetaAnnual =
      -(safeS * pdfD1 * volatility) / (2 * sqrtT) - rate * discK * nd2;
    itmProb = nd2 * 100;
  } else {
    const nNegD1 = normCDF(-d1);
    const nNegD2 = normCDF(-d2);
    price = discK * nNegD2 - safeS * nNegD1;
    delta = normCDF(d1) - 1;
    thetaAnnual =
      -(safeS * pdfD1 * volatility) / (2 * sqrtT) + rate * discK * nNegD2;
    itmProb = nNegD2 * 100;
  }

  const safePrice = Math.max(price, 0.05);
  const gamma = pdfD1 / (safeS * volSqrtT);
  const vegaPerPct = (safeS * pdfD1 * sqrtT) / 100;
  const thetaDaily = thetaAnnual / 365;

  return {
    price: Number(safePrice.toFixed(2)),
    intrinsic: Number(intrinsic.toFixed(2)),
    timeValue: Number(Math.max(safePrice - intrinsic, 0).toFixed(2)),
    delta: Number(delta.toFixed(4)),
    gamma: Number(gamma.toFixed(6)),
    thetaDaily: Number(thetaDaily.toFixed(2)),
    vegaPerPct: Number(vegaPerPct.toFixed(2)),
    itmProb: Number(itmProb.toFixed(1)),
  };
}

export function roundToStrikeStep(price: number, step: number): number {
  return Math.round(price / step) * step;
}

function buildLeg(
  id: string,
  side: 'BUY' | 'SELL',
  optionType: 'CE' | 'PE',
  strike: number,
  lots: number,
  params: StrategyBuilderParams
): OptionLeg {
  const timeYears = Math.max(params.daysToExpiry, 0.5) / 365;
  const bs = blackScholesPriceAndGreeks({
    spot: params.instrument.spot,
    strike,
    timeYears,
    rate: params.riskFreeRatePct / 100,
    volatility: params.ivPct / 100,
    optionType,
  });

  const sign = side === 'BUY' ? 1 : -1;
  return {
    id,
    side,
    optionType,
    strike,
    lots,
    lotSize: params.instrument.lotSize,
    bsPrice: bs.price,
    intrinsic: bs.intrinsic,
    timeValue: bs.timeValue,
    delta: Number((bs.delta * sign).toFixed(4)),
    gamma: Number((bs.gamma * sign).toFixed(6)),
    thetaDaily: Number((bs.thetaDaily * sign).toFixed(2)),
    vegaPerPct: Number((bs.vegaPerPct * sign).toFixed(2)),
    itmProb: bs.itmProb,
    expiryLabel: params.expiryLabel,
  };
}

function legExpiryValue(leg: OptionLeg, spotAtExpiry: number): number {
  const intrinsic =
    leg.optionType === 'CE'
      ? Math.max(spotAtExpiry - leg.strike, 0)
      : Math.max(leg.strike - spotAtExpiry, 0);
  const qty = leg.lots * leg.lotSize;
  if (leg.side === 'BUY') {
    return (intrinsic - leg.bsPrice) * qty;
  }
  return (leg.bsPrice - intrinsic) * qty;
}

function legMidValue(
  leg: OptionLeg,
  spotNow: number,
  params: StrategyBuilderParams
): number {
  const halfT = Math.max(params.daysToExpiry * 0.5, 0.25) / 365;
  const bs = blackScholesPriceAndGreeks({
    spot: spotNow,
    strike: leg.strike,
    timeYears: halfT,
    rate: params.riskFreeRatePct / 100,
    volatility: params.ivPct / 100,
    optionType: leg.optionType,
  });
  const qty = leg.lots * leg.lotSize;
  if (leg.side === 'BUY') {
    return (bs.price - leg.bsPrice) * qty;
  }
  return (leg.bsPrice - bs.price) * qty;
}

function findBreakevens(points: PayoffPoint[]): number[] {
  const bes: number[] = [];
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    if (
      (prev.expiryPnl < 0 && curr.expiryPnl >= 0) ||
      (prev.expiryPnl > 0 && curr.expiryPnl <= 0)
    ) {
      const denom = curr.expiryPnl - prev.expiryPnl;
      const ratio = denom !== 0 ? Math.abs(prev.expiryPnl) / Math.abs(denom) : 0;
      const be = prev.spot + ratio * (curr.spot - prev.spot);
      bes.push(Math.round(be));
    }
  }
  // Deduplicate close values
  return bes.filter((v, i, arr) => i === 0 || Math.abs(v - arr[i - 1]) > 2);
}

function assembleStrategy(
  spec: {
    id: string;
    name: string;
    riskTier: RiskTier;
    directionType: StrategyDirectionType;
    categoryTag: string;
    summary: string;
    rationale: string;
    bookReference: string;
    legs: OptionLeg[];
    hasUnlimitedUpside?: boolean;
    hasUnlimitedDownside?: boolean;
  },
  params: StrategyBuilderParams
): OptionStrategyResult {
  const { legs } = spec;
  const baseQty = params.lots * params.instrument.lotSize;

  // Cashflow: SELL brings in (+), BUY costs (-)
  const netCashflowTotal = legs.reduce((sum, leg) => {
    const qty = leg.lots * leg.lotSize;
    return sum + (leg.side === 'SELL' ? leg.bsPrice * qty : -leg.bsPrice * qty);
  }, 0);

  const netCashflowPerShare = baseQty > 0 ? netCashflowTotal / baseQty : 0;
  const isCredit = netCashflowTotal >= 0;

  // Generate payoff curve around spot & strikes
  const strikes = legs.map((l) => l.strike);
  const minStrike = Math.min(...strikes, params.instrument.spot, params.lowerLimit);
  const maxStrike = Math.max(...strikes, params.instrument.spot, params.upperLimit);
  const span = Math.max(maxStrike - minStrike, params.instrument.spot * 0.08);
  const lowSpot = Math.max(params.instrument.strikeStep, minStrike - span * 0.55);
  const highSpot = maxStrike + span * 0.55;
  const steps = 64;
  const stepSize = (highSpot - lowSpot) / steps;

  const payoffCurve: PayoffPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = lowSpot + i * stepSize;
    const expiryPnl = legs.reduce((acc, leg) => acc + legExpiryValue(leg, s), 0);
    const t0Pnl = legs.reduce(
      (acc, leg) => acc + legMidValue(leg, s, params),
      0
    );
    payoffCurve.push({
      spot: Math.round(s),
      expiryPnl: Math.round(expiryPnl),
      t0Pnl: Math.round(t0Pnl),
    });
  }

  const pnls = payoffCurve.map((p) => p.expiryPnl);
  const sampledMaxProfit = Math.max(...pnls);
  const sampledMaxLoss = Math.min(...pnls);

  const maxProfitInr = spec.hasUnlimitedUpside ? null : Math.round(sampledMaxProfit);
  const maxLossInr = spec.hasUnlimitedDownside
    ? null
    : Math.round(Math.abs(Math.min(sampledMaxLoss, 0)));

  const breakevens = findBreakevens(payoffCurve);

  // Estimate Probability of Profit using log-normal Black-Scholes distribution at expiry
  const timeYears = Math.max(params.daysToExpiry, 0.5) / 365;
  const vol = Math.max(params.ivPct / 100, 0.05);
  const r = params.riskFreeRatePct / 100;
  const drift = (r - 0.5 * vol * vol) * timeYears;
  const denom = vol * Math.sqrt(timeYears);

  let popSum = 0;
  let weightSum = 0;
  for (let i = 1; i < payoffCurve.length; i++) {
    const sMid = (payoffCurve[i - 1].spot + payoffCurve[i].spot) / 2;
    const pnlMid = (payoffCurve[i - 1].expiryPnl + payoffCurve[i].expiryPnl) / 2;
    const dPrev =
      (Math.log(payoffCurve[i - 1].spot / params.instrument.spot) - drift) / denom;
    const dCurr =
      (Math.log(payoffCurve[i].spot / params.instrument.spot) - drift) / denom;
    const probSlice = Math.max(normCDF(dCurr) - normCDF(dPrev), 0);
    weightSum += probSlice;
    if (pnlMid > 0 && sMid > 0) {
      popSum += probSlice;
    }
  }
  const probabilityOfProfitPct =
    weightSum > 0 ? Math.min(95, Math.max(5, Math.round((popSum / weightSum) * 100))) : 50;

  // Approximate NSE SPAN + Exposure Margin in INR
  const notional = params.instrument.spot * baseQty;
  const hasShortLegs = legs.some((l) => l.side === 'SELL');
  const estMarginInr = !hasShortLegs
    ? Math.round(Math.abs(netCashflowTotal))
    : maxLossInr !== null
      ? Math.round(Math.max(maxLossInr * 1.15, notional * 0.032))
      : Math.round(notional * 0.11);

  const netGreeks = legs.reduce(
    (acc, leg) => ({
      delta: Number((acc.delta + leg.delta * leg.lots).toFixed(3)),
      gamma: Number((acc.gamma + leg.gamma * leg.lots).toFixed(5)),
      thetaDaily: Number(
        (acc.thetaDaily + leg.thetaDaily * leg.lots * leg.lotSize).toFixed(0)
      ),
      vegaPerPct: Number(
        (acc.vegaPerPct + leg.vegaPerPct * leg.lots * leg.lotSize).toFixed(0)
      ),
    }),
    { delta: 0, gamma: 0, thetaDaily: 0, vegaPerPct: 0 }
  );

  let riskRewardLabel = 'Defined';
  if (maxProfitInr === null) {
    riskRewardLabel = 'Uncapped Upside';
  } else if (maxLossInr === null) {
    riskRewardLabel = 'Tail Risk';
  } else if (maxLossInr > 0) {
    const ratio = maxProfitInr / maxLossInr;
    riskRewardLabel = `1 : ${ratio.toFixed(2)}`;
  }

  return {
    id: spec.id,
    name: spec.name,
    riskTier: spec.riskTier,
    directionType: spec.directionType,
    categoryTag: spec.categoryTag,
    summary: spec.summary,
    rationale: spec.rationale,
    bookReference: spec.bookReference,
    legs,
    netCashflowPerShare: Number(netCashflowPerShare.toFixed(2)),
    netCashflowTotal: Math.round(netCashflowTotal),
    isCredit,
    maxProfitInr,
    maxLossInr,
    breakevens,
    probabilityOfProfitPct,
    estMarginInr,
    riskRewardLabel,
    netGreeks,
    payoffCurve,
  };
}

/**
 * Generates 3 risk-tiered strategies (Defensive, Moderate, Aggressive)
 * using Black-Scholes pricing for the selected market view.
 */
export function generateOptionStrategies(
  params: StrategyBuilderParams
): OptionStrategyResult[] {
  const { instrument, view, targetPrice, lowerLimit, upperLimit, lots } = params;
  const step = instrument.strikeStep;
  const spot = instrument.spot;
  const atm = roundToStrikeStep(spot, step);

  if (view === 'bullish') {
    const tgt = Math.max(roundToStrikeStep(targetPrice || spot * 1.02, step), atm + step);
    const shortPutStrike = atm;
    const longPutStrike = Math.max(step, atm - 3 * step);
    const longCallStrike = atm;
    const shortCallStrike = tgt;
    const wingLow = Math.max(step, tgt - 2 * step);
    const wingHigh = tgt + 2 * step;

    return [
      assembleStrategy(
        {
          id: 'bull-put-spread',
          name: 'Bull Put Credit Spread',
          riskTier: 'Defensive',
          directionType: 'Directional',
          categoryTag: 'Credit Spread · Positive Theta',
          summary: `Sell ${shortPutStrike} PE & hedge with ${longPutStrike} PE. Profits if ${instrument.symbol} rises or stays flat.`,
          rationale:
            'High-probability credit spread from Moonmoon Biswas Ch 5D: collects net premium upfront so time decay works in your favour even on slow upward drift.',
          bookReference: 'Biswas Ch 5D (Bull Put Spread) · Natenberg Ch 11',
          legs: [
            buildLeg('leg-1', 'SELL', 'PE', shortPutStrike, lots, params),
            buildLeg('leg-2', 'BUY', 'PE', longPutStrike, lots, params),
          ],
        },
        params
      ),
      assembleStrategy(
        {
          id: 'bull-call-spread',
          name: 'Bull Call Debit Spread',
          riskTier: 'Moderate',
          directionType: 'Directional',
          categoryTag: 'Vertical Spread · Capped Risk',
          summary: `Buy ${longCallStrike} CE & sell ${shortCallStrike} CE capped near your ₹${tgt.toLocaleString('en-IN')} target.`,
          rationale:
            'Balances cost and upside: selling the target strike Call offsets Theta decay and IV crush while targeting clean risk-reward up to target.',
          bookReference: 'Biswas Ch 5D (Bull Call Spread) · Natenberg Ch 9',
          legs: [
            buildLeg('leg-1', 'BUY', 'CE', longCallStrike, lots, params),
            buildLeg('leg-2', 'SELL', 'CE', shortCallStrike, lots, params),
          ],
        },
        params
      ),
      assembleStrategy(
        {
          id: 'target-call-butterfly',
          name: 'Target Call Butterfly (1-2-1)',
          riskTier: 'Aggressive',
          directionType: 'Non-Directional',
          categoryTag: 'Butterfly Spread · High R:R',
          summary: `Buy ${wingLow} CE, Sell 2× ${tgt} CE, Buy ${wingHigh} CE pinning your ₹${tgt.toLocaleString('en-IN')} target.`,
          rationale:
            'Precision butterfly centered at your target strike (Natenberg Ch 11). Very low initial debit with 3x–7x payoff if spot settles near target at expiry.',
          bookReference: 'Natenberg Ch 11 (Butterfly Spreads)',
          legs: [
            buildLeg('leg-1', 'BUY', 'CE', wingLow, lots, params),
            buildLeg('leg-2', 'SELL', 'CE', tgt, lots * 2, params),
            buildLeg('leg-3', 'BUY', 'CE', wingHigh, lots, params),
          ],
        },
        params
      ),
    ];
  }

  if (view === 'bearish') {
    const tgt = Math.max(
      step * 2,
      Math.min(roundToStrikeStep(targetPrice || spot * 0.98, step), atm - step)
    );
    const shortCallStrike = atm;
    const longCallStrike = atm + 3 * step;
    const longPutStrike = atm;
    const shortPutStrike = tgt;
    const wingLow = Math.max(step, tgt - 2 * step);
    const wingHigh = tgt + 2 * step;

    return [
      assembleStrategy(
        {
          id: 'bear-call-spread',
          name: 'Bear Call Credit Spread',
          riskTier: 'Defensive',
          directionType: 'Directional',
          categoryTag: 'Credit Spread · Theta Positive',
          summary: `Sell ${shortCallStrike} CE & buy ${longCallStrike} CE. Collects credit if ${instrument.symbol} drops or stalls.`,
          rationale:
            'Recommended by Biswas Ch 5C when implied volatility is elevated or expiry is >15 days away—earns theta decay even if market stays sideways.',
          bookReference: 'Biswas Ch 5C (Bear Call Spread) · Natenberg Ch 9',
          legs: [
            buildLeg('leg-1', 'SELL', 'CE', shortCallStrike, lots, params),
            buildLeg('leg-2', 'BUY', 'CE', longCallStrike, lots, params),
          ],
        },
        params
      ),
      assembleStrategy(
        {
          id: 'bear-put-spread',
          name: 'Bear Put Debit Spread',
          riskTier: 'Moderate',
          directionType: 'Directional',
          categoryTag: 'Vertical Spread · Defined Risk',
          summary: `Buy ${longPutStrike} PE & sell ${shortPutStrike} PE down to your ₹${tgt.toLocaleString('en-IN')} target.`,
          rationale:
            'Classic directional debit spread (Biswas Ch 5C): reduces premium outlay vs naked Put while capping maximum downside loss to net debit.',
          bookReference: 'Biswas Ch 5C (Bear Put Spread)',
          legs: [
            buildLeg('leg-1', 'BUY', 'PE', longPutStrike, lots, params),
            buildLeg('leg-2', 'SELL', 'PE', shortPutStrike, lots, params),
          ],
        },
        params
      ),
      assembleStrategy(
        {
          id: 'target-put-butterfly',
          name: 'Target Put Butterfly (1-2-1)',
          riskTier: 'Aggressive',
          directionType: 'Non-Directional',
          categoryTag: 'Butterfly Spread · High R:R',
          summary: `Buy ${wingHigh} PE, Sell 2× ${tgt} PE, Buy ${wingLow} PE targeting ₹${tgt.toLocaleString('en-IN')}.`,
          rationale:
            'High-reward Butterfly anchored at your downside target (Natenberg Ch 11): small capital outlay with steep peak profit near target price.',
          bookReference: 'Natenberg Ch 11 (Put Butterfly)',
          legs: [
            buildLeg('leg-1', 'BUY', 'PE', wingHigh, lots, params),
            buildLeg('leg-2', 'SELL', 'PE', tgt, lots * 2, params),
            buildLeg('leg-3', 'BUY', 'PE', wingLow, lots, params),
          ],
        },
        params
      ),
    ];
  }

  if (view === 'big_move') {
    const low = Math.max(
      step * 2,
      roundToStrikeStep(lowerLimit || spot * 0.985, step)
    );
    const high = Math.max(
      low + 2 * step,
      roundToStrikeStep(upperLimit || spot * 1.015, step)
    );
    const ricPutLong = Math.min(atm - step, low);
    const ricPutShort = Math.max(step, ricPutLong - 3 * step);
    const ricCallLong = Math.max(atm + step, high);
    const ricCallShort = ricCallLong + 3 * step;

    return [
      assembleStrategy(
        {
          id: 'reverse-iron-condor',
          name: 'Reverse Iron Condor',
          riskTier: 'Defensive',
          directionType: 'Non-Directional',
          categoryTag: 'Long Volatility · Capped Debit',
          summary: `Buy ${ricPutLong} PE & ${ricCallLong} CE, funded by selling ${ricPutShort} PE & ${ricCallShort} CE.`,
          rationale:
            'Biswas Ch 6A: lowers entry cost and maximum loss compared to a Straddle by selling outer wings while capturing sharp breakouts on either side.',
          bookReference: 'Biswas Ch 6A (Reverse Iron Condor) · Natenberg Ch 11',
          legs: [
            buildLeg('leg-1', 'SELL', 'PE', ricPutShort, lots, params),
            buildLeg('leg-2', 'BUY', 'PE', ricPutLong, lots, params),
            buildLeg('leg-3', 'BUY', 'CE', ricCallLong, lots, params),
            buildLeg('leg-4', 'SELL', 'CE', ricCallShort, lots, params),
          ],
        },
        params
      ),
      assembleStrategy(
        {
          id: 'long-strangle',
          name: 'Long Strangle',
          riskTier: 'Moderate',
          directionType: 'Non-Directional',
          categoryTag: 'Long Volatility · Uncapped Breakout',
          summary: `Buy OTM ${low} PE & OTM ${high} CE for explosive moves past ₹${low.toLocaleString('en-IN')} or ₹${high.toLocaleString('en-IN')}.`,
          rationale:
            'Biswas Ch 6C: cheaper than an ATM Straddle with uncapped profit on either side once volatility spikes or price breaks outside your range.',
          bookReference: 'Biswas Ch 6C (Long Strangle) · Natenberg Ch 10',
          hasUnlimitedUpside: true,
          legs: [
            buildLeg('leg-1', 'BUY', 'PE', low, lots, params),
            buildLeg('leg-2', 'BUY', 'CE', high, lots, params),
          ],
        },
        params
      ),
      assembleStrategy(
        {
          id: 'long-straddle',
          name: 'ATM Long Straddle',
          riskTier: 'Aggressive',
          directionType: 'Non-Directional',
          categoryTag: 'Max Gamma & Vega · Event Play',
          summary: `Buy ATM ${atm} CE & ATM ${atm} PE. Fastest payoff acceleration on any large directional surge.`,
          rationale:
            'Highest Gamma and Vega exposure (Biswas Ch 6C & Natenberg Ch 6). Ideal 1–3 days ahead of major catalysts like RBI policy, Budget, or earnings.',
          bookReference: 'Biswas Ch 6C (Long Straddle) · Natenberg Ch 6',
          hasUnlimitedUpside: true,
          legs: [
            buildLeg('leg-1', 'BUY', 'CE', atm, lots, params),
            buildLeg('leg-2', 'BUY', 'PE', atm, lots, params),
          ],
        },
        params
      ),
    ];
  }

  // view === 'range_bound' (Neutral & Range Bound)
  const safeLow = Math.max(
    step * 3,
    roundToStrikeStep(lowerLimit || spot * 0.985, step)
  );
  const safeHigh = Math.max(
    safeLow + 2 * step,
    roundToStrikeStep(upperLimit || spot * 1.015, step)
  );
  const mid = roundToStrikeStep((safeLow + safeHigh) / 2, step);
  const wingWidth = Math.max(2 * step, roundToStrikeStep((safeHigh - safeLow) * 0.5, step));

  return [
    assembleStrategy(
      {
        id: 'iron-condor',
        name: 'Iron Condor',
        riskTier: 'Defensive',
        directionType: 'Non-Directional',
        categoryTag: 'Range Income · Defined Risk',
        summary: `Sell ${safeLow} PE & ${safeHigh} CE, hedged by buying ${Math.max(step, safeLow - wingWidth)} PE & ${safeHigh + wingWidth} CE.`,
        rationale:
          'Flagship non-directional income strategy (Biswas Ch 5A): earns full net credit if spot expires anywhere inside your Lower–Upper limits with strictly capped tail loss.',
        bookReference: 'Biswas Ch 5A (Iron Condor) · Natenberg Ch 11',
        legs: [
          buildLeg('leg-1', 'BUY', 'PE', Math.max(step, safeLow - wingWidth), lots, params),
          buildLeg('leg-2', 'SELL', 'PE', safeLow, lots, params),
          buildLeg('leg-3', 'SELL', 'CE', safeHigh, lots, params),
          buildLeg('leg-4', 'BUY', 'CE', safeHigh + wingWidth, lots, params),
        ],
      },
      params
    ),
    assembleStrategy(
      {
        id: 'iron-butterfly',
        name: 'Iron Butterfly',
        riskTier: 'Moderate',
        directionType: 'Non-Directional',
        categoryTag: 'Butterfly · Higher Credit',
        summary: `Sell ${mid} PE & ${mid} CE, buy protective wings at ${safeLow} PE & ${safeHigh} CE.`,
        rationale:
          'Tighter body centered at midpoint ₹' +
          mid.toLocaleString('en-IN') +
          ' (Natenberg Ch 11): collects larger credit and higher peak return than an Iron Condor while keeping wings defined.',
        bookReference: 'Natenberg Ch 11 (Iron Butterfly)',
        legs: [
          buildLeg('leg-1', 'BUY', 'PE', safeLow, lots, params),
          buildLeg('leg-2', 'SELL', 'PE', mid, lots, params),
          buildLeg('leg-3', 'SELL', 'CE', mid, lots, params),
          buildLeg('leg-4', 'BUY', 'CE', safeHigh, lots, params),
        ],
      },
      params
    ),
    assembleStrategy(
      {
        id: 'short-strangle',
        name: 'Short Strangle',
        riskTier: 'Aggressive',
        directionType: 'Non-Directional',
        categoryTag: 'Max Theta Capture · Unhedged Wings',
        summary: `Sell ${safeLow} PE & ${safeHigh} CE without outer protective wings for maximum credit.`,
        rationale:
          'Natenberg Ch 10: collects full unhedged Theta across the ₹' +
          safeLow.toLocaleString('en-IN') +
          '–₹' +
          safeHigh.toLocaleString('en-IN') +
          ' band, requiring higher NSE margin and strict stop-loss/adjustment discipline.',
        bookReference: 'Natenberg Ch 10 (Short Strangle & Margin Risk)',
        hasUnlimitedDownside: true,
        legs: [
          buildLeg('leg-1', 'SELL', 'PE', safeLow, lots, params),
          buildLeg('leg-2', 'SELL', 'CE', safeHigh, lots, params),
        ],
      },
      params
    ),
  ];
}

export const OPTIONS_INSTRUMENTS: UnderlyingInstrument[] = [
  {
    symbol: 'NIFTY',
    name: 'NIFTY 50 Index',
    spot: 25666.7,
    changePct: -0.9,
    lotSize: 75,
    strikeStep: 50,
    defaultIvPct: 14.2,
    category: 'Index',
    sector: 'Broad Market Index',
    catalystNote:
      'Testing 20-day EMA support near 25,600 amid FII index futures hedging and RBI liquidity cues.',
  },
  {
    symbol: 'BANKNIFTY',
    name: 'NIFTY Bank Index',
    spot: 53420.4,
    changePct: -0.65,
    lotSize: 30,
    strikeStep: 100,
    defaultIvPct: 16.8,
    category: 'Index',
    sector: 'Banking & Financials',
    catalystNote:
      'Private & PSU banks consolidating ahead of credit growth and treasury yield prints.',
  },
  {
    symbol: 'RELIANCE',
    name: 'Reliance Industries Ltd.',
    spot: 1294.5,
    changePct: 1.45,
    lotSize: 500,
    strikeStep: 20,
    defaultIvPct: 22.4,
    category: 'F&O Stock',
    sector: 'Energy, Telecom & Retail',
    catalystNote:
      'Rising on Jio ARPU expansion estimates and refinery GRM recovery with fresh long build-up in Dec futures.',
  },
  {
    symbol: 'TITAN',
    name: 'Titan Company Ltd.',
    spot: 3480.0,
    changePct: 2.15,
    lotSize: 175,
    strikeStep: 50,
    defaultIvPct: 24.5,
    category: 'F&O Stock',
    sector: 'Consumer Durables',
    catalystNote:
      'Strong festive jewellery same-store sales momentum & institutional accumulation driving short covering above ₹3,400.',
  },
  {
    symbol: 'SBIN',
    name: 'State Bank of India',
    spot: 842.6,
    changePct: 1.12,
    lotSize: 750,
    strikeStep: 10,
    defaultIvPct: 26.2,
    category: 'F&O Stock',
    sector: 'PSU Banking',
    catalystNote:
      'Steady NIM guidance and improving asset quality attracting mutual fund & FII cash buying.',
  },
  {
    symbol: 'INFY',
    name: 'Infosys Ltd.',
    spot: 1945.2,
    changePct: 1.78,
    lotSize: 400,
    strikeStep: 20,
    defaultIvPct: 23.1,
    category: 'F&O Stock',
    sector: 'IT Services',
    catalystNote:
      'US BFSI deal-win pipeline optimism and USD/INR tailwinds pushing call writers to cover ₹1,940 strikes.',
  },
  {
    symbol: 'HDFCBANK',
    name: 'HDFC Bank Ltd.',
    spot: 1798.4,
    changePct: -0.32,
    lotSize: 550,
    strikeStep: 20,
    defaultIvPct: 18.6,
    category: 'F&O Stock',
    sector: 'Private Banking',
    catalystNote:
      'Range-bound consolidation near ₹1,800 with heavy straddle writing and improving deposit-to-credit ratio.',
  },
  {
    symbol: 'TATAMOTORS',
    name: 'Tata Motors Ltd.',
    spot: 786.3,
    changePct: -1.42,
    lotSize: 550,
    strikeStep: 10,
    defaultIvPct: 29.8,
    category: 'F&O Stock',
    sector: 'Automobiles',
    catalystNote:
      'JLR wholesale mix caution weighing on near-term price while domestic EV margin trajectory remains supportive.',
  },
  {
    symbol: 'AXISBANK',
    name: 'Axis Bank Ltd.',
    spot: 1158.9,
    changePct: 0.85,
    lotSize: 625,
    strikeStep: 20,
    defaultIvPct: 23.4,
    category: 'F&O Stock',
    sector: 'Private Banking',
    catalystNote:
      'Steady institutional delivery volume near 1,150 support with balanced call/put open interest.',
  },
  {
    symbol: 'ITC',
    name: 'ITC Ltd.',
    spot: 472.5,
    changePct: 0.48,
    lotSize: 1600,
    strikeStep: 5,
    defaultIvPct: 17.5,
    category: 'F&O Stock',
    sector: 'FMCG',
    catalystNote:
      'Low-beta defensive stability; classic Iron Condor and Calendar Spread candidate per Moonmoon Biswas.',
  },
];

export const EXPIRY_DATES = [
  { label: '22 Dec', fullLabel: '22 Dec 2026 (Weekly)', days: 5 },
  { label: '29 Dec', fullLabel: '29 Dec 2026 (Monthly)', days: 12 },
  { label: '05 Jan', fullLabel: '05 Jan 2027 (Weekly)', days: 19 },
  { label: '28 Jan', fullLabel: '28 Jan 2027 (Monthly)', days: 42 },
];
