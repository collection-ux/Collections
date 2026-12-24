export async function claim(server, column, value) {
  const before = new Date(Date.now() - 30000).toISOString();
  const { data, error } = await server.from('payments').update({ last_checked_at: new Date().toISOString() })
    .eq(column, value).in('status', ['initialized', 'pending', 'abandoned']).or(`last_checked_at.is.null,last_checked_at.lt."${before}"`).select('reference');
  if (error) throw new Error('Database error');
  return data.map((p) => p.reference);
}
