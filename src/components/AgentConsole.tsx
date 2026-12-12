'use client';

import { useEffect, useState } from 'react';
import {
  Bot,
  Send,
  Terminal,
  Wallet,
  Radio,
  Loader2,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ArrowRightLeft,
  ShieldCheck,
  Copy,
  Check,
  Plug,
  Scale,
  Newspaper,
} from 'lucide-react';
import type { AgentResponsePayload } from '@/lib/agent-engine';
import { formatPct, formatUnixTimeAgo, formatUsd, shortenAddress } from '@/lib/format';

interface HealthResponse {
  configured: boolean;
  plan?: string;
  remainingCredits?: number;
  error?: string;
}

interface InjectedSolanaProvider {
  connect: () => Promise<{ publicKey: { toString: () => string } }>;
  disconnect?: () => Promise<void>;
  publicKey?: { toString: () => string };
}

declare global {
  interface Window {
    phantom?: { solana?: InjectedSolanaProvider };
    solflare?: InjectedSolanaProvider;
    solana?: InjectedSolanaProvider;
  }
}

const QUICK_MISSIONS = [
  {
    label: 'Analyze $BONK (5-Tool Chain)',
    prompt: 'Analyze $BONK liquidity, GT score, top holders, and 1 SOL slippage',
  },
  {
    label: 'Compare JUP vs BONK',
    prompt: 'Compare JUP vs BONK',
  },
  {
    label: 'Safest Trending Pools',
    prompt: 'Find the safest trending Solana long-tail pools right now and score their liquidity.',
  },
  {
    label: 'Audit Sample Whale Wallet',
    prompt: 'Audit wallet 86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY for thin long-tail exposure.',
  },
  {
    label: 'Analyst+ Movers & Live News',
    prompt: 'Show top 24h long-tail gainers and latest crypto news catalysts.',
  },
];

export function AgentConsole() {
  const [prompt, setPrompt] = useState('');
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<AgentResponsePayload[]>([]);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const [showMcpPanel, setShowMcpPanel] = useState(false);
  const [mcpTestOutput, setMcpTestOutput] = useState<string | null>(null);
  const [mcpTesting, setMcpTesting] = useState(false);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json() as Promise<HealthResponse>)
      .then(setHealth)
      .catch(() => setHealth({ configured: false, error: 'Health check unreachable' }));
  }, []);

  const connectWallet = async () => {
    const provider =
      window.phantom?.solana ?? window.solflare ?? window.solana ?? null;
    if (!provider) {
      setError('No Phantom/Solflare wallet found. You can paste any Solana wallet address in your prompt.');
      return;
    }
    try {
      const res = await provider.connect();
      const pubkey = res?.publicKey?.toString() ?? provider.publicKey?.toString();
      if (pubkey) setWalletAddress(pubkey);
    } catch {
      // user canceled
    }
  };

  const runMission = async (text: string) => {
    const clean = text.trim();
    if (!clean || running) return;
    setRunning(true);
    setError(null);
    setPrompt('');

    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: clean, walletAddress }),
      });
      const json = (await res.json()) as AgentResponsePayload & { error?: string };
      if (!res.ok) throw new Error(json.error ?? `Agent failed (${res.status})`);
      setHistory((prev) => [json, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Agent execution error.');
    } finally {
      setRunning(false);
    }
  };

  const testLiveMcpCall = async () => {
    setMcpTesting(true);
    setMcpTestOutput(null);
    try {
      const res = await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: 'audit_solana_token',
            arguments: { token: 'JUP' },
          },
        }),
      });
      const json = await res.json();
      setMcpTestOutput(JSON.stringify(json, null, 2).slice(0, 1400) + '\n...');
    } catch (err) {
      setMcpTestOutput(err instanceof Error ? err.message : 'MCP test failed');
    } finally {
      setMcpTesting(false);
    }
  };

  const copyRunMemo = (run: AgentResponsePayload, idx: number) => {
    const memo = [
      `# GeckoScout Agent Research Memo (${run.mission})`,
      `**Headline:** ${run.headline}`,
      `**Query:** ${run.query}`,
      `**Generated:** ${run.generatedAt}`,
      '',
      '## Key Findings',
      ...run.bullets.map((b) => `- ${b}`),
      '',
      '## Verifiable Tool Trace',
      ...run.toolTrace.map(
        (t) => `- \`${t.tool}\` (${t.source} · ${t.durationMs}ms): ${t.summary}`
      ),
    ].join('\n');
    navigator.clipboard?.writeText(memo);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
  };

  const mcpOrigin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://geckoscout-agent.vercel.app';

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-30 border-b border-borderline/80 bg-obsidian/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-gecko to-solana-green text-obsidian shadow-lg shadow-gecko/20">
              <Bot className="h-6 w-6 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold text-white">GeckoScout Agent</h1>
                <span className="rounded-md border border-solana-purple/40 bg-solana-purple/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-solana-purple">
                  Grounded AI + MCP Server
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Natural-language ticker resolution · Head-to-Head Compare · Live JSON-RPC MCP Endpoint
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setShowMcpPanel((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-solana-purple/50 bg-solana-purple/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-solana-purple/30"
            >
              <Plug className="h-3.5 w-3.5 text-solana-green" /> MCP Server API
            </button>

            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
                health?.configured && !health?.error
                  ? 'border-gecko/40 bg-gecko/10 text-gecko'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              }`}
            >
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              {health?.configured && !health?.error ? (
                <span className="font-mono">
                  {health.plan ?? 'CoinGecko Pro'} ·{' '}
                  {health.remainingCredits?.toLocaleString() ?? 'Live'} credits
                </span>
              ) : (
                <span>Add COINGECKO_API_KEY in .env.local</span>
              )}
            </div>

            {walletAddress ? (
              <button
                onClick={() => setWalletAddress(null)}
                className="inline-flex items-center gap-2 rounded-xl border border-solana-green/40 bg-solana-green/10 px-3.5 py-2 font-mono text-xs font-semibold text-solana-green"
              >
                <Wallet className="h-4 w-4" />
                {shortenAddress(walletAddress, 4)}
              </button>
            ) : (
              <button
                onClick={connectWallet}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-solana-purple to-solana-green px-4 py-2 text-xs font-bold text-obsidian hover:brightness-110"
              >
                <Wallet className="h-4 w-4" /> Connect Wallet
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6">
        {/* Live MCP Server Inspector Panel */}
        {showMcpPanel && (
          <div className="rounded-2xl border border-solana-purple/50 bg-surface p-5 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-white">
                  <Plug className="h-4 w-4 text-solana-green" />
                  GeckoScout Live Model Context Protocol (MCP) Server
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Other AI agents (Claude, Cursor, Antigravity) can call our 4 grounded Solana + CoinGecko Analyst tools over HTTP JSON-RPC 2.0 at{' '}
                  <a
                    href="/api/mcp"
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-gecko underline"
                  >
                    {mcpOrigin}/api/mcp
                  </a>
                  .
                </p>
              </div>
              <button
                onClick={testLiveMcpCall}
                disabled={mcpTesting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-solana-green px-3.5 py-2 text-xs font-bold text-obsidian hover:brightness-110 disabled:opacity-50"
              >
                {mcpTesting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Calling tools/call...
                  </>
                ) : (
                  'Test Live MCP tools/call (JUP)'
                )}
              </button>
            </div>

            <pre className="mt-3 overflow-x-auto rounded-xl border border-borderline bg-obsidian p-3 font-mono text-xs text-slate-300">
{`{
  "mcpServers": {
    "geckoscout-solana": {
      "url": "${mcpOrigin}/api/mcp"
    }
  }
}`}
            </pre>

            {mcpTestOutput && (
              <pre className="mt-3 max-h-60 overflow-y-auto rounded-xl border border-solana-green/30 bg-obsidian p-3 font-mono text-[11px] text-solana-green">
                {mcpTestOutput}
              </pre>
            )}
          </div>
        )}

        {/* Prompt Box */}
        <div className="rounded-2xl border border-borderline bg-surface p-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runMission(prompt);
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask anything: 'Analyze $POPCAT', 'Compare WIF vs BONK', 'Audit wallet <pubkey>', 'Safest trending pools'..."
              className="flex-1 rounded-xl border border-borderline bg-obsidian px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-solana-green focus:outline-none"
            />
            <button
              type="submit"
              disabled={running || !prompt.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-solana-green px-5 py-3 text-sm font-bold text-obsidian transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {running ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Running Tools...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" /> Run Agent
                </>
              )}
            </button>
          </form>

          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_MISSIONS.map((m) => (
              <button
                key={m.label}
                onClick={() => runMission(m.prompt)}
                disabled={running}
                className="inline-flex items-center gap-1.5 rounded-lg border border-borderline bg-panel px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-solana-green/60 hover:text-white disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3 text-gecko" />
                {m.label}
              </button>
            ))}
            {walletAddress && (
              <button
                onClick={() => runMission('Audit my connected Solana wallet for thin long-tail risk.')}
                disabled={running}
                className="inline-flex items-center gap-1.5 rounded-lg border border-solana-green/40 bg-solana-green/10 px-3 py-1.5 text-xs font-semibold text-solana-green"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Audit My Connected Wallet
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {history.length === 0 && !running && (
          <div className="rounded-2xl border border-dashed border-borderline bg-surface/40 px-6 py-14 text-center">
            <Bot className="mx-auto mb-3 h-10 w-10 text-gecko" />
            <h2 className="text-base font-bold text-white">
              Zero-Hallucination Solana Research &amp; Risk Agent
            </h2>
            <p className="mx-auto mt-1 max-w-xl text-sm text-slate-400">
              Ask by ticker (<code className="text-solana-green">Analyze $BONK</code>), head-to-head (<code className="text-solana-purple">Compare JUP vs WIF</code>), or paste any Solana wallet/mint. GeckoScout executes live CoinGecko Analyst, Solana RPC, and Jupiter Swap V1 tools with full latency traces.
            </p>
          </div>
        )}

        {/* Agent Runs */}
        <div className="space-y-6">
          {history.map((run, idx) => (
            <article
              key={`${run.generatedAt}-${idx}`}
              className="space-y-4 rounded-2xl border border-borderline bg-surface p-5 shadow-lg"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-borderline pb-3">
                <div>
                  <span className="rounded bg-solana-purple/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-solana-purple">
                    {run.mission}
                  </span>
                  <h2 className="mt-1.5 text-lg font-bold text-white">{run.headline}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => copyRunMemo(run, idx)}
                    className="inline-flex items-center gap-1 rounded-lg border border-borderline bg-panel px-2.5 py-1 text-xs text-slate-300 hover:text-white"
                  >
                    {copiedIdx === idx ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-solana-green" /> Copied Memo
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy Markdown
                      </>
                    )}
                  </button>
                  <span className="font-mono text-xs text-slate-400">
                    {new Date(run.generatedAt).toLocaleTimeString()}
                  </span>
                </div>
              </div>

              {/* Grounded Brief Bullets */}
              <ul className="space-y-1.5 text-sm text-slate-200">
                {run.bullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-solana-green" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>

              {/* Tool Execution Trace */}
              <div className="rounded-xl border border-borderline bg-obsidian/80 p-3.5">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <Terminal className="h-3.5 w-3.5 text-gecko" /> Live Tool Execution Trace ({run.toolTrace.length} calls)
                </div>
                <div className="space-y-1.5">
                  {run.toolTrace.map((step, sIdx) => (
                    <div
                      key={sIdx}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-panel/60 px-3 py-1.5 font-mono text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-solana-green">✓</span>
                        <span className="font-semibold text-white">{step.tool}</span>
                        <span className="text-slate-400">({step.source})</span>
                      </div>
                      <div className="flex items-center gap-3 text-slate-300">
                        <span>{step.summary}</span>
                        <span className="text-gecko">{step.durationMs}ms</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Head-to-Head Comparison Matrix */}
              {run.comparison && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {[run.comparison.left, run.comparison.right].map((tok) => {
                    const isWinner = tok.symbol === run.comparison?.winnerSymbol;
                    return (
                      <div
                        key={tok.mint}
                        className={`rounded-xl border p-4 ${
                          isWinner
                            ? 'border-solana-green/60 bg-solana-green/5'
                            : 'border-borderline bg-panel/70'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Scale className="h-4 w-4 text-solana-purple" />
                            <span className="text-base font-extrabold text-white">
                              {tok.symbol}
                            </span>
                            <span className="text-xs text-slate-400">{tok.name}</span>
                          </div>
                          {isWinner && (
                            <span className="rounded-full bg-solana-green/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-solana-green">
                              SAFER PICK
                            </span>
                          )}
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
                          <div className="rounded-lg bg-obsidian/70 p-2">
                            <div className="text-slate-400">Price</div>
                            <div className="font-bold text-white">{formatUsd(tok.priceUsd)}</div>
                          </div>
                          <div className="rounded-lg bg-obsidian/70 p-2">
                            <div className="text-slate-400">Liquidity</div>
                            <div className="font-bold text-white">{formatUsd(tok.reserveUsd)}</div>
                          </div>
                          <div className="rounded-lg bg-obsidian/70 p-2">
                            <div className="text-slate-400">Pulse / GT Score</div>
                            <div className="font-bold text-gecko">
                              {tok.pulseScore ?? '—'} / {tok.gtScore?.toFixed(0) ?? '—'}
                            </div>
                          </div>
                          <div className="rounded-lg bg-obsidian/70 p-2">
                            <div className="text-slate-400">Top-10 Holders</div>
                            <div className="font-bold text-solana-green">
                              {tok.concentration ? `${tok.concentration.top10HoldersPct}%` : '—'}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Pools Grid */}
              {run.pools && run.pools.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {run.pools.map((p) => (
                    <button
                      key={p.poolAddress}
                      onClick={() => runMission(`Deep dive token ${p.mint}`)}
                      className="rounded-xl border border-borderline bg-panel/70 p-3 text-left transition hover:border-solana-green/60"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">{p.symbol}</span>
                        <span className="rounded bg-obsidian px-2 py-0.5 font-mono text-xs font-bold text-solana-green">
                          {p.signal.pulseScore}/100
                        </span>
                      </div>
                      <div className="mt-1 font-mono text-xs text-slate-300 tabular-nums">
                        {formatUsd(p.priceUsd)} · {formatPct(p.priceChange24hPct)}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        Liq {formatUsd(p.reserveUsd)} · {p.dexName}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Movers & Fixed Live News Wire */}
              {run.movers && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-borderline bg-panel/60 p-3.5">
                    <div className="mb-2 text-xs font-bold uppercase text-emerald-400">
                      Top 24h CoinGecko Gainers
                    </div>
                    <div className="space-y-1.5">
                      {run.movers.topGainers.slice(0, 6).map((g) => (
                        <div
                          key={g.id}
                          className="flex items-center justify-between rounded-lg bg-obsidian/60 px-3 py-1.5 text-xs"
                        >
                          <span className="font-semibold text-white">
                            {g.symbol.toUpperCase()} · {g.name}
                          </span>
                          <span className="font-mono font-bold text-solana-green tabular-nums">
                            {formatUsd(g.usd)} ({formatPct(g.usd_24h_change)})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl border border-borderline bg-panel/60 p-3.5">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase text-gecko">
                      <Newspaper className="h-3.5 w-3.5" /> Live CoinGecko News Catalysts
                    </div>
                    <div className="space-y-1.5">
                      {run.movers.news.slice(0, 5).map((n) => (
                        <a
                          key={n.id}
                          href={n.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block rounded-lg bg-obsidian/60 px-3 py-2 text-xs transition hover:bg-obsidian"
                        >
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span className="font-semibold text-gecko">{n.news_site}</span>
                            <span>{formatUnixTimeAgo(n.updated_at)}</span>
                          </div>
                          <div className="mt-0.5 line-clamp-1 font-medium text-white">
                            {n.title}
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Wallet Summary */}
              {run.walletSummary && (
                <div className="overflow-x-auto rounded-xl border border-borderline bg-obsidian/60">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-borderline text-slate-400">
                      <tr>
                        <th className="px-3 py-2">Token</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                        <th className="px-3 py-2 text-right">Value</th>
                        <th className="px-3 py-2 text-right">Pool Liq</th>
                        <th className="px-3 py-2 text-center">Risk</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-borderline/50">
                      {run.walletSummary.holdings.map((h) => (
                        <tr key={h.mint}>
                          <td className="px-3 py-2 font-semibold text-white">
                            {h.symbol}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {h.amountUi.toLocaleString(undefined, { maximumFractionDigits: 3 })}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {h.valueUsd > 0 ? formatUsd(h.valueUsd) : '—'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {h.reserveUsd > 0 ? formatUsd(h.reserveUsd) : '—'}
                          </td>
                          <td className="px-3 py-2 text-center font-mono">
                            {h.riskLabel}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Token Deep Dive */}
              {run.tokenDeepDive && (
                <div className="grid gap-3 sm:grid-cols-5">
                  <div className="rounded-xl border border-borderline bg-panel p-3">
                    <div className="text-xs text-slate-400">Price</div>
                    <div className="mt-1 font-mono text-sm font-bold text-white">
                      {formatUsd(run.tokenDeepDive.priceUsd)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-borderline bg-panel p-3">
                    <div className="text-xs text-slate-400">Pool Liquidity</div>
                    <div className="mt-1 font-mono text-sm font-bold text-white">
                      {formatUsd(run.tokenDeepDive.reserveUsd)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-borderline bg-panel p-3">
                    <div className="text-xs text-slate-400">GT Trust Score</div>
                    <div className="mt-1 font-mono text-sm font-bold text-gecko">
                      {run.tokenDeepDive.gtScore != null
                        ? `${run.tokenDeepDive.gtScore.toFixed(1)}/100`
                        : 'Pending'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-borderline bg-panel p-3">
                    <div className="text-xs text-slate-400">Top 10 Holders</div>
                    <div className="mt-1 font-mono text-sm font-bold text-solana-green">
                      {run.tokenDeepDive.concentration
                        ? `${run.tokenDeepDive.concentration.top10HoldersPct}%`
                        : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-borderline bg-panel p-3">
                    <div className="text-xs text-slate-400">1 SOL Impact</div>
                    <div className="mt-1 font-mono text-sm font-bold text-white">
                      {run.tokenDeepDive.jupiter1SolImpactPct !== null
                        ? `${run.tokenDeepDive.jupiter1SolImpactPct}%`
                        : '—'}
                    </div>
                  </div>
                </div>
              )}

              {/* Action Intents (Jupiter Swap / Exit) */}
              {run.actionIntents.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-solana-green">
                    <ArrowRightLeft className="h-3.5 w-3.5" /> Prepared Solana Action Intents
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {run.actionIntents.map((intent, iIdx) => (
                      <div
                        key={iIdx}
                        className="flex flex-col justify-between rounded-xl border border-borderline bg-panel/80 p-3"
                      >
                        <div>
                          <div className="font-mono text-xs font-bold text-white">
                            {intent.label}
                          </div>
                          <p className="mt-1 text-xs text-slate-400">
                            {intent.rationale}
                          </p>
                        </div>
                        <div className="mt-2.5 flex gap-2">
                          <a
                            href={intent.jupiterUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-solana-green/15 px-2.5 py-1 text-xs font-semibold text-solana-green hover:bg-solana-green/25"
                          >
                            Jupiter Swap <ExternalLink className="h-3 w-3" />
                          </a>
                          <a
                            href={intent.solscanUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-borderline px-2.5 py-1 text-xs text-slate-300 hover:text-white"
                          >
                            Solscan <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
