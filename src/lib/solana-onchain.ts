/**
 * Shared Solana Mainnet RPC Helpers (zero external SDK bloat for server routes).
 * Queries SPL wallet balances, SOL balance, and top holder concentration live
 * from Solana RPC so every entry has authentic onchain Solana verification.
 */

export const DEFAULT_SOLANA_RPC = 'https://api.mainnet-beta.solana.com';
export const TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
export const WRAPPED_SOL_MINT = 'So11111111111111111111111111111111111111112';

export interface WalletTokenHolding {
  mint: string;
  amountUi: number;
  decimals: number;
  program: 'spl-token' | 'token-2022';
}

export interface WalletSnapshot {
  address: string;
  solBalance: number;
  holdings: WalletTokenHolding[];
  fetchedAt: string;
}

export interface TokenConcentration {
  mint: string;
  totalSupplyUi: number;
  top1HolderPct: number;
  top5HoldersPct: number;
  top10HoldersPct: number;
  largestAccounts: Array<{
    address: string;
    uiAmount: number;
    pctOfSupply: number;
  }>;
}

const BASE58_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isValidSolanaAddress(address: string): boolean {
  return BASE58_REGEX.test(address.trim());
}

function getRpcUrl(override?: string): string {
  return (override ?? process.env.SOLANA_RPC_URL ?? DEFAULT_SOLANA_RPC).trim();
}

async function solanaRpcCall<T>(
  method: string,
  params: unknown[],
  rpcUrl?: string
): Promise<T> {
  const response = await fetch(getRpcUrl(rpcUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method,
      params,
    }),
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Solana RPC HTTP ${response.status}`);
  }

  const payload = (await response.json()) as {
    result?: T;
    error?: { code: number; message: string };
  };

  if (payload.error) {
    throw new Error(`Solana RPC error: ${payload.error.message}`);
  }

  return payload.result as T;
}

export async function getSolanaWalletSnapshot(
  walletAddress: string,
  rpcUrl?: string
): Promise<WalletSnapshot> {
  const cleanAddress = walletAddress.trim();
  if (!isValidSolanaAddress(cleanAddress)) {
    throw new Error('Invalid Solana wallet address (expected base58 public key).');
  }

  const [balanceRes, splRes, token2022Res] = await Promise.all([
    solanaRpcCall<{ value: number }>('getBalance', [cleanAddress], rpcUrl),
    solanaRpcCall<{
      value: Array<{
        account: {
          data: {
            parsed: {
              info: {
                mint: string;
                tokenAmount: { uiAmount: number | null; decimals: number };
              };
            };
          };
        };
      }>;
    }>(
      'getParsedTokenAccountsByOwner',
      [cleanAddress, { programId: TOKEN_PROGRAM_ID }, { encoding: 'jsonParsed' }],
      rpcUrl
    ),
    solanaRpcCall<{
      value: Array<{
        account: {
          data: {
            parsed: {
              info: {
                mint: string;
                tokenAmount: { uiAmount: number | null; decimals: number };
              };
            };
          };
        };
      }>;
    }>(
      'getParsedTokenAccountsByOwner',
      [cleanAddress, { programId: TOKEN_2022_PROGRAM_ID }, { encoding: 'jsonParsed' }],
      rpcUrl
    ).catch(() => ({ value: [] })),
  ]);

  const byMint = new Map<string, WalletTokenHolding>();

  const collect = (
    items: typeof splRes.value,
    program: 'spl-token' | 'token-2022'
  ) => {
    for (const item of items ?? []) {
      const info = item.account?.data?.parsed?.info;
      const uiAmount = info?.tokenAmount?.uiAmount ?? 0;
      if (!info?.mint || uiAmount <= 0) continue;
      const existing = byMint.get(info.mint);
      if (existing) {
        existing.amountUi += uiAmount;
      } else {
        byMint.set(info.mint, {
          mint: info.mint,
          amountUi: uiAmount,
          decimals: info.tokenAmount.decimals,
          program,
        });
      }
    }
  };

  collect(splRes.value, 'spl-token');
  collect(token2022Res.value, 'token-2022');

  const holdings = Array.from(byMint.values()).sort(
    (a, b) => b.amountUi - a.amountUi
  );

  return {
    address: cleanAddress,
    solBalance: (balanceRes?.value ?? 0) / 1e9,
    holdings,
    fetchedAt: new Date().toISOString(),
  };
}

export async function getSolanaTokenConcentration(
  mintAddress: string,
  rpcUrl?: string
): Promise<TokenConcentration> {
  const cleanMint = mintAddress.trim();
  if (!isValidSolanaAddress(cleanMint)) {
    throw new Error('Invalid Solana token mint address.');
  }

  const [supplyRes, largestRes] = await Promise.all([
    solanaRpcCall<{ value: { uiAmount: number | null; uiAmountString?: string } }>(
      'getTokenSupply',
      [cleanMint],
      rpcUrl
    ),
    solanaRpcCall<{
      value: Array<{
        address: string;
        uiAmount: number | null;
        uiAmountString?: string;
      }>;
    }>('getTokenLargestAccounts', [cleanMint], rpcUrl),
  ]);

  const totalSupplyUi =
    supplyRes?.value?.uiAmount ??
    Number(supplyRes?.value?.uiAmountString ?? 0);

  const accounts = (largestRes?.value ?? []).slice(0, 10).map((acc) => {
    const uiAmount = acc.uiAmount ?? Number(acc.uiAmountString ?? 0);
    const pctOfSupply =
      totalSupplyUi > 0 ? Math.min(100, (uiAmount / totalSupplyUi) * 100) : 0;
    return {
      address: acc.address,
      uiAmount,
      pctOfSupply: Number(pctOfSupply.toFixed(2)),
    };
  });

  const sumPct = (count: number) =>
    Number(
      accounts
        .slice(0, count)
        .reduce((acc, item) => acc + item.pctOfSupply, 0)
        .toFixed(2)
    );

  return {
    mint: cleanMint,
    totalSupplyUi,
    top1HolderPct: sumPct(1),
    top5HoldersPct: sumPct(5),
    top10HoldersPct: sumPct(10),
    largestAccounts: accounts,
  };
}
