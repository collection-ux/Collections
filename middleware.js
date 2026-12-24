import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
export async function middleware(request) {
  let response = NextResponse.next({ request }), user = null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    const db = createServerClient(url, key, { cookies: { getAll: () => request.cookies.getAll(), setAll: (list) => {
      list.forEach(({ name, value }) => request.cookies.set(name, value));
      response = NextResponse.next({ request });
      list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
    } } });
    user = (await db.auth.getUser()).data.user;
  }
  if (!user && /^\/(account|admin)/.test(request.nextUrl.pathname)) {
    const to = new URL('/login', request.url); to.searchParams.set('next', request.nextUrl.pathname);
    const redirect = NextResponse.redirect(to); response.cookies.getAll().forEach((c) => redirect.cookies.set(c)); return redirect;
  }
  return response;
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
