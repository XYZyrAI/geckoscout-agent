# GeckoScout Agent — Hackathon Submission Notes

- **Live Demo URL:** [https://geckoscout-agent.vercel.app](https://geckoscout-agent.vercel.app)
- **Live MCP Server URL:** [https://geckoscout-agent.vercel.app/api/mcp](https://geckoscout-agent.vercel.app/api/mcp)
- **GitHub Repository:** [https://github.com/XYZyrAI/geckoscout-agent](https://github.com/XYZyrAI/geckoscout-agent)

**Track:** AI Agents — *Long Tail: CoinGecko x Superteam Solana Hackathon*  
**Project:** GeckoScout Agent (`entry-2-geckoscout-agent`)  
**Stack:** Next.js 15.2.4, React 19, TypeScript 5.7, Tailwind CSS 3.4, CoinGecko Analyst + Onchain API, Solana Mainnet JSON-RPC, Jupiter Swap V1 Quotes & Intents, JSON-RPC 2.0 MCP Server

---

## 1. Superteam Earn Submission Form Answers

### Project Name
`GeckoScout Agent`

### Tagline / One-Line Pitch
A zero-hallucination Solana long-tail research agent, head-to-head token comparator, and live JSON-RPC 2.0 MCP server that grounds every claim in timed CoinGecko Analyst API + Solana Mainnet RPC + Jupiter Swap V1 tool traces and outputs ready-to-execute swap intents and Markdown memos.

### Track
`AI Agents`

### Problem Statement
Long-tail Solana tokens represent the highest-alpha and highest-risk corner of onchain markets. Traders and portfolio managers face three recurring failures:
1. **LLM Hallucination:** Standard AI assistants fabricate token prices, liquidity figures, and holder stats when asked about freshly launched or niche Solana mints.
2. **Hidden Liquidity Traps:** Wallets accumulate long-tail SPL and Token-2022 positions whose underlying DEX pools drop below $25K liquidity, leaving holders exposed to severe exit slippage.
3. **Fragmented Verification:** Evaluating a single long-tail token requires jumping between DEX pool trackers, CoinGecko GT Trust Scores, Solana RPC holder tables, macro gainers/news feeds, and Jupiter swap UIs.

### Solution & How It Works
**GeckoScout Agent** eliminates hallucination by replacing free-form LLM guesswork with a deterministic, tool-grounded execution engine (`src/lib/agent-engine.ts`) and an interoperable MCP server (`src/app/api/mcp/route.ts`):
1. **Natural-Language Mission Routing (`classifyAgentMission`)**: Parses cashtags (`Analyze $BONK`), head-to-head comparisons (`Compare JUP vs BONK`), natural-language prompts (`Is PENGU safe to buy?`), pasted Solana base58 addresses, or a connected Phantom/Solflare wallet into 6 specialized missions: `TOKEN_DEEP_DIVE`, `COMPARE_TOKENS`, `WALLET_AUDIT`, `DISCOVER_SAFE_POOLS`, `NEW_LAUNCH_RADAR`, and `MARKET_CATALYSTS`.
2. **5-Tool Autonomous Audit Chain & Head-to-Head Compare**: Every single-token deep dive (and each side of `COMPARE_TOKENS` in parallel—10 live calls) runs:
   - `search_solana_pools` (`/onchain/search/pools` to resolve ticker/name to the deepest Solana pool & mint),
   - `get_token_gt_score` (`/onchain/networks/solana/tokens/{mint}/info`),
   - `get_token_market_depth` (`/onchain/networks/solana/tokens/multi/{mint}`),
   - `get_top_holders` (`/onchain/networks/solana/tokens/{mint}/top_holders` with Solana RPC `getTokenSupply` + `getTokenLargestAccounts` fallback), and
   - `quote_1sol_slippage` (`Jupiter Swap V1` `https://lite-api.jup.ag/swap/v1/quote` for 1 SOL live executable price impact).
3. **Live JSON-RPC 2.0 MCP Server (`POST /api/mcp`)**: Supports `initialize`, `tools/list`, and `tools/call` (plus `GET /api/mcp` discovery) for 4 tools (`scan_solana_pools`, `audit_solana_token`, `compare_solana_tokens`, `audit_solana_wallet`), testable directly inside the UI's **MCP Server API** inspector.
4. **Transparent Tool Trace + Markdown Research Memo Export**: Every response displays a **Live Tool Execution Trace** (`tool`, `source`, `summary`, `durationMs`), deterministic `0–100` **Pulse Score**, **SAFER PICK** comparison cards, non-custodial `jup.ag` swap intents, and a one-click **Copy Markdown** research memo export.

### CoinGecko API Integration Details
- **Authentication & Security:** Server-side only (`src/lib/coingecko-analyst.ts`) using `x-cg-pro-api-key` (`COINGECKO_API_TIER=pro`) and live credit telemetry via `GET /key` (`/api/health`).
- **Onchain Endpoints:** `/onchain/networks/solana/trending_pools`, `/onchain/networks/solana/new_pools`, `/onchain/search/pools`, `/onchain/networks/solana/tokens/multi/{addresses}`, `/onchain/networks/solana/tokens/{address}/info`, and `/onchain/networks/solana/tokens/{address}/top_holders`.
- **Analyst+ Endpoints:** `/coins/top_gainers_losers` (`top_coins=all`, `duration=24h`) and `/news`.

### Solana Ecosystem & MCP Integration Details
- **Solana Mainnet RPC:** Direct JSON-RPC 2.0 queries (`src/lib/solana-onchain.ts`) for SOL balance, sequential micro-paced SPL Token & Token-2022 holdings (`getTokenAccountsByOwner`), total token supply, and Top 1 / Top 5 / Top 10 holder concentration fallback.
- **Jupiter Swap V1 & Intents:** Live 1-SOL execution slippage quoting via `https://lite-api.jup.ag/swap/v1/quote`, plus deep-linked Jupiter swap intents (`https://jup.ag/swap/...`) and Solscan verification links (`https://solscan.io/token/...`).
- **MCP Interoperability:** Any MCP-compatible agent (Claude, Cursor, Antigravity) can connect directly to `https://geckoscout-agent.vercel.app/api/mcp`.
- **Wallet Support:** Browser connection for Phantom, Solflare, and injected `window.solana` providers, plus zero-friction paste-any-address auditing.

### Setup & Verification Instructions for Judges
1. Copy `.env.example` to `.env.local` and set `COINGECKO_API_KEY` (`COINGECKO_API_TIER=pro`).
2. Run `npm install && npm run dev` (starts on `http://localhost:3002`).
3. Click any Quick Mission chip or connect a Solana wallet to inspect live tool traces, pool scores, wallet risk classifications, and Jupiter intents.
4. Run `npm test` (`node --experimental-strip-types --test tests/*.test.ts`) for unit tests.

---

## 2. Timed 2m45s Demo Video Script

**Target Duration:** `2:45` (165 seconds)  
**Resolution / Setup:** Browser open to `https://geckoscout-agent.vercel.app` (or `http://localhost:3002`) with live CoinGecko Analyst API key; terminal pane ready in background for `npm test` if desired.

| Timestamp | Visual / Screen Action | Voiceover Script |
| :--- | :--- | :--- |
| **0:00 – 0:20** | Show the **GeckoScout Agent** console (`geckoscout-agent.vercel.app`). Zoom briefly on the top-right live credit pill (`CoinGecko Pro · ... credits`) and **MCP Server API** button. | *"Long-tail Solana trading has a trust problem: generic AI agents hallucinate prices and liquidity, while real due diligence takes five different tabs. Meet **GeckoScout Agent** — a zero-hallucination Solana research agent and live MCP server grounded 100% in CoinGecko Analyst APIs, Solana Mainnet RPC, and Jupiter Swap V1."* |
| **0:20 – 0:50** | Click **`Analyze $BONK (5-Tool Chain)`**. Highlight the **Live Tool Execution Trace** (`search_solana_pools`, `get_token_gt_score`, `get_token_market_depth`, `get_top_holders`, `quote_1sol_slippage` with ms timings) and the 5-card metric grid. | *"Ask in plain English—like `Analyze $BONK`—and GeckoScout resolves the ticker on CoinGecko Onchain and executes a 5-tool autonomous audit chain: pool discovery, GT Trust Score, market depth, top-holder concentration, and a live Jupiter Swap V1 quote checking exact 1-SOL execution slippage."* |
| **0:50 – 1:20** | Click **`Compare JUP vs BONK`**. Show the 10-step parallel tool trace and the **SAFER PICK** side-by-side matrix, then click **`Copy Markdown`**. | *"Need to compare two tokens head-to-head? `Compare JUP vs BONK` runs both 5-tool audit chains in parallel, scores them side-by-side on liquidity, GT Score, and Top-10 holder concentration, declares the safer pick, and lets analysts export the whole brief as a Markdown Research Memo in one click."* |
| **1:20 – 1:55** | Click **`Audit Sample Whale Wallet`** (or connect Phantom/Solflare). Show `fetch_solana_wallet_holdings` and `batch_price_solana_mints`, plus `LONG_TAIL_THIN` labels and `EXIT_ILLIQUID` Jupiter cards. | *"For portfolio defense, GeckoScout queries `getBalance` and `getTokenAccountsByOwner` across SPL Token and Token-2022 programs on Solana Mainnet, batch-prices up to 30 mints via CoinGecko, flags positions under \$25K liquidity as `LONG_TAIL_THIN`, and prepares non-custodial Jupiter exit intents back to SOL."* |
| **1:55 – 2:25** | Click **`MCP Server API`** in the header and click **`Test Live MCP tools/call (JUP)`**, then click **`Analyst+ Movers & Live News`**. | *"Best of all, GeckoScout isn't just a UI—it's a live JSON-RPC 2.0 Model Context Protocol server at `/api/mcp` supporting `initialize`, `tools/list`, and `tools/call` so Claude, Cursor, or Antigravity can call our grounded Solana tools directly, alongside CoinGecko Analyst+ movers and live news."* |
| **2:25 – 2:45** | Briefly show `src/lib/agent-engine.ts`, `src/app/api/mcp/route.ts`, and `npm test`, then return to the live console. | *"Every number in GeckoScout is backed by a verifiable tool trace, every key stays safely server-side, and the live MCP server is ready for any agent. Built for the Long Tail: CoinGecko x Superteam Solana Hackathon — thanks for watching!"* |
