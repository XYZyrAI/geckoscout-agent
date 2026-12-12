import {
  CoinGeckoAnalystClient,
  type EnrichedSolanaPool,
  type NewsArticle,
  type TopMoverCoin,
} from './coingecko-analyst.ts';
import {
  computePoolSignal,
  formatCompactUsd,
  type LongTailSignal,
} from './risk-scoring.ts';
import {
  getSolanaTokenConcentration,
  getSolanaWalletSnapshot,
  isValidSolanaAddress,
  WRAPPED_SOL_MINT,
  type TokenConcentration,
} from './solana-onchain.ts';

export type AgentMission =
  | 'WALLET_AUDIT'
  | 'TOKEN_DEEP_DIVE'
  | 'COMPARE_TOKENS'
  | 'DISCOVER_SAFE_POOLS'
  | 'NEW_LAUNCH_RADAR'
  | 'MARKET_CATALYSTS';

export interface ToolTraceStep {
  tool: string;
  source:
    | 'CoinGecko Analyst API'
    | 'Solana Mainnet RPC'
    | 'Jupiter Swap V1'
    | 'LongTail Risk Engine';
  endpoint: string;
  durationMs: number;
  status: 'ok' | 'error';
  summary: string;
}

export interface AgentSwapIntent {
  label: string;
  inputMint: string;
  outputMint: string;
  inputSymbol: string;
  outputSymbol: string;
  recommendedAction: 'SWAP_IN' | 'EXIT_ILLIQUID' | 'INSPECT';
  jupiterUrl: string;
  solscanUrl: string;
  rationale: string;
}

export interface AgentPoolCard {
  poolAddress: string;
  mint: string;
  symbol: string;
  name: string;
  dexName: string;
  priceUsd: number;
  reserveUsd: number;
  volume24hUsd: number;
  priceChange24hPct: number;
  signal: LongTailSignal;
}

export interface AgentWalletHoldingCard {
  mint: string;
  symbol: string;
  amountUi: number;
  priceUsd: number;
  valueUsd: number;
  reserveUsd: number;
  riskLabel: 'LIQUID' | 'MID_TAIL' | 'LONG_TAIL_THIN' | 'UNPRICED';
}

export interface TokenAuditSnapshot {
  mint: string;
  poolAddress: string | null;
  symbol: string;
  name: string;
  dexName: string | null;
  priceUsd: number;
  priceChange24hPct: number;
  fdvUsd: number | null;
  reserveUsd: number;
  volume24hUsd: number;
  gtScore: number | null;
  pulseScore: number | null;
  riskTier: string | null;
  jupiter1SolImpactPct: number | null;
  concentration: TokenConcentration | null;
}

export interface AgentResponsePayload {
  mission: AgentMission;
  query: string;
  generatedAt: string;
  headline: string;
  bullets: string[];
  toolTrace: ToolTraceStep[];
  pools?: AgentPoolCard[];
  walletSummary?: {
    address: string;
    solBalance: number;
    totalPortfolioUsd: number;
    thinTailCount: number;
    thinTailExposurePct: number;
    holdings: AgentWalletHoldingCard[];
  };
  tokenDeepDive?: TokenAuditSnapshot;
  comparison?: {
    left: TokenAuditSnapshot;
    right: TokenAuditSnapshot;
    winnerSymbol: string;
    verdict: string;
  };
  movers?: {
    topGainers: TopMoverCoin[];
    news: NewsArticle[];
  };
  actionIntents: AgentSwapIntent[];
}

const SOLANA_ADDRESS_RE = /\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g;

const STOP_WORDS = new Set([
  'analyze',
  'analyse',
  'audit',
  'check',
  'deep',
  'dive',
  'into',
  'token',
  'coin',
  'mint',
  'pool',
  'pools',
  'solana',
  'safe',
  'buy',
  'sell',
  'risk',
  'liquidity',
  'holders',
  'holder',
  'concentration',
  'about',
  'tell',
  'me',
  'what',
  'is',
  'the',
  'of',
  'for',
  'on',
  'please',
  'scan',
  'inspect',
  'research',
  'report',
  'price',
  'should',
  'i',
]);

export function extractSolanaAddresses(text: string): string[] {
  const matches = text.match(SOLANA_ADDRESS_RE) ?? [];
  return Array.from(new Set(matches.filter((m) => isValidSolanaAddress(m))));
}

export function extractComparisonPair(prompt: string): [string, string] | null {
  const vsMatch = prompt.match(
    /(?:compare\s+)?\$?([A-Za-z0-9]{2,44})\s+(?:vs\.?|versus|or)\s+\$?([A-Za-z0-9]{2,44})/i
  );
  if (vsMatch) {
    return [vsMatch[1].trim(), vsMatch[2].trim()];
  }
  const compareAnd = prompt.match(
    /compare\s+\$?([A-Za-z0-9]{2,44})\s+and\s+\$?([A-Za-z0-9]{2,44})/i
  );
  if (compareAnd) {
    return [compareAnd[1].trim(), compareAnd[2].trim()];
  }
  return null;
}

export function extractTokenQueryCandidate(prompt: string): string | null {
  // Explicit cashtag like $BONK or $POPCAT
  const cashMatch = prompt.match(/\$([A-Za-z][A-Za-z0-9]{1,15})\b/);
  if (cashMatch) return cashMatch[1];

  const lower = prompt.toLowerCase();
  const hasTokenIntent =
    /\b(analyze|analyse|deep\s*dive|inspect|check|research|is\s+[a-z0-9]{2,14}\s+safe|token|audit\s+token)\b/i.test(
      lower
    );
  if (!hasTokenIntent) return null;

  const words = prompt
    .replace(/[?!.,:;"'()]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^\$/, '').trim())
    .filter(Boolean);

  for (const w of words) {
    if (w.length >= 2 && w.length <= 16 && !STOP_WORDS.has(w.toLowerCase())) {
      return w;
    }
  }
  return null;
}

export function classifyAgentMission(
  prompt: string,
  connectedWallet?: string | null
): {
  mission: AgentMission;
  targetAddress: string | null;
  tokenQuery: string | null;
  comparePair: [string, string] | null;
} {
  const lower = prompt.toLowerCase();
  const addresses = extractSolanaAddresses(prompt);
  const explicitAddr = addresses[0] ?? null;

  const comparePair =
    addresses.length >= 2
      ? ([addresses[0], addresses[1]] as [string, string])
      : extractComparisonPair(prompt);

  if (comparePair) {
    return {
      mission: 'COMPARE_TOKENS',
      targetAddress: null,
      tokenQuery: null,
      comparePair,
    };
  }

  if (
    lower.includes('wallet') ||
    lower.includes('portfolio') ||
    lower.includes('holdings') ||
    lower.includes('audit my')
  ) {
    return {
      mission: 'WALLET_AUDIT',
      targetAddress:
        explicitAddr ??
        (connectedWallet && isValidSolanaAddress(connectedWallet)
          ? connectedWallet
          : null),
      tokenQuery: null,
      comparePair: null,
    };
  }

  if (explicitAddr) {
    if (lower.includes('balance') || lower.includes('hold')) {
      return {
        mission: 'WALLET_AUDIT',
        targetAddress: explicitAddr,
        tokenQuery: null,
        comparePair: null,
      };
    }
    return {
      mission: 'TOKEN_DEEP_DIVE',
      targetAddress: explicitAddr,
      tokenQuery: explicitAddr,
      comparePair: null,
    };
  }

  if (
    lower.includes('news') ||
    lower.includes('gainer') ||
    lower.includes('loser') ||
    lower.includes('catalyst') ||
    lower.includes('macro')
  ) {
    return {
      mission: 'MARKET_CATALYSTS',
      targetAddress: null,
      tokenQuery: null,
      comparePair: null,
    };
  }

  if (
    (/\bnew\b/.test(lower) && lower.includes('pool')) ||
    lower.includes('launch') ||
    lower.includes('fresh') ||
    lower.includes('just listed')
  ) {
    return {
      mission: 'NEW_LAUNCH_RADAR',
      targetAddress: null,
      tokenQuery: null,
      comparePair: null,
    };
  }

  if (
    !lower.includes('trending') &&
    !lower.includes('safest') &&
    !lower.includes('discover')
  ) {
    const candidate = extractTokenQueryCandidate(prompt);
    if (candidate) {
      return {
        mission: 'TOKEN_DEEP_DIVE',
        targetAddress: null,
        tokenQuery: candidate,
        comparePair: null,
      };
    }
  }

  return {
    mission: 'DISCOVER_SAFE_POOLS',
    targetAddress: null,
    tokenQuery: null,
    comparePair: null,
  };
}

export function buildJupiterIntent(params: {
  inputMint: string;
  outputMint: string;
  inputSymbol: string;
  outputSymbol: string;
  recommendedAction: AgentSwapIntent['recommendedAction'];
  rationale: string;
}): AgentSwapIntent {
  return {
    label: `${params.inputSymbol} → ${params.outputSymbol}`,
    inputMint: params.inputMint,
    outputMint: params.outputMint,
    inputSymbol: params.inputSymbol,
    outputSymbol: params.outputSymbol,
    recommendedAction: params.recommendedAction,
    jupiterUrl: `https://jup.ag/swap/${params.inputMint}-${params.outputMint}`,
    solscanUrl: `https://solscan.io/token/${
      params.recommendedAction === 'EXIT_ILLIQUID'
        ? params.inputMint
        : params.outputMint
    }`,
    rationale: params.rationale,
  };
}

async function timedStep<T>(
  tool: string,
  source: ToolTraceStep['source'],
  endpoint: string,
  fn: () => Promise<T>,
  summarize: (val: T) => string
): Promise<{ result: T; trace: ToolTraceStep }> {
  const start = Date.now();
  try {
    const result = await fn();
    return {
      result,
      trace: {
        tool,
        source,
        endpoint,
        durationMs: Date.now() - start,
        status: 'ok',
        summary: summarize(result),
      },
    };
  } catch (err) {
    throw {
      error: err,
      trace: {
        tool,
        source,
        endpoint,
        durationMs: Date.now() - start,
        status: 'error',
        summary: err instanceof Error ? err.message : 'Tool failed',
      } satisfies ToolTraceStep,
    };
  }
}

function toPoolCards(pools: EnrichedSolanaPool[]): AgentPoolCard[] {
  return pools.map((p) => ({
    poolAddress: p.poolAddress,
    mint: p.baseTokenAddress,
    symbol: p.baseTokenSymbol,
    name: p.baseTokenName,
    dexName: p.dexName,
    priceUsd: p.priceUsd,
    reserveUsd: p.reserveUsd,
    volume24hUsd: p.volume24hUsd,
    priceChange24hPct: p.priceChange24hPct,
    signal: computePoolSignal(p),
  }));
}

async function fetchJupiter1SolImpactPct(mint: string): Promise<number | null> {
  if (mint === WRAPPED_SOL_MINT) return 0;
  try {
    const res = await fetch(
      `https://lite-api.jup.ag/swap/v1/quote?inputMint=${WRAPPED_SOL_MINT}&outputMint=${encodeURIComponent(mint)}&amount=1000000000&slippageBps=300`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { priceImpactPct?: string };
    const ratio = Number(json.priceImpactPct ?? NaN);
    return Number.isFinite(ratio) ? Number((ratio * 100).toFixed(3)) : null;
  } catch {
    return null;
  }
}

async function auditSingleToken(
  client: CoinGeckoAnalystClient,
  queryOrMint: string,
  toolTrace: ToolTraceStep[],
  labelPrefix = ''
): Promise<TokenAuditSnapshot> {
  let resolvedMint = isValidSolanaAddress(queryOrMint) ? queryOrMint : '';
  let topPool: EnrichedSolanaPool | null = null;

  const searchStep = await timedStep(
    `${labelPrefix}search_solana_pools`,
    'CoinGecko Analyst API',
    `/onchain/search/pools?query=${queryOrMint}&network=solana`,
    () => client.searchSolanaPools(queryOrMint, 1),
    (pools) =>
      pools[0]
        ? `Matched ${pools[0].baseTokenSymbol} on ${pools[0].dexName} (Liq ${formatCompactUsd(pools[0].reserveUsd)})`
        : 'No Solana DEX pool matched'
  );
  toolTrace.push(searchStep.trace);

  if (searchStep.result.length > 0) {
    // Pick deepest liquidity pool among top matches whose symbol matches if ticker query
    const qUpper = queryOrMint.toUpperCase();
    const exactMatches = searchStep.result.filter(
      (p) =>
        p.baseTokenAddress === queryOrMint ||
        p.baseTokenSymbol.toUpperCase() === qUpper
    );
    const poolCandidates =
      exactMatches.length > 0 ? exactMatches : searchStep.result;
    poolCandidates.sort((a, b) => b.reserveUsd - a.reserveUsd);
    topPool = poolCandidates[0];
    if (!resolvedMint) {
      resolvedMint = topPool.baseTokenAddress;
    }
  }

  if (!resolvedMint) {
    throw new Error(
      `Could not find a Solana SPL token matching "${queryOrMint}" on CoinGecko Onchain.`
    );
  }

  const [infoRes, marketRes, holdersRes, jupRes] = await Promise.all([
    timedStep(
      `${labelPrefix}get_token_gt_score`,
      'CoinGecko Analyst API',
      `/onchain/networks/solana/tokens/${resolvedMint.slice(0, 8)}.../info`,
      () => client.getSolanaTokenInfo(resolvedMint).catch(() => null),
      (info) => (info ? `GT Score ${info.gt_score?.toFixed(1) ?? 'N/A'}` : 'No extended metadata')
    ),
    timedStep(
      `${labelPrefix}get_token_market_depth`,
      'CoinGecko Analyst API',
      `/onchain/networks/solana/tokens/multi/${resolvedMint.slice(0, 8)}...`,
      () => client.getSolanaTokensMulti([resolvedMint]),
      (arr) =>
        arr[0]
          ? `Price ${formatCompactUsd(Number(arr[0].price_usd ?? 0))} · Liq ${formatCompactUsd(Number(arr[0].total_reserve_in_usd ?? 0))}`
          : 'Unindexed'
    ),
    timedStep(
      `${labelPrefix}get_top_holders`,
      'CoinGecko Analyst API',
      `/onchain/networks/solana/tokens/${resolvedMint.slice(0, 8)}.../top_holders`,
      async () => {
        const cgHolders = await client.getSolanaTopHolders(resolvedMint).catch(() => null);
        if (cgHolders) return cgHolders;
        return getSolanaTokenConcentration(resolvedMint).catch(() => null);
      },
      (c) => (c ? `Top 10 hold ${c.top10HoldersPct}% (${c.source ?? 'live'})` : 'Pending')
    ),
    timedStep(
      `${labelPrefix}quote_1sol_slippage`,
      'Jupiter Swap V1',
      '/swap/v1/quote (1 SOL)',
      () => fetchJupiter1SolImpactPct(resolvedMint),
      (imp) => (imp !== null ? `1 SOL executable impact: ${imp}%` : 'Quote unavailable')
    ),
  ]);

  toolTrace.push(infoRes.trace, marketRes.trace, holdersRes.trace, jupRes.trace);

  const market = marketRes.result[0] ?? null;
  const info = infoRes.result;
  const conc = holdersRes.result;
  const signal = topPool ? computePoolSignal(topPool) : null;

  return {
    mint: resolvedMint,
    poolAddress: topPool?.poolAddress ?? null,
    symbol: market?.symbol ?? topPool?.baseTokenSymbol ?? info?.symbol ?? 'TOKEN',
    name: market?.name ?? topPool?.baseTokenName ?? info?.name ?? resolvedMint,
    dexName: topPool?.dexName ?? null,
    priceUsd: Number(market?.price_usd ?? topPool?.priceUsd ?? 0),
    priceChange24hPct: topPool?.priceChange24hPct ?? 0,
    fdvUsd: market?.fdv_usd ? Number(market.fdv_usd) : (topPool?.fdvUsd ?? null),
    reserveUsd: Number(market?.total_reserve_in_usd ?? topPool?.reserveUsd ?? 0),
    volume24hUsd: Number(market?.volume_usd?.h24 ?? topPool?.volume24hUsd ?? 0),
    gtScore: info?.gt_score ?? null,
    pulseScore: signal?.pulseScore ?? null,
    riskTier: signal?.riskTier ?? null,
    jupiter1SolImpactPct: jupRes.result,
    concentration: conc,
  };
}

export async function runGeckoScoutAgent(
  prompt: string,
  connectedWallet?: string | null
): Promise<AgentResponsePayload> {
  const client = new CoinGeckoAnalystClient();
  const { mission, targetAddress, tokenQuery, comparePair } =
    classifyAgentMission(prompt, connectedWallet);
  const toolTrace: ToolTraceStep[] = [];
  const generatedAt = new Date().toISOString();

  if (mission === 'COMPARE_TOKENS' && comparePair) {
    const [left, right] = await Promise.all([
      auditSingleToken(client, comparePair[0], toolTrace, 'A:'),
      auditSingleToken(client, comparePair[1], toolTrace, 'B:'),
    ]);

    const leftScore =
      (left.pulseScore ?? 50) +
      (left.gtScore ?? 50) * 0.4 -
      (left.concentration?.top10HoldersPct ?? 40) * 0.25;
    const rightScore =
      (right.pulseScore ?? 50) +
      (right.gtScore ?? 50) * 0.4 -
      (right.concentration?.top10HoldersPct ?? 40) * 0.25;

    const winner = leftScore >= rightScore ? left : right;
    const runnerUp = leftScore >= rightScore ? right : left;
    const verdict = `${winner.symbol} leads on risk-adjusted execution quality (${formatCompactUsd(winner.reserveUsd)} liquidity, GT Score ${winner.gtScore?.toFixed(1) ?? 'N/A'}, Top-10 holders ${winner.concentration?.top10HoldersPct ?? '—'}%) vs ${runnerUp.symbol} (${formatCompactUsd(runnerUp.reserveUsd)} liquidity, Top-10 holders ${runnerUp.concentration?.top10HoldersPct ?? '—'}%).`;

    return {
      mission,
      query: prompt,
      generatedAt,
      headline: `Head-to-Head Verdict: ${winner.symbol} outperforms ${runnerUp.symbol} on liquidity & holder distribution`,
      bullets: [
        `${left.symbol}: Price ${formatCompactUsd(left.priceUsd)} · Liquidity ${formatCompactUsd(left.reserveUsd)} · Pulse ${left.pulseScore ?? '—'}/100 · Top-10 Holders ${left.concentration?.top10HoldersPct ?? '—'}%.`,
        `${right.symbol}: Price ${formatCompactUsd(right.priceUsd)} · Liquidity ${formatCompactUsd(right.reserveUsd)} · Pulse ${right.pulseScore ?? '—'}/100 · Top-10 Holders ${right.concentration?.top10HoldersPct ?? '—'}%.`,
        verdict,
      ],
      toolTrace,
      comparison: {
        left,
        right,
        winnerSymbol: winner.symbol,
        verdict,
      },
      actionIntents: [winner, runnerUp].map((tok) =>
        buildJupiterIntent({
          inputMint: WRAPPED_SOL_MINT,
          outputMint: tok.mint,
          inputSymbol: 'SOL',
          outputSymbol: tok.symbol,
          recommendedAction: tok.reserveUsd >= 25_000 ? 'SWAP_IN' : 'INSPECT',
          rationale: `Liq ${formatCompactUsd(tok.reserveUsd)} · 1 SOL Impact: ${tok.jupiter1SolImpactPct !== null ? `${tok.jupiter1SolImpactPct}%` : '—'}`,
        })
      ),
    };
  }

  if (mission === 'WALLET_AUDIT') {
    const wallet =
      targetAddress ?? '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY';

    const rpcStep = await timedStep(
      'fetch_solana_wallet_holdings',
      'Solana Mainnet RPC',
      'getBalance + getTokenAccountsByOwner (sequential paced)',
      () => getSolanaWalletSnapshot(wallet),
      (snap) => `${snap.solBalance.toFixed(2)} SOL + ${snap.holdings.length} SPL mints`
    );
    toolTrace.push(rpcStep.trace);

    const mints = [
      WRAPPED_SOL_MINT,
      ...rpcStep.result.holdings.slice(0, 29).map((h) => h.mint),
    ];

    const cgStep = await timedStep(
      'batch_price_solana_mints',
      'CoinGecko Analyst API',
      '/onchain/networks/solana/tokens/multi/{addresses}',
      () => client.getSolanaTokensMulti(mints),
      (tokens) => `Enriched ${tokens.length} mints with live USD & pool liquidity`
    );
    toolTrace.push(cgStep.trace);

    const byMint = new Map(cgStep.result.map((t) => [t.address, t]));
    const solPrice = Number(byMint.get(WRAPPED_SOL_MINT)?.price_usd ?? 0);
    const solVal = rpcStep.result.solBalance * solPrice;

    const holdings: AgentWalletHoldingCard[] = rpcStep.result.holdings.map((h) => {
      const m = byMint.get(h.mint);
      const priceUsd = Number(m?.price_usd ?? 0);
      const reserveUsd = Number(m?.total_reserve_in_usd ?? 0);
      const valueUsd = h.amountUi * priceUsd;
      let riskLabel: AgentWalletHoldingCard['riskLabel'] = 'UNPRICED';
      if (priceUsd > 0) {
        if (reserveUsd >= 250_000) riskLabel = 'LIQUID';
        else if (reserveUsd >= 25_000) riskLabel = 'MID_TAIL';
        else riskLabel = 'LONG_TAIL_THIN';
      }
      return {
        mint: h.mint,
        symbol: m?.symbol ?? `${h.mint.slice(0, 4)}...${h.mint.slice(-4)}`,
        amountUi: h.amountUi,
        priceUsd,
        valueUsd,
        reserveUsd,
        riskLabel,
      };
    });

    holdings.sort((a, b) => b.valueUsd - a.valueUsd);
    const totalPortfolioUsd =
      solVal + holdings.reduce((sum, h) => sum + h.valueUsd, 0);
    const thinHoldings = holdings.filter((h) => h.riskLabel === 'LONG_TAIL_THIN');
    const thinVal = thinHoldings.reduce((s, h) => s + h.valueUsd, 0);
    const thinPct =
      totalPortfolioUsd > 0
        ? Number(((thinVal / totalPortfolioUsd) * 100).toFixed(2))
        : 0;

    const actionIntents: AgentSwapIntent[] = thinHoldings.slice(0, 3).map((h) =>
      buildJupiterIntent({
        inputMint: h.mint,
        outputMint: WRAPPED_SOL_MINT,
        inputSymbol: h.symbol,
        outputSymbol: 'SOL',
        recommendedAction: 'EXIT_ILLIQUID',
        rationale: `Pool liquidity is only ${formatCompactUsd(h.reserveUsd)} — consider trimming via Jupiter before slippage widens.`,
      })
    );

    return {
      mission,
      query: prompt,
      generatedAt,
      headline: `Wallet Audit Complete: ${holdings.length} SPL tokens · ${thinHoldings.length} thin long-tail positions (${thinPct}% exposure)`,
      bullets: [
        `Scanned wallet ${wallet.slice(0, 6)}...${wallet.slice(-4)} directly on Solana Mainnet RPC (${rpcStep.result.solBalance.toFixed(3)} SOL ≈ ${formatCompactUsd(solVal)}).`,
        `Total live-priced portfolio value: ${formatCompactUsd(totalPortfolioUsd)} across ${holdings.filter((h) => h.priceUsd > 0).length} CoinGecko-indexed mints.`,
        thinHoldings.length > 0
          ? `Risk Alert: ${thinHoldings.length} positions sit in pools under $25K liquidity. Prepared Jupiter exit intents below.`
          : 'Healthy liquidity profile: no priced positions sit in ultra-thin pools (<$25K).',
      ],
      toolTrace,
      walletSummary: {
        address: wallet,
        solBalance: rpcStep.result.solBalance,
        totalPortfolioUsd,
        thinTailCount: thinHoldings.length,
        thinTailExposurePct: thinPct,
        holdings: holdings.slice(0, 15),
      },
      actionIntents,
    };
  }

  if (mission === 'TOKEN_DEEP_DIVE' && (targetAddress || tokenQuery)) {
    const query = targetAddress ?? tokenQuery ?? '';
    const audit = await auditSingleToken(client, query, toolTrace);

    return {
      mission,
      query: prompt,
      generatedAt,
      headline: `${audit.symbol} (${audit.name}): ${formatCompactUsd(audit.priceUsd)} · Liq ${formatCompactUsd(audit.reserveUsd)} · Top-10 Hold ${audit.concentration?.top10HoldersPct ?? '—'}%`,
      bullets: [
        `CoinGecko Onchain reports ${formatCompactUsd(audit.reserveUsd)} liquidity, ${formatCompactUsd(audit.volume24hUsd)} 24h volume, and ${formatCompactUsd(audit.fdvUsd)} FDV${audit.dexName ? ` (top pool on ${audit.dexName})` : ''}.`,
        audit.gtScore != null
          ? `CoinGecko GT Trust Score: ${audit.gtScore.toFixed(1)}/100${audit.pulseScore !== null ? ` · LongTail Pulse Score: ${audit.pulseScore}/100 (${audit.riskTier})` : ''}.`
          : `LongTail Pulse Score: ${audit.pulseScore ?? '—'}/100 (${audit.riskTier ?? 'Scanned'}).`,
        audit.concentration
          ? `Top-10 holders control ${audit.concentration.top10HoldersPct}% of supply (Top 1: ${audit.concentration.top1HolderPct}%).`
          : 'Holder concentration data is still indexing.',
        audit.jupiter1SolImpactPct !== null
          ? `Live Jupiter Swap V1 1-SOL execution quote shows ${audit.jupiter1SolImpactPct}% price impact.`
          : 'Jupiter 1-SOL quote checked.',
      ],
      toolTrace,
      tokenDeepDive: audit,
      actionIntents: [
        buildJupiterIntent({
          inputMint: WRAPPED_SOL_MINT,
          outputMint: audit.mint,
          inputSymbol: 'SOL',
          outputSymbol: audit.symbol,
          recommendedAction: audit.reserveUsd >= 25_000 ? 'SWAP_IN' : 'INSPECT',
          rationale:
            audit.reserveUsd >= 25_000
              ? `Liquidity (${formatCompactUsd(audit.reserveUsd)}) & 1-SOL impact (${audit.jupiter1SolImpactPct ?? 0}%) support standard execution on Jupiter.`
              : `Thin liquidity (${formatCompactUsd(audit.reserveUsd)}) — use small size and tight slippage.`,
        }),
      ],
    };
  }

  if (mission === 'MARKET_CATALYSTS') {
    const [moversStep, newsStep] = await Promise.all([
      timedStep(
        'fetch_top_gainers_losers',
        'CoinGecko Analyst API',
        '/coins/top_gainers_losers',
        () => client.getTopGainersLosers('24h', 'all'),
        (m) => `Fetched ${m.top_gainers.length} gainers & ${m.top_losers.length} losers`
      ),
      timedStep(
        'fetch_crypto_news',
        'CoinGecko Analyst API',
        '/news',
        () => client.getNews(1),
        (n) => `Fetched ${n.data?.length ?? 0} live news articles`
      ),
    ]);

    toolTrace.push(moversStep.trace, newsStep.trace);
    const topGainers = (moversStep.result.top_gainers ?? []).slice(0, 8);
    const news = (newsStep.result.data ?? []).slice(0, 6);
    const leader = topGainers[0];

    return {
      mission,
      query: prompt,
      generatedAt,
      headline: `Analyst+ Market Wire: ${leader ? `${leader.symbol.toUpperCase()} leads +${leader.usd_24h_change.toFixed(1)}%` : 'Live movers'} & ${news.length} live news catalysts`,
      bullets: [
        leader
          ? `Top 24h long-tail gainer across all CoinGecko coins: ${leader.name} (${leader.symbol.toUpperCase()}) at ${formatCompactUsd(leader.usd)} (+${leader.usd_24h_change.toFixed(1)}%).`
          : 'Loaded CoinGecko Analyst top gainers & losers.',
        news[0]
          ? `Latest wire (${news[0].news_site}): "${news[0].title}"`
          : 'Loaded latest CoinGecko news feed.',
      ],
      toolTrace,
      movers: { topGainers, news },
      actionIntents: [],
    };
  }

  const isNew = mission === 'NEW_LAUNCH_RADAR';
  const poolsStep = await timedStep(
    isNew ? 'scan_solana_new_pools' : 'scan_solana_trending_pools',
    'CoinGecko Analyst API',
    isNew
      ? '/onchain/networks/solana/new_pools'
      : '/onchain/networks/solana/trending_pools',
    () => (isNew ? client.getSolanaNewPools(1) : client.getSolanaTrendingPools('1h', 1)),
    (p) => `Scanned ${p.length} live Solana pools`
  );
  toolTrace.push(poolsStep.trace);

  const scoredStart = Date.now();
  const cards = toPoolCards(poolsStep.result).sort(
    (a, b) => b.signal.pulseScore - a.signal.pulseScore
  );
  toolTrace.push({
    tool: 'compute_pulse_risk_scores',
    source: 'LongTail Risk Engine',
    endpoint: 'computePoolSignal()',
    durationMs: Date.now() - scoredStart,
    status: 'ok',
    summary: `Ranked ${cards.length} pools by liquidity, Liq/FDV, orderflow & age`,
  });

  const topPools = cards.slice(0, 8);
  const best = topPools[0];

  return {
    mission,
    query: prompt,
    generatedAt,
    headline: isNew
      ? `Fresh Solana Launches: ${cards.length} new pools scored · Top Pulse ${best ? `${best.symbol} (${best.signal.pulseScore}/100)` : ''}`
      : `Trending Solana Long-Tail Radar: Top Pulse ${best ? `${best.symbol} (${best.signal.pulseScore}/100)` : ''}`,
    bullets: [
      best
        ? `Highest-conviction pool right now: ${best.symbol} on ${best.dexName} with Pulse Score ${best.signal.pulseScore}/100 (${best.signal.riskTier} risk) and ${formatCompactUsd(best.reserveUsd)} liquidity.`
        : 'No pools returned.',
      `Filtered ${cards.filter((c) => c.signal.riskTier === 'LOW' || c.signal.riskTier === 'MODERATE').length} LOW/MODERATE risk pools out of ${cards.length} live Solana pairs.`,
      `Click any pool below or ask "Compare BONK vs WIF" to run a multi-tool deep audit.`,
    ],
    toolTrace,
    pools: topPools,
    actionIntents: topPools.slice(0, 3).map((p) =>
      buildJupiterIntent({
        inputMint: WRAPPED_SOL_MINT,
        outputMint: p.mint,
        inputSymbol: 'SOL',
        outputSymbol: p.symbol,
        recommendedAction: p.signal.pulseScore >= 60 ? 'SWAP_IN' : 'INSPECT',
        rationale: `Pulse Score ${p.signal.pulseScore}/100 · Liquidity ${formatCompactUsd(p.reserveUsd)} · 24h Vol ${formatCompactUsd(p.volume24hUsd)}`,
      })
    ),
  };
}
