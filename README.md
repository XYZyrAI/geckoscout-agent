# GeckoScout Agent

> **A zero-hallucination Solana long-tail research and wallet risk AI agent that grounds every claim in timed CoinGecko Analyst API + Solana Mainnet RPC tool traces and outputs ready-to-execute Jupiter swap intents.**

Built for the **AI Agents** track of the **Long Tail: CoinGecko x Superteam Solana Hackathon**.

---

## Why GeckoScout Agent?

Long-tail Solana tokens move fast, trade in thin pools, and frequently suffer from skewed holder concentration or misleading FDV/liquidity ratios. Generic LLM wrappers hallucinate prices, fabricate liquidity numbers, or offer ungrounded trade advice.

**GeckoScout Agent** takes a **strictly grounded tool-trace architecture**:
- **Zero hallucination, zero mocked data**: No synthetic fallback prices, no fabricated pool metrics, and no unverified narrative claims. Every headline, bullet, risk score, and action intent is deterministically synthesized from live server-side API and RPC responses.
- **Verifiable Live Tool Execution Trace**: Every agent run emits a step-by-step `toolTrace` showing the exact tool name, data source (`CoinGecko Analyst API`, `Solana Mainnet RPC`, or `LongTail Risk Engine`), endpoint/method called, latency in milliseconds (`durationMs`), status, and output summary.
- **Read-only by default, non-custodial by design**: Audits wallets via public Solana Mainnet RPC or optional Phantom/Solflare connection and prepares `jup.ag` swap intents without ever requesting private keys or auto-signing transactions.

---

## Grounded Tool-Trace Architecture

```text
User Prompt / Quick Mission / Connected Wallet
        │
        ▼
POST /api/agent  (src/app/api/agent/route.ts)
        │
        ▼
classifyAgentMission()  (src/lib/agent-engine.ts)
  ├── WALLET_AUDIT       ──► Solana RPC (getBalance + getParsedTokenAccountsByOwner [SPL + Token-2022])
  │                      ──► CoinGecko (/onchain/networks/solana/tokens/multi/{addresses})
  │                      ──► Risk classification + Jupiter EXIT_ILLIQUID intents (<$25K pools)
  │
  ├── TOKEN_DEEP_DIVE    ──► [Parallel]
  │                      ├── CoinGecko (/onchain/networks/solana/tokens/{address}/info) -> GT Score
  │                      ├── CoinGecko (/onchain/networks/solana/tokens/multi/{address}) -> Price/Liq/FDV
  │                      └── Solana RPC (getTokenSupply + getTokenLargestAccounts) -> Top 1/5/10%
  │                      ──► Jupiter SWAP_IN (>= $25K liq) or INSPECT (< $25K liq) intent
  │
  ├── DISCOVER_SAFE_POOLS ─► CoinGecko (/onchain/networks/solana/trending_pools)
  │                      ──► LongTail Risk Engine: computePoolSignal() (0–100 Pulse Score)
  │
  ├── NEW_LAUNCH_RADAR   ──► CoinGecko (/onchain/networks/solana/new_pools)
  │                      ──► LongTail Risk Engine: computePoolSignal() (0–100 Pulse Score)
  │
  └── MARKET_CATALYSTS   ──► [Parallel]
                         ├── CoinGecko Analyst+ (/coins/top_gainers_losers)
                         └── CoinGecko Analyst+ (/news)
        │
        ▼
AgentResponsePayload { headline, bullets, toolTrace[], pools | walletSummary | tokenDeepDive | movers, actionIntents[] }
        │
        ▼
AgentConsole UI  (src/components/AgentConsole.tsx)
```

### Key Architectural Files
- [`src/lib/agent-engine.ts`](src/lib/agent-engine.ts) — Deterministic mission router (`classifyAgentMission`), `timedStep` trace recorder, 5 agent mission pipelines (`runGeckoScoutAgent`), and Jupiter intent builder (`buildJupiterIntent`).
- [`src/lib/coingecko-analyst.ts`](src/lib/coingecko-analyst.ts) — Server-side-only CoinGecko Analyst (Pro) & Onchain API client (`CoinGeckoAnalystClient`) with in-memory TTL caching, 429 retry handling, and normalized pool parsing.
- [`src/lib/solana-onchain.ts`](src/lib/solana-onchain.ts) — Lightweight JSON-RPC 2.0 client for Solana Mainnet (`getSolanaWalletSnapshot`, `getSolanaTokenConcentration`) covering both `TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA` (SPL Token) and `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb` (Token-2022).
- [`src/lib/risk-scoring.ts`](src/lib/risk-scoring.ts) — Deterministic `computePoolSignal()` engine producing a `0–100` Pulse Score and risk tier (`LOW`, `MODERATE`, `ELEVATED`, `EXTREME`) from pool reserve depth, Liq/FDV ratio, 24h orderflow & 1h buy pressure, Vol/Liq turnover, pool age, and CoinGecko catalog graduation.
- [`src/app/api/agent/route.ts`](src/app/api/agent/route.ts) & [`src/app/api/health/route.ts`](src/app/api/health/route.ts) — Next.js App Router API endpoints for mission execution and live CoinGecko plan/credit health telemetry.
- [`src/components/AgentConsole.tsx`](src/components/AgentConsole.tsx) — Interactive research console with live API credit status, Phantom/Solflare wallet connect, 5 quick-launch mission chips, live tool execution trace panel, clickable pool cards (drill down into any mint), wallet risk table, token deep-dive grid, and Jupiter/Solscan action intent cards.

---

## Exact CoinGecko Analyst & Onchain Endpoints

All CoinGecko calls execute **server-side only** via `https://pro-api.coingecko.com/api/v3` (`x-cg-pro-api-key`) when `COINGECKO_API_TIER=pro` (or `https://api.coingecko.com/api/v3` with `x-cg-demo-api-key` when `COINGECKO_API_TIER=demo`).

| Mission / Route | Endpoint | Purpose |
| :--- | :--- | :--- |
| Health Check (`GET /api/health`) | `GET /key` | Verifies API key validity, active plan, rate limit, and remaining monthly call credits |
| `DISCOVER_SAFE_POOLS` | `GET /onchain/networks/solana/trending_pools?include=base_token,quote_token,dex&duration=1h&page=1` | Scans live trending Solana DEX pools with reserve, volume, FDV, and buy/sell tx counts |
| `NEW_LAUNCH_RADAR` | `GET /onchain/networks/solana/new_pools?include=base_token,quote_token,dex&page=1` | Detects newly created Solana liquidity pools to score early launches and flag thin liquidity |
| `WALLET_AUDIT` & `TOKEN_DEEP_DIVE` | `GET /onchain/networks/solana/tokens/multi/{addresses}` | Batch-prices up to 30 Solana mints (including `So11111111111111111111111111111111111111112`) with live USD price, FDV, and total pool reserve |
| `TOKEN_DEEP_DIVE` | `GET /onchain/networks/solana/tokens/{address}/info` | Fetches GeckoTerminal Trust Score (`gt_score`), verification status (`gt_verified`), and token metadata |
| `MARKET_CATALYSTS` | `GET /coins/top_gainers_losers?vs_currency=usd&duration=24h&top_coins=all` | Analyst+ endpoint returning top 24h long-tail gainers and losers across all CoinGecko coins |
| `MARKET_CATALYSTS` | `GET /news?page=1` | Analyst+ endpoint streaming latest crypto news catalysts |

*(The shared client in `src/lib/coingecko-analyst.ts` also exposes `GET /coins/list/new` and `GET /onchain/networks/solana/pools/{poolAddress}/ohlcv/{timeframe}`.)*

---

## Solana Mainnet RPC & Jupiter Intent Integrations

### Solana Mainnet RPC (`src/lib/solana-onchain.ts`)
Uses direct JSON-RPC 2.0 `POST` requests to `SOLANA_RPC_URL` (defaults to `https://api.mainnet-beta.solana.com`):
- **Wallet Audit (`getSolanaWalletSnapshot`)**: Calls `getBalance` and `getParsedTokenAccountsByOwner` for both legacy SPL Token and Token-2022 programs, merges balances by mint, and joins them with CoinGecko Onchain reserve data to label each position:
  - `LIQUID`: pool reserve ≥ `$250,000`
  - `MID_TAIL`: `$25,000` ≤ pool reserve < `$250,000`
  - `LONG_TAIL_THIN`: priced token with pool reserve < `$25,000`
  - `UNPRICED`: no active CoinGecko Onchain USD price
- **Token Deep Dive (`getSolanaTokenConcentration`)**: Calls `getTokenSupply` and `getTokenLargestAccounts` in parallel with CoinGecko endpoints to calculate exact `top1HolderPct`, `top5HoldersPct`, and `top10HoldersPct` supply concentration.

### Jupiter Swap & Solscan Intents (`buildJupiterIntent`)
Every actionable mission generates non-custodial `AgentSwapIntent` cards containing:
- Pre-populated **Jupiter Swap URL**: `https://jup.ag/swap/{inputMint}-{outputMint}`
- **Solscan Token Explorer URL**: `https://solscan.io/token/{mint}`
- **Action classification & rationale**:
  - `EXIT_ILLIQUID` (`<TOKEN> → SOL`): Prepared for up to 3 `LONG_TAIL_THIN` wallet holdings (<$25K liquidity) so users can review and exit before slippage widens.
  - `SWAP_IN` (`SOL → <TOKEN>`): Prepared when pool liquidity ≥ `$25,000` (in Token Deep Dive) or `pulseScore >= 60` (in Pool Discovery).
  - `INSPECT` (`SOL → <TOKEN>`): Prepared with a caution rationale when liquidity is thin or Pulse Score is below `60`.

---

## 60-Second Setup (Port 3002)

### Prerequisites
- **Node.js 22+** (required for native `--experimental-strip-types` test runner and Next.js 15)
- A **CoinGecko Analyst (Pro) API key** (or Demo key with `COINGECKO_API_TIER=demo`)

### 1. Install & Configure
```bash
git clone <repo-url>
cd entry-2-geckoscout-agent
npm install
cp .env.example .env.local
```

Edit `.env.local`:
```env
COINGECKO_API_KEY=CG-YOUR-ANALYST-API-KEY-HERE
COINGECKO_API_TIER=pro
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
```

### 2. Run on Port `3002`
```bash
npm run dev
```
Open **[http://localhost:3002](http://localhost:3002)** in your browser.

For production build & start on port `3002`:
```bash
npm run build
npm run start
```

### 3. Run Unit Tests
```bash
npm test
```
Executes `node --experimental-strip-types --test tests/*.test.ts` (`tests/agent.test.ts`), covering Solana base58 mint extraction (`extractSolanaAddresses`), mission classification (`classifyAgentMission`), and Jupiter swap URL generation (`buildJupiterIntent`).
