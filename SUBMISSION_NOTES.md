# GeckoScout Agent — Hackathon Submission Notes

**Track:** AI Agents — *Long Tail: CoinGecko x Superteam Solana Hackathon*  
**Project:** GeckoScout Agent (`entry-2-geckoscout-agent`)  
**Stack:** Next.js 15.2.4, React 19, TypeScript 5.7, Tailwind CSS 3.4, CoinGecko Analyst + Onchain API, Solana Mainnet JSON-RPC, Jupiter Swap Intents

---

## 1. Superteam Earn Submission Form Answers

### Project Name
`GeckoScout Agent`

### Tagline / One-Line Pitch
A zero-hallucination Solana long-tail research and wallet risk AI agent that grounds every claim in timed CoinGecko Analyst API + Solana Mainnet RPC tool traces and outputs ready-to-execute Jupiter swap intents.

### Track
`AI Agents`

### Problem Statement
Long-tail Solana tokens represent the highest-alpha and highest-risk corner of onchain markets. Traders and portfolio managers face three recurring failures:
1. **LLM Hallucination:** Standard AI assistants fabricate token prices, liquidity figures, and holder stats when asked about freshly launched or niche Solana mints.
2. **Hidden Liquidity Traps:** Wallets accumulate long-tail SPL and Token-2022 positions whose underlying DEX pools drop below $25K liquidity, leaving holders exposed to severe exit slippage.
3. **Fragmented Verification:** Evaluating a single long-tail token requires jumping between DEX pool trackers, CoinGecko GT Trust Scores, Solana RPC holder tables, macro gainers/news feeds, and Jupiter swap UIs.

### Solution & How It Works
**GeckoScout Agent** eliminates hallucination by replacing free-form LLM guesswork with a deterministic, tool-grounded execution engine (`src/lib/agent-engine.ts`):
1. **Mission Routing (`classifyAgentMission`)**: Parses natural-language prompts, pasted Solana base58 addresses, or a connected Phantom/Solflare wallet into 5 specialized missions: `DISCOVER_SAFE_POOLS`, `NEW_LAUNCH_RADAR`, `WALLET_AUDIT`, `TOKEN_DEEP_DIVE`, and `MARKET_CATALYSTS`.
2. **Live Grounded Tool Calls**: Executes real, timed calls to **CoinGecko Analyst & Onchain APIs** (`/onchain/networks/solana/trending_pools`, `/new_pools`, `/tokens/multi/{addresses}`, `/tokens/{address}/info`, `/coins/top_gainers_losers`, `/news`) and **Solana Mainnet RPC** (`getBalance`, `getParsedTokenAccountsByOwner` for SPL + Token-2022, `getTokenSupply`, `getTokenLargestAccounts`).
3. **Transparent Tool Trace + Deterministic Scoring**: Every response displays a **Live Tool Execution Trace** (`tool`, `source`, `summary`, `durationMs`) alongside a transparent `0–100` **Pulse Score** (`computePoolSignal()` weighing liquidity depth, Liq/FDV, 24h orderflow, 1h buy pressure, Vol/Liq churn, pool maturity, and CoinGecko catalog graduation).
4. **Actionable Jupiter Intents**: Converts risk findings into pre-filled `jup.ag/swap/{inputMint}-{outputMint}` intents—flagging thin holdings (`<$25K` pool reserve) with `EXIT_ILLIQUID` routes back to SOL and qualifying pools with `SWAP_IN` or `INSPECT` intents.

### CoinGecko API Integration Details
- **Authentication & Security:** Server-side only (`src/lib/coingecko-analyst.ts`) using `x-cg-pro-api-key` (`COINGECKO_API_TIER=pro`) and live credit telemetry via `GET /key` (`/api/health`).
- **Onchain Endpoints:** `/onchain/networks/solana/trending_pools`, `/onchain/networks/solana/new_pools`, `/onchain/networks/solana/tokens/multi/{addresses}`, `/onchain/networks/solana/tokens/{address}/info`.
- **Analyst+ Endpoints:** `/coins/top_gainers_losers` (`top_coins=all`, `duration=24h`) and `/news`.

### Solana Ecosystem Integration Details
- **Solana Mainnet RPC:** Direct JSON-RPC 2.0 queries for SOL balance, SPL Token & Token-2022 holdings, total token supply, and Top 1 / Top 5 / Top 10 holder concentration.
- **Wallet Support:** Browser connection for Phantom, Solflare, and injected `window.solana` providers, plus zero-friction paste-any-address auditing.
- **Jupiter & Solscan:** Direct deep-linked Jupiter swap intents (`https://jup.ag/swap/...`) and Solscan verification links (`https://solscan.io/token/...`).

### Setup & Verification Instructions for Judges
1. Copy `.env.example` to `.env.local` and set `COINGECKO_API_KEY` (`COINGECKO_API_TIER=pro`).
2. Run `npm install && npm run dev` (starts on `http://localhost:3002`).
3. Click any Quick Mission chip or connect a Solana wallet to inspect live tool traces, pool scores, wallet risk classifications, and Jupiter intents.
4. Run `npm test` (`node --experimental-strip-types --test tests/*.test.ts`) for unit tests.

---

## 2. Timed 2m45s Demo Video Script

**Target Duration:** `2:45` (165 seconds)  
**Resolution / Setup:** Browser open to `http://localhost:3002` with `.env.local` configured with a live CoinGecko Analyst API key; terminal pane ready in background for `npm test` if desired.

| Timestamp | Visual / Screen Action | Voiceover Script |
| :--- | :--- | :--- |
| **0:00 – 0:20** | Show the **GeckoScout Agent** console (`localhost:3002`). Zoom briefly on the top-right live credit pill (`CoinGecko Pro · ... credits`) and the empty-state banner. | *"Long-tail Solana trading has a trust problem: generic AI agents hallucinate prices and liquidity, while real due diligence takes five different tabs. Meet **GeckoScout Agent** — a zero-hallucination research and wallet risk agent grounded 100% in live CoinGecko Analyst APIs and Solana Mainnet RPC."* |
| **0:20 – 0:50** | Click **`Safest Trending Solana Pools`**. Wait ~1s for `/api/agent` to resolve. Highlight the **Live Tool Execution Trace** (`scan_solana_trending_pools` + `compute_pulse_risk_scores` with ms timings) and the 8 scored pool cards. | *"Let's start by discovering the safest trending Solana pools. Notice the Live Tool Execution Trace right under the brief: GeckoScout called CoinGecko Onchain's trending pools endpoint and ran our deterministic LongTail Risk Engine in milliseconds. Each card shows a transparent 0-to-100 Pulse Score based on reserve depth, Liquidity-to-FDV, orderflow balance, and pool age—zero mocked data."* |
| **0:50 – 1:20** | Click one of the returned pool cards (or click **`Deep-Dive JUP Mint`**). Show the 3 parallel tool traces (`get_token_gt_score`, `get_token_market_depth`, `get_holder_concentration`), the 4-card metrics (Price, Pool Liquidity, GT Trust Score, Top 10 Holders %), and the prepared Jupiter intent. | *"Clicking any pool—or running a deep dive on a mint like JUP—triggers three parallel live tools: CoinGecko's GT Trust Score, Onchain market depth, and direct Solana Mainnet RPC calls to `getTokenSupply` and `getTokenLargestAccounts`. Right here we see live pool liquidity, GT Score, and exact Top-10 holder concentration, paired with a ready-to-open Jupiter swap intent."* |
| **1:20 – 2:00** | Click **`Audit Sample Whale Wallet`** (or click **`Connect Wallet`** + **`Audit My Connected Wallet`**). Show `fetch_solana_wallet_holdings` (Solana RPC) and `batch_price_solana_mints` (`/tokens/multi/{addresses}`). Scroll the holdings table showing `LIQUID`, `MID_TAIL`, and `LONG_TAIL_THIN` labels, plus `EXIT_ILLIQUID` Jupiter cards. | *"Next, portfolio defense. When auditing a Solana wallet, GeckoScout queries `getBalance` and `getParsedTokenAccountsByOwner` across both SPL Token and Token-2022 programs on Mainnet, then batch-prices up to 30 mints via CoinGecko's multi-token endpoint. Any position sitting in a pool under \$25K liquidity is flagged `LONG_TAIL_THIN`, and GeckoScout automatically prepares non-custodial Jupiter exit intents back to SOL."* |
| **2:00 – 2:25** | Click **`Fresh New Launches Radar`**, then click **`Analyst+ Movers & News`**. Show `/onchain/networks/solana/new_pools`, `/coins/top_gainers_losers`, and `/news` in the tool traces and bullets. | *"GeckoScout also monitors fresh Solana launches via `/new_pools` to catch thin-liquidity traps early, and taps CoinGecko Analyst-exclusive `/coins/top_gainers_losers` and `/news` endpoints so traders never miss a macro or long-tail catalyst."* |
| **2:25 – 2:45** | Briefly show `src/lib/agent-engine.ts` or `/api/health` + `README.md` / `npm test` command, then return to the live console. | *"Every number in GeckoScout is backed by a verifiable tool trace, every key stays safely server-side, and setup takes 60 seconds on port 3002. Built for the Long Tail: CoinGecko x Superteam Solana Hackathon — thanks for watching!"* |
