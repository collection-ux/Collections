import { createClient } from '@supabase/supabase-js';
import { payConfigError } from './env';
import { settleWith } from './settle';
export const admin = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
export async function paystack(path, body) {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (payConfigError(process.env)) throw new Error('Payment configuration invalid');
  const res = await fetch(`https://api.paystack.co${path}`, { method: body ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(15000), headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const json = await res.json();
  if (!res.ok || !json.status) {
  console.error('Paystack API error:', res.status, json.message || 'No message');
  throw new Error('Paystack request failed');
}
  return json.data;
}
// Shared by callback, webhook and retry.
export const settle = (reference) => settleWith(reference, (r) => paystack(`/transaction/verify/${encodeURIComponent(r)}`), async (args) => {
  const { data, error } = await admin().rpc('confirm_payment', args);
  if (error) throw new Error('Could not record payment');
  return data;
});
