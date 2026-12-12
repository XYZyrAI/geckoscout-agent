# GeckoScout Agent

**Live Demo:** [https://geckoscout-agent.vercel.app](https://geckoscout-agent.vercel.app)  
**Live MCP Server:** [https://geckoscout-agent.vercel.app/api/mcp](https://geckoscout-agent.vercel.app/api/mcp)  
**GitHub Repository:** [https://github.com/XYZyrAI/geckoscout-agent](https://github.com/XYZyrAI/geckoscout-agent)

> **A zero-hallucination Solana long-tail research agent, head-to-head token comparator, and live Model Context Protocol (MCP) server that grounds every claim in timed CoinGecko Analyst API + Solana Mainnet RPC + Jupiter Swap V1 tool traces and outputs ready-to-execute Jupiter swap intents.**

Built for the **AI Agents** track of the **Long Tail: CoinGecko x Superteam Solana Hackathon**.

---

## Why GeckoScout Agent?

Long-tail Solana tokens move fast, trade in thin pools, and frequently suffer from skewed holder concentration or misleading FDV/liquidity ratios. Generic LLM wrappers hallucinate prices, fabricate liquidity numbers, or offer ungrounded trade advice.

**GeckoScout Agent** takes a **strictly grounded tool-trace architecture**:
- **Zero hallucination, zero mocked data**: No synthetic fallback prices, no fabricated pool metrics, and no unverified narrative claims. Every headline, bullet, risk score, comparison verdict, and action intent is deterministically synthesized from live server-side API, RPC, and Jupiter quote responses.
- **Natural-Language Ticker & Comparison Parsing**: Resolves cashtags and natural queries (`Analyze $BONK`, `Is PENGU safe to buy?`, `Compare JUP vs BONK`) directly into CoinGecko Onchain searches—no raw base58 mint required.
- **Verifiable Live Tool Execution Trace**: Every agent run emits a step-by-step `toolTrace` showing the exact tool name, data source (`CoinGecko Analyst API`, `Solana Mainnet RPC`, `Jupiter Swap V1`, or `LongTail Risk Engine`), endpoint/method called, latency in milliseconds (`durationMs`), status, and output summary.
- **Live JSON-RPC 2.0 MCP Server (`/api/mcp`)**: Exposes GeckoScout's 4 grounded Solana + CoinGecko tools to external AI agents (Claude, Cursor, Antigravity) over HTTP JSON-RPC 2.0 (`initialize`, `tools/list`, `tools/call`), plus an in-console MCP inspector.
- **Markdown Research Memo Export**: One-click `Copy Markdown` export on every run outputs a structured Markdown brief with headline, findings, and the full timed tool trace.
- **Read-only by default, non-custodial by design**: Audits wallets via public Solana Mainnet RPC or optional Phantom/Solflare connection and prepares `jup.ag` swap intents without ever requesting private keys or auto-signing transactions.

---

## Grounded Tool-Trace Architecture

```text
User Prompt / Quick Mission / Connected Wallet / External MCP Client
        │
        ├──► POST /api/mcp    (JSON-RPC 2.0: initialize, tools/list, tools/call)
        ▼
POST /api/agent  (src/app/api/agent/route.ts)
        │
        ▼
classifyAgentMission()  (src/lib/agent-engine.ts)
  ├── WALLET_AUDIT       ──► Solana RPC (getBalance + getTokenAccountsByOwner [SPL + Token-2022])
  │                      ──► CoinGecko (/onchain/networks/solana/tokens/multi/{addresses})
  │                      ──► Risk classification + Jupiter EXIT_ILLIQUID intents (<$25K pools)
  │
  ├── TOKEN_DEEP_DIVE    ──► 5-Tool Autonomous Audit Chain (ticker, name, or base58 mint):
  │   ("Analyze $BONK")  ├── 1. search_solana_pools (/onchain/search/pools) -> resolve mint & top pool
  │                      ├── 2. get_token_gt_score (/onchain/networks/solana/tokens/{mint}/info)
  │                      ├── 3. get_token_market_depth (/onchain/networks/solana/tokens/multi/{mint})
  │                      ├── 4. get_top_holders (/top_holders w/ Solana RPC concentration fallback)
  │                      └── 5. quote_1sol_slippage (Jupiter Swap V1 /swap/v1/quote for 1 SOL)
  │                      ──► Jupiter SWAP_IN (>= $25K liq) or INSPECT (< $25K liq) intent
  │
  ├── COMPARE_TOKENS     ──► Parallel 5-Tool Audit Chain for Token A & Token B (10 traced calls)
  │   ("Compare JUP vs BONK") ──► Composite risk-adjusted scoring -> SAFER PICK matrix & verdict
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
AgentResponsePayload { headline, bullets, toolTrace[], pools | walletSummary | tokenDeepDive | comparison | movers, actionIntents[] }
        │
        ▼
AgentConsole UI  (src/components/AgentConsole.tsx) + Copy Markdown Memo + MCP Inspector
```

### Key Architectural Files
- [`src/lib/agent-engine.ts`](src/lib/agent-engine.ts) — Natural-language mission router (`classifyAgentMission`, `extractTokenQueryCandidate`, `extractComparisonPair`), `timedStep` trace recorder, 6 agent mission pipelines (`WALLET_AUDIT`, `TOKEN_DEEP_DIVE`, `COMPARE_TOKENS`, `DISCOVER_SAFE_POOLS`, `NEW_LAUNCH_RADAR`, `MARKET_CATALYSTS`), 5-tool autonomous token audit (`auditSingleToken`), Jupiter Swap V1 1-SOL quote check (`fetchJupiter1SolImpactPct`), and Jupiter intent builder (`buildJupiterIntent`).
- [`src/app/api/mcp/route.ts`](src/app/api/mcp/route.ts) — Live Model Context Protocol (MCP) server (`geckoscout-solana-mcp` v`1.1.0`, protocol `2024-11-05`) supporting `GET /api/mcp` discovery and `POST /api/mcp` JSON-RPC 2.0 (`initialize`, `tools/list`, `tools/call`) with 4 tools: `scan_solana_pools`, `audit_solana_token`, `compare_solana_tokens`, and `audit_solana_wallet`.
- [`src/lib/coingecko-analyst.ts`](src/lib/coingecko-analyst.ts) — Server-side-only CoinGecko Analyst (Pro) & Onchain API client (`CoinGeckoAnalystClient`) with in-memory TTL caching, 429 retry handling, normalized pool/news parsing, `/onchain/search/pools`, and `/top_holders`.
- [`src/lib/solana-onchain.ts`](src/lib/solana-onchain.ts) — Lightweight JSON-RPC 2.0 client for Solana Mainnet (`getSolanaWalletSnapshot`, `getSolanaTokenConcentration`, `simulateBase64Transaction`) with sequential paced calls and TTL caching covering both `TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA` (SPL Token) and `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb` (Token-2022).
- [`src/lib/risk-scoring.ts`](src/lib/risk-scoring.ts) — Deterministic `computePoolSignal()` engine producing a `0–100` Pulse Score and risk tier (`LOW`, `MODERATE`, `ELEVATED`, `EXTREME`) from pool reserve depth, Liq/FDV ratio, 24h orderflow & 1h buy pressure, Vol/Liq turnover, pool age, and CoinGecko catalog graduation.
- [`src/app/api/agent/route.ts`](src/app/api/agent/route.ts) & [`src/app/api/health/route.ts`](src/app/api/health/route.ts) — Next.js App Router API endpoints for mission execution and live CoinGecko plan/credit health telemetry.
- [`src/components/AgentConsole.tsx`](src/components/AgentConsole.tsx) — Interactive research console with live API credit status, Phantom/Solflare wallet connect, 5 quick-launch mission chips, MCP Server Inspector panel (`Test Live MCP tools/call (JUP)`), live tool execution trace panel, side-by-side Head-to-Head Comparison matrix, clickable pool cards, wallet risk table, 5-card token deep-dive grid, Markdown Research Memo export (`Copy Markdown`), and Jupiter/Solscan action intent cards.

---

## Exact CoinGecko Analyst & Onchain Endpoints

All CoinGecko calls execute **server-side only** via `https://pro-api.coingecko.com/api/v3` (`x-cg-pro-api-key`) when `COINGECKO_API_TIER=pro` (or `https://api.coingecko.com/api/v3` with `x-cg-demo-api-key` when `COINGECKO_API_TIER=demo`).

| Mission / Route | Endpoint | Purpose |
| :--- | :--- | :--- |
| Health Check (`GET /api/health`) | `GET /key` | Verifies API key validity, active plan, rate limit, and remaining monthly call credits |
| `DISCOVER_SAFE_POOLS` | `GET /onchain/networks/solana/trending_pools?include=base_token,quote_token,dex&duration=1h&page=1` | Scans live trending Solana DEX pools with reserve, volume, FDV, and buy/sell tx counts |
| `NEW_LAUNCH_RADAR` | `GET /onchain/networks/solana/new_pools?include=base_token,quote_token,dex&page=1` | Detects newly created Solana liquidity pools to score early launches and flag thin liquidity |
| `TOKEN_DEEP_DIVE` & `COMPARE_TOKENS` | `GET /onchain/search/pools?query={q}&network=solana&include=base_token,quote_token,dex&page=1` | Resolves natural-language tickers/names (e.g., `$BONK`, `JUP`) to the deepest Solana DEX pool & mint |
| `WALLET_AUDIT`, `TOKEN_DEEP_DIVE`, `COMPARE_TOKENS` | `GET /onchain/networks/solana/tokens/multi/{addresses}` | Batch-prices up to 30 Solana mints (including `So11111111111111111111111111111111111111112`) with live USD price, FDV, and total pool reserve |
| `TOKEN_DEEP_DIVE` & `COMPARE_TOKENS` | `GET /onchain/networks/solana/tokens/{address}/info` | Fetches GeckoTerminal Trust Score (`gt_score`), verification status (`gt_verified`), and token metadata |
| `TOKEN_DEEP_DIVE` & `COMPARE_TOKENS` | `GET /onchain/networks/solana/tokens/{address}/top_holders?holders=15` | Fetches CoinGecko Analyst top-holder concentration (labels, supply %, USD values), with Solana RPC fallback |
| `MARKET_CATALYSTS` | `GET /coins/top_gainers_losers?vs_currency=usd&duration=24h&top_coins=all` | Analyst+ endpoint returning top 24h long-tail gainers and losers across all CoinGecko coins |
| `MARKET_CATALYSTS` | `GET /news?page=1` | Analyst+ endpoint streaming latest crypto news catalysts |

*(The shared client in `src/lib/coingecko-analyst.ts` also exposes `GET /coins/list/new` and `GET /onchain/networks/solana/pools/{poolAddress}/ohlcv/{timeframe}`.)*

---

## Live Model Context Protocol (MCP) Server

GeckoScout exposes a production **JSON-RPC 2.0 MCP Server** at `POST /api/mcp` (`https://geckoscout-agent.vercel.app/api/mcp`) and a manifest at `GET /api/mcp`:

- **Protocol:** `2024-11-05` (`geckoscout-solana-mcp` v`1.1.0`)
- **Supported JSON-RPC Methods:** `initialize`, `tools/list`, `tools/call`
- **Exposed Tools:**
  1. `scan_solana_pools` (`{ feed: "trending" | "new" }`)
  2. `audit_solana_token` (`{ token: "<symbol | name | base58 mint>" }`)
  3. `compare_solana_tokens` (`{ tokenA: "<token>", tokenB: "<token>" }`)
  4. `audit_solana_wallet` (`{ address: "<base58 pubkey>" }`)

```json
{
  "mcpServers": {
    "geckoscout-solana": {
      "url": "https://geckoscout-agent.vercel.app/api/mcp"
    }
  }
}
```

---

## Solana Mainnet RPC & Jupiter Swap V1 Integrations

### Solana Mainnet RPC (`src/lib/solana-onchain.ts`)
Uses direct JSON-RPC 2.0 `POST` requests to `SOLANA_RPC_URL` (defaults to `https://api.mainnet-beta.solana.com`):
- **Wallet Audit (`getSolanaWalletSnapshot`)**: Calls `getBalance` and `getTokenAccountsByOwner` sequentially with micro-pacing (`90ms`) and 45s TTL caching for both legacy SPL Token and Token-2022 programs, merges balances by mint, and joins them with CoinGecko Onchain reserve data to label each position:
  - `LIQUID`: pool reserve ≥ `$250,000`
  - `MID_TAIL`: `$25,000` ≤ pool reserve < `$250,000`
  - `LONG_TAIL_THIN`: priced token with pool reserve < `$25,000`
  - `UNPRICED`: no active CoinGecko Onchain USD price
- **Token Deep Dive & Compare (`get_top_holders`)**: Queries CoinGecko Onchain `/top_holders` first and automatically falls back to `getSolanaTokenConcentration` (`getTokenSupply` + `getTokenLargestAccounts`) on Solana Mainnet RPC to calculate exact `top1HolderPct`, `top5HoldersPct`, and `top10HoldersPct` supply concentration.

### Jupiter Swap V1 Live Slippage Quote & Action Intents
- **Live 1-SOL Execution Slippage Check (`fetchJupiter1SolImpactPct`)**: Every `TOKEN_DEEP_DIVE` and `COMPARE_TOKENS` run queries `https://lite-api.jup.ag/swap/v1/quote` (`1000000000` lamports = 1 SOL, `slippageBps=300`) to measure live executable `priceImpactPct` (`jupiter1SolImpactPct`).
- **Non-Custodial Action Intents (`buildJupiterIntent`)**: Every actionable mission generates `AgentSwapIntent` cards containing:
  - Pre-populated **Jupiter Swap URL**: `https://jup.ag/swap/{inputMint}-{outputMint}`
  - **Solscan Token Explorer URL**: `https://solscan.io/token/{mint}`
  - **Action classification & rationale**:
    - `EXIT_ILLIQUID` (`<TOKEN> → SOL`): Prepared for up to 3 `LONG_TAIL_THIN` wallet holdings (<$25K liquidity) so users can review and exit before slippage widens.
    - `SWAP_IN` (`SOL → <TOKEN>`): Prepared when pool liquidity ≥ `$25,000` (in Token Deep Dive / Compare) or `pulseScore >= 60` (in Pool Discovery).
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
Executes `node --experimental-strip-types --test tests/*.test.ts` (`tests/agent.test.ts`), covering Solana base58 mint extraction (`extractSolanaAddresses`), natural-language ticker and comparison parsing (`extractTokenQueryCandidate`, `extractComparisonPair`), mission classification (`classifyAgentMission`), and Jupiter swap URL generation (`buildJupiterIntent`).
