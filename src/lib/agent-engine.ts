import {
  CoinGeckoAnalystClient,
  type EnrichedSolanaPool,
  type NewsArticle,
  type TopMoverCoin,
} from './coingecko-analyst.ts';
import { computePoolSignal, formatCompactUsd, type LongTailSignal } from './risk-scoring.ts';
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
  | 'DISCOVER_SAFE_POOLS'
  | 'NEW_LAUNCH_RADAR'
  | 'MARKET_CATALYSTS';

export interface ToolTraceStep {
  tool: string;
  source: 'CoinGecko Analyst API' | 'Solana Mainnet RPC' | 'LongTail Risk Engine';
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
  tokenDeepDive?: {
    mint: string;
    symbol: string;
    name: string;
    priceUsd: number;
    fdvUsd: number | null;
    reserveUsd: number;
    gtScore: number | null;
    concentration: TokenConcentration | null;
  };
  movers?: {
    topGainers: TopMoverCoin[];
    news: NewsArticle[];
  };
  actionIntents: AgentSwapIntent[];
}

const SOLANA_ADDRESS_RE = /\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g;

export function extractSolanaAddresses(text: string): string[] {
  const matches = text.match(SOLANA_ADDRESS_RE) ?? [];
  return Array.from(new Set(matches.filter((m) => isValidSolanaAddress(m))));
}

export function classifyAgentMission(
  prompt: string,
  connectedWallet?: string | null
): { mission: AgentMission; targetAddress: string | null } {
  const lower = prompt.toLowerCase();
  const addresses = extractSolanaAddresses(prompt);
  const explicitAddr = addresses[0] ?? null;

  if (
    lower.includes('wallet') ||
    lower.includes('portfolio') ||
    lower.includes('holdings') ||
    lower.includes('audit my')
  ) {
    return {
      mission: 'WALLET_AUDIT',
      targetAddress: explicitAddr ?? (connectedWallet && isValidSolanaAddress(connectedWallet) ? connectedWallet : null),
    };
  }

  if (explicitAddr) {
    if (lower.includes('balance') || lower.includes('hold')) {
      return { mission: 'WALLET_AUDIT', targetAddress: explicitAddr };
    }
    return { mission: 'TOKEN_DEEP_DIVE', targetAddress: explicitAddr };
  }

  if (
    lower.includes('news') ||
    lower.includes('gainer') ||
    lower.includes('loser') ||
    lower.includes('catalyst') ||
    lower.includes('macro')
  ) {
    return { mission: 'MARKET_CATALYSTS', targetAddress: null };
  }

  if (
    /\bnew\b/.test(lower) ||
    lower.includes('launch') ||
    lower.includes('fresh') ||
    lower.includes('just listed')
  ) {
    return { mission: 'NEW_LAUNCH_RADAR', targetAddress: null };
  }

  return { mission: 'DISCOVER_SAFE_POOLS', targetAddress: null };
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

export async function runGeckoScoutAgent(
  prompt: string,
  connectedWallet?: string | null
): Promise<AgentResponsePayload> {
  const client = new CoinGeckoAnalystClient();
  const { mission, targetAddress } = classifyAgentMission(prompt, connectedWallet);
  const toolTrace: ToolTraceStep[] = [];
  const generatedAt = new Date().toISOString();

  if (mission === 'WALLET_AUDIT') {
    const wallet =
      targetAddress ?? '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY';

    const rpcStep = await timedStep(
      'fetch_solana_wallet_holdings',
      'Solana Mainnet RPC',
      'getBalance + getParsedTokenAccountsByOwner',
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

  if (mission === 'TOKEN_DEEP_DIVE' && targetAddress) {
    const [infoRes, marketRes, concRes] = await Promise.all([
      timedStep(
        'get_token_gt_score',
        'CoinGecko Analyst API',
        `/onchain/networks/solana/tokens/${targetAddress.slice(0, 8)}.../info`,
        () => client.getSolanaTokenInfo(targetAddress).catch(() => null),
        (info) => (info ? `GT Score ${info.gt_score ?? 'N/A'}` : 'No extended metadata')
      ),
      timedStep(
        'get_token_market_depth',
        'CoinGecko Analyst API',
        `/onchain/networks/solana/tokens/multi/${targetAddress.slice(0, 8)}...`,
        () => client.getSolanaTokensMulti([targetAddress]),
        (arr) => (arr[0] ? `Price $${arr[0].price_usd ?? '0'}` : 'Not indexed')
      ),
      timedStep(
        'get_holder_concentration',
        'Solana Mainnet RPC',
        'getTokenSupply + getTokenLargestAccounts',
        () => getSolanaTokenConcentration(targetAddress).catch(() => null),
        (c) => (c ? `Top 10 hold ${c.top10HoldersPct}%` : 'RPC concentration unavailable')
      ),
    ]);

    toolTrace.push(infoRes.trace, marketRes.trace, concRes.trace);

    const market = marketRes.result[0] ?? null;
    const info = infoRes.result;
    const conc = concRes.result;
    const symbol = market?.symbol ?? info?.symbol ?? 'TOKEN';
    const name = market?.name ?? info?.name ?? targetAddress;
    const priceUsd = Number(market?.price_usd ?? 0);
    const reserveUsd = Number(market?.total_reserve_in_usd ?? 0);
    const fdvUsd = market?.fdv_usd ? Number(market.fdv_usd) : null;

    return {
      mission,
      query: prompt,
      generatedAt,
      headline: `${symbol} Deep Dive: ${formatCompactUsd(priceUsd)} · Liquidity ${formatCompactUsd(reserveUsd)} · Top 10 Hold ${conc?.top10HoldersPct ?? '—'}%`,
      bullets: [
        `CoinGecko Onchain reports ${formatCompactUsd(reserveUsd)} total pool reserve and ${formatCompactUsd(fdvUsd)} FDV.`,
        info?.gt_score != null
          ? `CoinGecko GT Trust Score: ${info.gt_score.toFixed(1)}/100 (${info.gt_verified ? 'Verified' : 'Unverified'}).`
          : 'GT Trust Score is still pending for this long-tail mint.',
        conc
          ? `Live Solana RPC shows top 1 holder owns ${conc.top1HolderPct}% and top 10 own ${conc.top10HoldersPct}% of supply.`
          : 'Could not read largest token accounts from Solana RPC.',
      ],
      toolTrace,
      tokenDeepDive: {
        mint: targetAddress,
        symbol,
        name,
        priceUsd,
        fdvUsd,
        reserveUsd,
        gtScore: info?.gt_score ?? null,
        concentration: conc,
      },
      actionIntents: [
        buildJupiterIntent({
          inputMint: WRAPPED_SOL_MINT,
          outputMint: targetAddress,
          inputSymbol: 'SOL',
          outputSymbol: symbol,
          recommendedAction: reserveUsd >= 25_000 ? 'SWAP_IN' : 'INSPECT',
          rationale:
            reserveUsd >= 25_000
              ? `Liquidity (${formatCompactUsd(reserveUsd)}) supports standard order sizes on Jupiter.`
              : `Thin liquidity (${formatCompactUsd(reserveUsd)}) — use small size and tight slippage.`,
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
      headline: `Analyst+ Market Wire: ${leader ? `${leader.symbol.toUpperCase()} leads +${leader.usd_24h_change.toFixed(1)}%` : 'Live movers'} & ${news.length} catalysts`,
      bullets: [
        leader
          ? `Top 24h long-tail gainer across all CoinGecko coins: ${leader.name} (${leader.symbol.toUpperCase()}) at ${formatCompactUsd(leader.usd)} (+${leader.usd_24h_change.toFixed(1)}%).`
          : 'Loaded CoinGecko Analyst top gainers & losers.',
        news[0]
          ? `Latest headline (${news[0].news_site}): "${news[0].title}"`
          : 'Loaded latest CoinGecko news feed.',
      ],
      toolTrace,
      movers: { topGainers, news },
      actionIntents: [],
    };
  }

  // Default: DISCOVER_SAFE_POOLS or NEW_LAUNCH_RADAR
  const isNew = mission === 'NEW_LAUNCH_RADAR';
  const poolsStep = await timedStep(
    isNew ? 'scan_solana_new_pools' : 'scan_solana_trending_pools',
    'CoinGecko Analyst API',
    isNew ? '/onchain/networks/solana/new_pools' : '/onchain/networks/solana/trending_pools',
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
      `Click any pool below or paste its mint to trigger a Solana Mainnet Top-10 holder concentration scan.`,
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
