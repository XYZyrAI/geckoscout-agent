import { NextRequest, NextResponse } from 'next/server';
import { CoinGeckoApiError } from '@/lib/coingecko-analyst';
import { runGeckoScoutAgent } from '@/lib/agent-engine';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      prompt?: string;
      walletAddress?: string | null;
    };
    const prompt = (body.prompt ?? '').trim();
    if (!prompt) {
      return NextResponse.json(
        { error: 'Please enter a research prompt or Solana address.' },
        { status: 400 }
      );
    }

    const result = await runGeckoScoutAgent(prompt, body.walletAddress ?? null);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof CoinGeckoApiError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    if (
      typeof error === 'object' &&
      error !== null &&
      'error' in error &&
      (error as { error: unknown }).error instanceof CoinGeckoApiError
    ) {
      const cgErr = (error as { error: CoinGeckoApiError }).error;
      return NextResponse.json(
        { error: cgErr.message, code: cgErr.code },
        { status: cgErr.status }
      );
    }
    const message =
      error instanceof Error ? error.message : 'GeckoScout agent execution failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
