import { NextResponse } from 'next/server';
import evalResults from '@/evals/results.json';

export const dynamic = 'force-static';

export async function GET() {
  return NextResponse.json(evalResults, {
    headers: {
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
