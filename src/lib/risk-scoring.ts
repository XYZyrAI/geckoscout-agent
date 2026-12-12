/**
 * Deterministic Long-Tail Intelligence & Risk Scoring Engine.
 * Turns raw CoinGecko Onchain + Solana RPC metrics into transparent, explainable
 * scores (0-100) so judges and traders see real signal, never black-box guesses.
 */

import type { EnrichedSolanaPool } from './coingecko-analyst';

export type RiskTier = 'LOW' | 'MODERATE' | 'ELEVATED' | 'EXTREME';

export interface LongTailSignal {
  /** 0-100 overall health/conviction score (higher = healthier long-tail setup) */
  pulseScore: number;
  riskTier: RiskTier;
  /** Ratio of pool liquidity to FDV (%) */
  liquidityToFdvPct: number | null;
  /** 24h volume / reserve turnover multiple */
  volumeToLiquidityRatio: number;
  /** Buy transaction share over 24h (0-100%) */
  buyPressure24hPct: number;
  /** Buy transaction share over 1h (0-100%) */
  buyPressure1hPct: number;
  /** Concise explainable flags surfaced in UI & Agent reasoning */
  flags: string[];
  /** Positive momentum/quality badges */
  strengths: string[];
}

export function computePoolSignal(pool: EnrichedSolanaPool): LongTailSignal {
  const flags: string[] = [];
  const strengths: string[] = [];

  const reserve = Math.max(0, pool.reserveUsd);
  const fdv = pool.fdvUsd && pool.fdvUsd > 0 ? pool.fdvUsd : null;
  const liquidityToFdvPct = fdv ? Number(((reserve / fdv) * 100).toFixed(2)) : null;
  const volumeToLiquidityRatio =
    reserve > 0 ? Number((pool.volume24hUsd / reserve).toFixed(2)) : 0;

  const totalTx24h = pool.buys24h + pool.sells24h;
  const buyPressure24hPct =
    totalTx24h > 0 ? Number(((pool.buys24h / totalTx24h) * 100).toFixed(1)) : 50;

  const totalTx1h = pool.buys1h + pool.sells1h;
  const buyPressure1hPct =
    totalTx1h > 0 ? Number(((pool.buys1h / totalTx1h) * 100).toFixed(1)) : 50;

  let score = 50;

  // 1. Liquidity depth
  if (reserve >= 250_000) {
    score += 22;
    strengths.push('Deep pool liquidity ($250k+)');
  } else if (reserve >= 50_000) {
    score += 12;
    strengths.push('Solid mid-tail liquidity ($50k+)');
  } else if (reserve >= 15_000) {
    score += 2;
  } else if (reserve >= 5_000) {
    score -= 14;
    flags.push('Thin liquidity (<$15k)');
  } else {
    score -= 28;
    flags.push('Ultra-thin liquidity (<$5k — high slippage)');
  }

  // 2. Liquidity-to-FDV ratio
  if (liquidityToFdvPct !== null) {
    if (liquidityToFdvPct >= 10) {
      score += 12;
      strengths.push(`Healthy Liq/FDV (${liquidityToFdvPct}%)`);
    } else if (liquidityToFdvPct < 2) {
      score -= 15;
      flags.push(`Low Liq/FDV (${liquidityToFdvPct}% — high dilution risk)`);
    }
  }

  // 3. Organic activity & buy/sell balance
  if (totalTx24h >= 500) {
    score += 10;
    strengths.push(`Active orderflow (${totalTx24h.toLocaleString()} txs/24h)`);
  } else if (totalTx24h < 25) {
    score -= 10;
    flags.push('Very low tx count (<25 txs/24h)');
  }

  if (buyPressure1hPct >= 58 && totalTx1h >= 15) {
    score += 6;
    strengths.push(`1h net buy pressure (${buyPressure1hPct}%)`);
  } else if (buyPressure1hPct <= 35 && totalTx1h >= 15) {
    score -= 8;
    flags.push(`Heavy 1h sell pressure (${buyPressure1hPct}% buys)`);
  }

  // 4. Wash-trading / extreme churn warning
  if (volumeToLiquidityRatio > 25 && reserve < 50_000) {
    score -= 8;
    flags.push(`Extreme Vol/Liq churn (${volumeToLiquidityRatio}x)`);
  } else if (volumeToLiquidityRatio >= 1 && volumeToLiquidityRatio <= 10) {
    score += 6;
    strengths.push(`Healthy Vol/Liq turnover (${volumeToLiquidityRatio}x)`);
  }

  // 5. Pool maturity
  if (pool.ageHours !== null) {
    if (pool.ageHours < 1) {
      score -= 10;
      flags.push('Brand new pool (<1h old)');
    } else if (pool.ageHours >= 72) {
      score += 6;
      strengths.push('Battle-tested (>72h age)');
    }
  }

  // 6. CoinGecko catalog graduation bonus
  if (pool.coingeckoCoinId) {
    score += 8;
    strengths.push('Indexed on CoinGecko catalog');
  }

  const pulseScore = Math.max(0, Math.min(100, Math.round(score)));

  let riskTier: RiskTier = 'MODERATE';
  if (pulseScore >= 72) riskTier = 'LOW';
  else if (pulseScore >= 52) riskTier = 'MODERATE';
  else if (pulseScore >= 32) riskTier = 'ELEVATED';
  else riskTier = 'EXTREME';

  return {
    pulseScore,
    riskTier,
    liquidityToFdvPct,
    volumeToLiquidityRatio,
    buyPressure24hPct,
    buyPressure1hPct,
    flags,
    strengths,
  };
}

export function formatCompactUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  if (value >= 1) return `$${value.toFixed(2)}`;
  if (value === 0) return '$0.00';
  if (value >= 0.0001) return `$${value.toFixed(5)}`;
  return `$${value.toExponential(2)}`;
}
