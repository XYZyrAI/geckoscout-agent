import { NextResponse } from 'next/server';
import {
  CoinGeckoAnalystClient,
  CoinGeckoApiError,
} from '@/lib/coingecko-analyst';

export const dynamic = 'force-dynamic';

export async function GET() {
  const client = new CoinGeckoAnalystClient();
  if (!client.isConfigured()) {
    return NextResponse.json({
      configured: false,
      tier: client.getTier(),
      message:
        'COINGECKO_API_KEY not set in .env.local. Add your Analyst plan key to stream live CoinGecko Pro data.',
    });
  }

  try {
    const keyInfo = await client.getKeyInfo();
    return NextResponse.json({
      configured: true,
      tier: client.getTier(),
      plan: keyInfo.plan,
      rateLimitPerMinute: keyInfo.rate_limit_request_per_minute,
      monthlyCredits: keyInfo.monthly_call_credit,
      remainingCredits: keyInfo.current_remaining_monthly_calls,
    });
  } catch (error) {
    if (error instanceof CoinGeckoApiError) {
      return NextResponse.json(
        {
          configured: true,
          tier: client.getTier(),
          error: error.message,
          code: error.code,
        },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { configured: true, error: 'Failed to verify CoinGecko API key.' },
      { status: 500 }
    );
  }
}
