// Maps a catalogue error to a safe category. Never returns keys, URLs or raw messages.
export function diagnose(error, env = process.env) {
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return 'missing_configuration';
  const code = error?.code || '', text = `${error?.message || ''}`;
  if (['42703', '42P01', 'PGRST200', 'PGRST204', 'PGRST205'].includes(code)) return 'schema_out_of_date';
  if (code === '42501') return 'permission_denied';
  if (/api key|jwt/i.test(text)) return 'invalid_key';
  if (/fetch failed|ENOTFOUND|ECONN|timeout/i.test(text)) return 'unreachable';
  return 'unknown';
}
