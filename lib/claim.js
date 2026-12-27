export const OPEN = ['initialized', 'pending', 'abandoned'];
// Includes failed attempts: a customer can retry inside the same checkout and then succeed.
export const CHECKABLE = [...OPEN, 'failed'];
export async function claim(server, column, value) {
  const before = new Date(Date.now() - 30000).toISOString();
  const { data, error } = await server.from('payments').update({ last_checked_at: new Date().toISOString() })
    .eq(column, value).eq('provider', 'flutterwave').in('status', CHECKABLE).or(`last_checked_at.is.null,last_checked_at.lt."${before}"`).select('reference');
  if (error) throw new Error('Database error');
  return data.map((p) => p.reference);
}
