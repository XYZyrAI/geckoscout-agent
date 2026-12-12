import { NextRequest, NextResponse } from 'next/server';
import { runGeckoScoutAgent } from '@/lib/agent-engine';

export const dynamic = 'force-dynamic';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const MCP_TOOLS = [
  {
    name: 'scan_solana_pools',
    description:
      'Scans live Solana trending or newly launched DEX pools via CoinGecko Analyst API and ranks them with deterministic LongTail Pulse risk scores (0-100).',
    inputSchema: {
      type: 'object',
      properties: {
        feed: {
          type: 'string',
          enum: ['trending', 'new'],
          description: 'Which Solana DEX pool feed to scan.',
        },
      },
    },
  },
  {
    name: 'audit_solana_token',
    description:
      'Audits any Solana token by ticker (e.g. BONK, POPCAT) or base58 SPL mint address: fetches liquidity, FDV, CoinGecko GT Trust Score, Top-10 Holder Concentration, and 1-SOL Jupiter Swap V1 price impact.',
    inputSchema: {
      type: 'object',
      properties: {
        token: {
          type: 'string',
          description: 'Solana token symbol, name, or base58 mint address.',
        },
      },
      required: ['token'],
    },
  },
  {
    name: 'compare_solana_tokens',
    description:
      'Runs a head-to-head risk, liquidity, and holder concentration comparison between two Solana tokens.',
    inputSchema: {
      type: 'object',
      properties: {
        tokenA: { type: 'string', description: 'First token symbol or mint' },
        tokenB: { type: 'string', description: 'Second token symbol or mint' },
      },
      required: ['tokenA', 'tokenB'],
    },
  },
  {
    name: 'audit_solana_wallet',
    description:
      'Scans a Solana wallet public key via Solana Mainnet RPC and batch-prices SPL + Token-2022 holdings via CoinGecko Onchain API to flag thin long-tail exposure.',
    inputSchema: {
      type: 'object',
      properties: {
        address: { type: 'string', description: 'Base58 Solana wallet address' },
      },
      required: ['address'],
    },
  },
];

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  return NextResponse.json(
    {
      name: 'geckoscout-solana-mcp',
      version: '1.1.0',
      protocolVersion: '2024-11-05',
      description:
        'Model Context Protocol (MCP) Server for Grounded Solana Long-Tail Token & Wallet Intelligence (CoinGecko Analyst API + Solana RPC + Jupiter Swap V1).',
      tools: MCP_TOOLS,
    },
    { headers: CORS_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  let id: string | number | null = null;
  try {
    const rpc = (await request.json()) as {
      jsonrpc?: string;
      id?: string | number | null;
      method?: string;
      params?: Record<string, unknown>;
    };
    id = rpc.id ?? 1;
    const method = rpc.method ?? '';

    if (method === 'initialize') {
      return NextResponse.json(
        {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {} },
            serverInfo: {
              name: 'geckoscout-solana-mcp',
              version: '1.1.0',
            },
          },
        },
        { headers: CORS_HEADERS }
      );
    }

    if (method === 'tools/list') {
      return NextResponse.json(
        {
          jsonrpc: '2.0',
          id,
          result: { tools: MCP_TOOLS },
        },
        { headers: CORS_HEADERS }
      );
    }

    if (method === 'tools/call') {
      const toolName = String(rpc.params?.name ?? '');
      const args = (rpc.params?.arguments ?? {}) as Record<string, unknown>;
      let prompt = 'Find the safest trending Solana long-tail pools';

      if (toolName === 'scan_solana_pools') {
        prompt =
          args.feed === 'new'
            ? 'Scan fresh new Solana pool launches'
            : 'Find the safest trending Solana long-tail pools';
      } else if (toolName === 'audit_solana_token') {
        prompt = `Analyze ${String(args.token ?? 'JUP')}`;
      } else if (toolName === 'compare_solana_tokens') {
        prompt = `Compare ${String(args.tokenA ?? 'JUP')} vs ${String(args.tokenB ?? 'BONK')}`;
      } else if (toolName === 'audit_solana_wallet') {
        prompt = `Audit wallet ${String(args.address ?? '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY')}`;
      } else {
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id,
            error: { code: -32601, message: `Unknown tool: ${toolName}` },
          },
          { status: 400, headers: CORS_HEADERS }
        );
      }

      const payload = await runGeckoScoutAgent(prompt);
      const summaryText = [
        `# ${payload.headline}`,
        ...payload.bullets.map((b) => `- ${b}`),
        `\nTool Trace (${payload.toolTrace.length} live steps):`,
        ...payload.toolTrace.map(
          (t) => `- ${t.tool} [${t.source}] (${t.durationMs}ms): ${t.summary}`
        ),
      ].join('\n');

      return NextResponse.json(
        {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              { type: 'text', text: summaryText },
              { type: 'text', text: JSON.stringify(payload, null, 2) },
            ],
            isError: false,
          },
        },
        { headers: CORS_HEADERS }
      );
    }

    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unsupported MCP method: ${method}` },
      },
      { status: 400, headers: CORS_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id,
        error: {
          code: -32000,
          message: err instanceof Error ? err.message : 'MCP execution error',
        },
      },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
