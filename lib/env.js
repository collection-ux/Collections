export const isTestKey = (key) => !!key?.startsWith('FLWSECK_TEST');
export function payConfigError(env) {
  const missing = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY', 'FLW_SECRET_KEY', 'FLW_SECRET_HASH', 'NEXT_PUBLIC_SITE_URL'].filter((k) => !env[k]?.trim());
  if (missing.length) return `Missing: ${missing.join(', ')}`;
  if (isTestKey(env.FLW_SECRET_KEY)) return null;
  return env.FLW_ALLOW_LIVE === 'true' && env.FLW_SECRET_KEY.startsWith('FLWSECK-') && env.NEXT_PUBLIC_SITE_URL.startsWith('https://') ? null : 'Invalid or unapproved Flutterwave configuration';
}
