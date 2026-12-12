/**
 * Shared CoinGecko Analyst (Pro) API + Onchain (GeckoTerminal) Client
 * Designed for the Long Tail: CoinGecko x Superteam Solana Hackathon.
 *
 * Security: Server-side ONLY. Never import this in client components or expose
 * COINGECKO_API_KEY via NEXT_PUBLIC_* variables.
 */

export type CoinGeckoTier = 'pro' | 'demo';

export interface CoinGeckoConfig {
  apiKey?: string;
  tier?: CoinGeckoTier;
}

export interface CoinGeckoKeyInfo {
  plan: string;
  rate_limit_request_per_minute: number;
  monthly_call_credit: number;
  current_total_monthly_calls: number;
  current_remaining_monthly_calls: number;
}

export interface TopMoverCoin {
  id: string;
  symbol: string;
  name: string;
  image: string;
  market_cap_rank: number | null;
  usd: number;
  usd_24h_vol: number;
  usd_24h_change: number;
  usd_1h_change?: number | null;
  usd_7d_change?: number | null;
}

export interface TopGainersLosersResponse {
  top_gainers: TopMoverCoin[];
  top_losers: TopMoverCoin[];
}

export interface NewListedCoin {
  id: string;
  symbol: string;
  name: string;
  activated_at: number;
}

export interface NewsArticle {
  id: string;
  title: string;
  description: string;
  author: string;
  url: string;
  updated_at: number;
  news_site: string;
  thumb_2x?: string;
  related_coin_ids?: string[];
}

export interface NewsResponse {
  data: NewsArticle[];
  count?: number;
  page?: number;
}

export interface TrendingCategory {
  id: number | string;
  name: string;
  coins_count: number;
  market_cap_1h_change?: number;
  market_cap_change_24h?: number;
  volume_24h?: number;
}

export interface TrendingSearchCoin {
  id: string;
  coin_id: number;
  name: string;
  symbol: string;
  market_cap_rank: number | null;
  thumb: string;
  price_usd?: number | null;
  price_change_24h_pct?: number | null;
}

export interface TrendingSearchSummary {
  coins: TrendingSearchCoin[];
  categories: TrendingCategory[];
}

export interface PoolTransactionWindow {
  buys: number;
  sells: number;
  buyers?: number;
  sellers?: number;
}

export interface OnchainPoolAttributes {
  base_token_price_usd: string | null;
  base_token_price_native_currency: string | null;
  quote_token_price_usd: string | null;
  address: string;
  name: string;
  pool_created_at: string | null;
  fdv_usd: string | null;
  market_cap_usd: string | null;
  price_change_percentage?: {
    m5?: string | null;
    m15?: string | null;
    m30?: string | null;
    h1?: string | null;
    h6?: string | null;
    h24?: string | null;
  };
  transactions?: {
    m5?: PoolTransactionWindow;
    m15?: PoolTransactionWindow;
    m30?: PoolTransactionWindow;
    h1?: PoolTransactionWindow;
    h6?: PoolTransactionWindow;
    h24?: PoolTransactionWindow;
  };
  volume_usd?: {
    m5?: string | null;
    m15?: string | null;
    m30?: string | null;
    h1?: string | null;
    h6?: string | null;
    h24?: string | null;
  };
  reserve_in_usd: string | null;
}

export interface OnchainPoolResource {
  id: string;
  type: 'pool';
  attributes: OnchainPoolAttributes;
  relationships?: {
    base_token?: { data?: { id: string; type: string } };
    quote_token?: { data?: { id: string; type: string } };
    dex?: { data?: { id: string; type: string } };
  };
}

export interface OnchainIncludedResource {
  id: string;
  type: 'token' | 'dex' | 'network' | string;
  attributes: {
    address?: string;
    name?: string;
    symbol?: string;
    decimals?: number;
    image_url?: string | null;
    coingecko_coin_id?: string | null;
  };
}

export interface OnchainPoolsResponse {
  data: OnchainPoolResource[];
  included?: OnchainIncludedResource[];
}

export interface EnrichedSolanaPool {
  id: string;
  poolAddress: string;
  name: string;
  dexName: string;
  baseTokenAddress: string;
  baseTokenSymbol: string;
  baseTokenName: string;
  baseTokenImage: string | null;
  baseTokenDecimals: number;
  coingeckoCoinId: string | null;
  priceUsd: number;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  reserveUsd: number;
  volume24hUsd: number;
  volume1hUsd: number;
  priceChange1hPct: number;
  priceChange24hPct: number;
  buys24h: number;
  sells24h: number;
  buys1h: number;
  sells1h: number;
  poolCreatedAt: string | null;
  ageHours: number | null;
}

export interface OnchainTokenAttributes {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  image_url: string | null;
  coingecko_coin_id: string | null;
  total_supply?: string | null;
  normalized_total_supply?: string | null;
  price_usd: string | null;
  fdv_usd: string | null;
  total_reserve_in_usd: string | null;
  volume_usd?: {
    h24?: string | null;
  };
  market_cap_usd: string | null;
  launchpad_details?: {
    graduation_percentage?: number;
    completed?: boolean;
    completed_at?: string;
    migrated_destination_pool_address?: string;
  } | null;
}

export interface OnchainMultiTokenResponse {
  data: Array<{
    id: string;
    type: 'token';
    attributes: OnchainTokenAttributes;
  }>;
}

export interface OnchainTokenInfoAttributes {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  image_url: string | null;
  coingecko_coin_id: string | null;
  websites?: string[];
  discord_url?: string | null;
  telegram_handle?: string | null;
  twitter_handle?: string | null;
  description?: string | null;
  gt_score?: number | null;
  gt_score_details?: {
    pool?: number;
    transaction?: number;
    creation?: number;
    info?: number;
    holders?: number;
  } | null;
  gt_verified?: boolean;
  categories?: string[];
}

export interface OnchainTokenInfoResponse {
  data: {
    id: string;
    type: 'token';
    attributes: OnchainTokenInfoAttributes;
  };
}

export interface OhlcvCandle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface TopHolderEntry {
  rank: number;
  address: string;
  label: string | null;
  uiAmount: number;
  pctOfSupply: number;
  valueUsd: number | null;
}

export interface TopHoldersConcentration {
  mint: string;
  source: 'coingecko-onchain' | 'solana-rpc';
  lastUpdatedAt?: string | null;
  totalSupplyUi: number;
  top1HolderPct: number;
  top5HoldersPct: number;
  top10HoldersPct: number;
  largestAccounts: TopHolderEntry[];
}

export interface OnchainPoolTrade {
  id: string;
  txHash: string;
  makerAddress: string;
  kind: 'buy' | 'sell';
  blockNumber: number;
  timestamp: string;
  volumeUsd: number;
  fromTokenAmount: number;
  toTokenAmount: number;
  isAnomalous: boolean;
}

export class CoinGeckoApiError extends Error {
  status: number;
  code: 'MISSING_KEY' | 'RATE_LIMITED' | 'UNAUTHORIZED' | 'UPSTREAM_ERROR';

  constructor(
    message: string,
    status: number,
    code: 'MISSING_KEY' | 'RATE_LIMITED' | 'UNAUTHORIZED' | 'UPSTREAM_ERROR'
  ) {
    super(message);
    this.name = 'CoinGeckoApiError';
    this.status = status;
    this.code = code;
  }
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();

function toNumber(val: string | number | null | undefined, fallback = 0): number {
  if (val === null || val === undefined || val === '') return fallback;
  const parsed = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toNullableNumber(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined || val === '') return null;
  const parsed = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(parsed) ? parsed : null;
}

interface RawNewsEntry {
  id?: string | number;
  title?: string;
  description?: string;
  author?: string;
  url?: string;
  updated_at?: number | string;
  posted_at?: string | number;
  news_site?: string;
  source_name?: string;
  thumb_2x?: string;
  image?: string;
  related_coin_ids?: string[];
}

export function normalizeNewsResponse(raw: unknown): NewsResponse {
  const list: RawNewsEntry[] = Array.isArray(raw)
    ? (raw as RawNewsEntry[])
    : Array.isArray((raw as { data?: unknown })?.data)
      ? ((raw as { data: RawNewsEntry[] }).data ?? [])
      : [];

  const articles: NewsArticle[] = list
    .filter((item) => Boolean(item && item.title && item.url))
    .map((item, idx) => {
      let unixSec = Math.floor(Date.now() / 1000);
      if (typeof item.updated_at === 'number') {
        unixSec = item.updated_at > 10_000_000_000 ? Math.floor(item.updated_at / 1000) : item.updated_at;
      } else if (typeof item.posted_at === 'string') {
        const parsed = Date.parse(item.posted_at);
        if (Number.isFinite(parsed)) unixSec = Math.floor(parsed / 1000);
      } else if (typeof item.posted_at === 'number') {
        unixSec = item.posted_at;
      }

      const related = Array.isArray(item.related_coin_ids)
        ? item.related_coin_ids.filter(Boolean)
        : [];

      const fallbackDesc =
        related.length > 0
          ? `Related assets: ${related.slice(0, 4).join(', ')}`
          : `Market intelligence via ${item.source_name ?? item.news_site ?? 'CoinGecko Wire'}`;

      return {
        id: String(item.id ?? `${item.url}-${idx}`),
        title: String(item.title ?? ''),
        description: String(item.description || fallbackDesc),
        author: String(item.author ?? ''),
        url: String(item.url ?? ''),
        updated_at: unixSec,
        news_site: String(item.source_name ?? item.news_site ?? 'CoinGecko'),
        thumb_2x: item.image ?? item.thumb_2x ?? undefined,
        related_coin_ids: related,
      };
    });

  return { data: articles, count: articles.length };
}

export class CoinGeckoAnalystClient {
  private readonly apiKey: string;
  private readonly tier: CoinGeckoTier;
  private readonly baseUrl: string;
  private readonly headerName: string;

  constructor(config: CoinGeckoConfig = {}) {
    this.apiKey = (config.apiKey ?? process.env.COINGECKO_API_KEY ?? '').trim();
    const envTier = (process.env.COINGECKO_API_TIER ?? 'pro').toLowerCase();
    this.tier = config.tier ?? (envTier === 'demo' ? 'demo' : 'pro');
    this.baseUrl =
      this.tier === 'pro'
        ? 'https://pro-api.coingecko.com/api/v3'
        : 'https://api.coingecko.com/api/v3';
    this.headerName =
      this.tier === 'pro' ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key';
  }

  public isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  public getTier(): CoinGeckoTier {
    return this.tier;
  }

  private async request<T>(
    path: string,
    params: Record<string, string | number | boolean | undefined> = {},
    ttlMs = 30_000
  ): Promise<T> {
    if (!this.apiKey) {
      throw new CoinGeckoApiError(
        'COINGECKO_API_KEY is not configured. Add your CoinGecko Analyst API key to .env.local.',
        503,
        'MISSING_KEY'
      );
    }

    const url = new URL(`${this.baseUrl}${path}`);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }

    const cacheKey = `${this.tier}:${url.toString()}`;
    const cached = memoryCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value as T;
    }

    let lastError: CoinGeckoApiError | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await fetch(url.toString(), {
        headers: {
          accept: 'application/json',
          [this.headerName]: this.apiKey,
        },
        cache: 'no-store',
      });

      if (response.ok) {
        const data = (await response.json()) as T;
        if (ttlMs > 0) {
          memoryCache.set(cacheKey, { value: data, expiresAt: Date.now() + ttlMs });
        }
        return data;
      }

      if (response.status === 429) {
        lastError = new CoinGeckoApiError(
          'CoinGecko API rate limit reached. Please retry shortly.',
          429,
          'RATE_LIMITED'
        );
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          continue;
        }
        throw lastError;
      }

      if (response.status === 401 || response.status === 403) {
        throw new CoinGeckoApiError(
          'CoinGecko API key unauthorized for this endpoint or tier. Verify COINGECKO_API_KEY and COINGECKO_API_TIER=pro.',
          response.status,
          'UNAUTHORIZED'
        );
      }

      const bodyText = await response.text().catch(() => '');
      throw new CoinGeckoApiError(
        `CoinGecko API error (${response.status}): ${bodyText.slice(0, 180)}`,
        response.status,
        'UPSTREAM_ERROR'
      );
    }

    throw lastError ?? new CoinGeckoApiError('Unexpected CoinGecko request failure', 500, 'UPSTREAM_ERROR');
  }

  public async getKeyInfo(): Promise<CoinGeckoKeyInfo> {
    return this.request<CoinGeckoKeyInfo>('/key', {}, 60_000);
  }

  public async getSolanaNewPools(page = 1): Promise<EnrichedSolanaPool[]> {
    const raw = await this.request<OnchainPoolsResponse>(
      '/onchain/networks/solana/new_pools',
      { include: 'base_token,quote_token,dex', page },
      25_000
    );
    return normalizeSolanaPools(raw);
  }

  public async getSolanaTrendingPools(
    duration: '5m' | '1h' | '6h' | '24h' = '1h',
    page = 1
  ): Promise<EnrichedSolanaPool[]> {
    const raw = await this.request<OnchainPoolsResponse>(
      '/onchain/networks/solana/trending_pools',
      { include: 'base_token,quote_token,dex', duration, page },
      25_000
    );
    return normalizeSolanaPools(raw);
  }

  public async searchSolanaPools(query: string, page = 1): Promise<EnrichedSolanaPool[]> {
    const clean = query.trim();
    if (!clean) return [];
    const raw = await this.request<OnchainPoolsResponse>(
      '/onchain/search/pools',
      { query: clean, network: 'solana', include: 'base_token,quote_token,dex', page },
      30_000
    );
    return normalizeSolanaPools(raw);
  }

  public async getTopGainersLosers(
    duration: '1h' | '24h' | '7d' = '24h',
    topCoins: '300' | '500' | '1000' | 'all' = 'all'
  ): Promise<TopGainersLosersResponse> {
    return this.request<TopGainersLosersResponse>(
      '/coins/top_gainers_losers',
      { vs_currency: 'usd', duration, top_coins: topCoins },
      60_000
    );
  }

  public async getNewlyListedCoins(): Promise<NewListedCoin[]> {
    return this.request<NewListedCoin[]>('/coins/list/new', {}, 120_000);
  }

  public async getNews(page = 1): Promise<NewsResponse> {
    const raw = await this.request<unknown>('/news', { page }, 90_000);
    return normalizeNewsResponse(raw);
  }

  public async getTrendingSearch(): Promise<TrendingSearchSummary> {
    const raw = await this.request<{
      coins?: Array<{
        item?: {
          id: string;
          coin_id: number;
          name: string;
          symbol: string;
          market_cap_rank: number | null;
          thumb: string;
          data?: {
            price?: number;
            price_change_percentage_24h?: { usd?: number };
          };
        };
      }>;
      categories?: Array<{
        id: number | string;
        name: string;
        coins_count: number;
        data?: {
          market_cap_1h_change?: number;
          market_cap_change_percentage_24h?: { usd?: number };
          total_volume?: number;
        };
      }>;
    }>('/search/trending', {}, 120_000);

    const coins: TrendingSearchCoin[] = (raw.coins ?? [])
      .map((c) => c.item)
      .filter((i): i is NonNullable<typeof i> => Boolean(i))
      .slice(0, 10)
      .map((item) => ({
        id: item.id,
        coin_id: item.coin_id,
        name: item.name,
        symbol: item.symbol,
        market_cap_rank: item.market_cap_rank ?? null,
        thumb: item.thumb,
        price_usd: toNullableNumber(item.data?.price),
        price_change_24h_pct: toNullableNumber(
          item.data?.price_change_percentage_24h?.usd
        ),
      }));

    const categories: TrendingCategory[] = (raw.categories ?? [])
      .slice(0, 8)
      .map((cat) => ({
        id: cat.id,
        name: cat.name,
        coins_count: cat.coins_count,
        market_cap_1h_change: cat.data?.market_cap_1h_change,
        market_cap_change_24h: cat.data?.market_cap_change_percentage_24h?.usd,
        volume_24h: cat.data?.total_volume,
      }));

    return { coins, categories };
  }

  public async getSolanaTokensMulti(
    addresses: string[]
  ): Promise<OnchainTokenAttributes[]> {
    const unique = Array.from(new Set(addresses.filter(Boolean))).slice(0, 30);
    if (unique.length === 0) return [];
    const encoded = encodeURIComponent(unique.join(','));
    const raw = await this.request<OnchainMultiTokenResponse>(
      `/onchain/networks/solana/tokens/multi/${encoded}`,
      {},
      30_000
    );
    return (raw.data ?? []).map((item) => item.attributes);
  }

  public async getSolanaTokenInfo(
    address: string
  ): Promise<OnchainTokenInfoAttributes | null> {
    const raw = await this.request<OnchainTokenInfoResponse>(
      `/onchain/networks/solana/tokens/${encodeURIComponent(address)}/info`,
      {},
      60_000
    );
    return raw.data?.attributes ?? null;
  }

  public async getSolanaTopHolders(
    mintAddress: string
  ): Promise<TopHoldersConcentration | null> {
    const raw = await this.request<{
      data?: {
        attributes?: {
          last_updated_at?: string;
          holders?: Array<{
            rank?: number;
            address?: string;
            label?: string | null;
            amount?: string | number;
            percentage?: string | number;
            value?: string | number | null;
          }>;
        };
      };
    }>(
      `/onchain/networks/solana/tokens/${encodeURIComponent(mintAddress)}/top_holders`,
      { holders: 15 },
      60_000
    );

    const holders = raw.data?.attributes?.holders ?? [];
    if (holders.length === 0) return null;

    const accounts: TopHolderEntry[] = holders.slice(0, 10).map((h, idx) => ({
      rank: h.rank ?? idx + 1,
      address: String(h.address ?? ''),
      label: h.label ?? null,
      uiAmount: toNumber(h.amount),
      pctOfSupply: Number(Math.min(100, toNumber(h.percentage)).toFixed(2)),
      valueUsd: toNullableNumber(h.value),
    }));

    const sumPct = (count: number) =>
      Number(
        Math.min(
          100,
          accounts.slice(0, count).reduce((acc, item) => acc + item.pctOfSupply, 0)
        ).toFixed(2)
      );

    const top1 = accounts[0];
    const estimatedTotalSupply =
      top1 && top1.pctOfSupply > 0
        ? (top1.uiAmount / top1.pctOfSupply) * 100
        : 0;

    return {
      mint: mintAddress,
      source: 'coingecko-onchain',
      lastUpdatedAt: raw.data?.attributes?.last_updated_at ?? null,
      totalSupplyUi: estimatedTotalSupply,
      top1HolderPct: sumPct(1),
      top5HoldersPct: sumPct(5),
      top10HoldersPct: sumPct(10),
      largestAccounts: accounts,
    };
  }

  public async getSolanaPoolTrades(
    poolAddress: string,
    limit = 15
  ): Promise<OnchainPoolTrade[]> {
    const raw = await this.request<{
      data?: Array<{
        id: string;
        attributes?: {
          block_number?: number;
          block_timestamp?: string;
          tx_hash?: string;
          tx_from_address?: string;
          kind?: string;
          from_token_amount?: string;
          to_token_amount?: string;
          volume_in_usd?: string;
          is_anomalous?: boolean;
        };
      }>;
    }>(
      `/onchain/networks/solana/pools/${encodeURIComponent(poolAddress)}/trades`,
      {},
      20_000
    );

    return (raw.data ?? []).slice(0, limit).map((item) => {
      const a = item.attributes ?? {};
      return {
        id: item.id,
        txHash: String(a.tx_hash ?? ''),
        makerAddress: String(a.tx_from_address ?? ''),
        kind: a.kind === 'sell' ? 'sell' : 'buy',
        blockNumber: a.block_number ?? 0,
        timestamp: String(a.block_timestamp ?? ''),
        volumeUsd: toNumber(a.volume_in_usd),
        fromTokenAmount: toNumber(a.from_token_amount),
        toTokenAmount: toNumber(a.to_token_amount),
        isAnomalous: Boolean(a.is_anomalous),
      };
    });
  }

  public async getSolanaPoolOhlcv(
    poolAddress: string,
    timeframe: 'minute' | 'hour' | 'day' = 'hour',
    limit = 48
  ): Promise<OhlcvCandle[]> {
    const raw = await this.request<{
      data?: { attributes?: { ohlcv_list?: number[][] } };
    }>(
      `/onchain/networks/solana/pools/${encodeURIComponent(poolAddress)}/ohlcv/${timeframe}`,
      { aggregate: 1, limit },
      45_000
    );
    const rows = raw.data?.attributes?.ohlcv_list ?? [];
    return rows
      .map(([ts, o, h, l, c, v]) => ({
        timestamp: ts,
        open: o,
        high: h,
        low: l,
        close: c,
        volume: v,
      }))
      .sort((a, b) => a.timestamp - b.timestamp);
  }
}

export function normalizeSolanaPools(
  raw: OnchainPoolsResponse
): EnrichedSolanaPool[] {
  const includedMap = new Map<string, OnchainIncludedResource>();
  for (const item of raw.included ?? []) {
    includedMap.set(item.id, item);
  }

  const now = Date.now();
  return (raw.data ?? []).map((pool) => {
    const attr = pool.attributes;
    const baseTokenId = pool.relationships?.base_token?.data?.id ?? '';
    const dexId = pool.relationships?.dex?.data?.id ?? '';
    const baseToken = includedMap.get(baseTokenId);
    const dex = includedMap.get(dexId);

    const baseAddress =
      baseToken?.attributes.address ??
      (baseTokenId.startsWith('solana_') ? baseTokenId.slice(7) : baseTokenId);

    const createdMs = attr.pool_created_at ? Date.parse(attr.pool_created_at) : NaN;
    const ageHours = Number.isFinite(createdMs)
      ? Math.max(0, (now - createdMs) / 3_600_000)
      : null;

    const fallbackSymbol = attr.name.split('/')[0]?.trim() || 'UNKNOWN';

    return {
      id: pool.id,
      poolAddress: attr.address,
      name: attr.name,
      dexName: dex?.attributes.name ?? dexId ?? 'Solana DEX',
      baseTokenAddress: baseAddress,
      baseTokenSymbol: baseToken?.attributes.symbol ?? fallbackSymbol,
      baseTokenName: baseToken?.attributes.name ?? fallbackSymbol,
      baseTokenImage: baseToken?.attributes.image_url ?? null,
      baseTokenDecimals: baseToken?.attributes.decimals ?? 6,
      coingeckoCoinId: baseToken?.attributes.coingecko_coin_id ?? null,
      priceUsd: toNumber(attr.base_token_price_usd),
      fdvUsd: toNullableNumber(attr.fdv_usd),
      marketCapUsd: toNullableNumber(attr.market_cap_usd),
      reserveUsd: toNumber(attr.reserve_in_usd),
      volume24hUsd: toNumber(attr.volume_usd?.h24),
      volume1hUsd: toNumber(attr.volume_usd?.h1),
      priceChange1hPct: toNumber(attr.price_change_percentage?.h1),
      priceChange24hPct: toNumber(attr.price_change_percentage?.h24),
      buys24h: attr.transactions?.h24?.buys ?? 0,
      sells24h: attr.transactions?.h24?.sells ?? 0,
      buys1h: attr.transactions?.h1?.buys ?? 0,
      sells1h: attr.transactions?.h1?.sells ?? 0,
      poolCreatedAt: attr.pool_created_at,
      ageHours,
    };
  });
}
