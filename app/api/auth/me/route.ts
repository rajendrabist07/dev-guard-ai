import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest, isAdminUser } from '@/lib/security/auth';

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth.isAuthenticated || !auth.user) {
    return NextResponse.json({ isAuthenticated: false, isAdmin: false }, { status: 200 });
  }

  return NextResponse.json({
    isAuthenticated: true,
    isAdmin: isAdminUser(auth.user),
    user: auth.user,
  });
}
