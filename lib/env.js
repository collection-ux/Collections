export function payConfigError(env) {
  const missing = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY', 'PAYSTACK_SECRET_KEY', 'NEXT_PUBLIC_SITE_URL'].filter((k) => !env[k]?.trim());
  if (missing.length) return `Missing: ${missing.join(', ')}`;
  if (env.PAYSTACK_SECRET_KEY.startsWith('sk_test_')) return null;
  return env.PAYSTACK_ALLOW_LIVE === 'true' && env.PAYSTACK_SECRET_KEY.startsWith('sk_live_') && env.NEXT_PUBLIC_SITE_URL.startsWith('https://') ? null : 'Invalid or unapproved Paystack configuration';
}
