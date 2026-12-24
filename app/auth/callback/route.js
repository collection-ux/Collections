import { NextResponse } from 'next/server';
import { serverClient } from '../../../lib/supabase/server';
export async function GET(request) {
  const url = new URL(request.url), code = url.searchParams.get('code'), next = url.searchParams.get('next');
  if (code && !(await (await serverClient()).auth.exchangeCodeForSession(code)).error)
    return NextResponse.redirect(new URL(next === '/reset-password' ? next : '/account', url.origin));
  return NextResponse.redirect(new URL('/login', url.origin));
}
