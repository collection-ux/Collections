// Server only. Never import this from a 'use client' file.
import { createClient } from '@supabase/supabase-js';
import { payConfigError, isTestKey } from './env';
import { settleWith, findTransaction } from './settle';

const API = 'https://api.flutterwave.com/v3';
export const admin = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

// Returns `data`, or null when Flutterwave has no transaction for a lookup.
export async function flutterwave(path, body) {
  if (payConfigError(process.env)) throw new Error('Payment configuration invalid');
  const res = await fetch(`${API}${path}`, { method: body ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(15000), headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!body && [400, 404].includes(res.status) && /no transaction|transaction not found/i.test(json.message || '')) return null;
  if (!res.ok || json.status !== 'success') {
    console.error('Flutterwave API error:', res.status, json.message || 'No message');
    throw new Error('Flutterwave request failed');
  }
  return json.data;
}

// Shared by callback, webhook, retry and reconciliation. transactionId is only a lookup hint.
export const settle = (reference, transactionId) => settleWith(
  reference,
  (ref) => findTransaction(flutterwave, ref, transactionId),
  async (args) => {
    const { data, error } = await admin().rpc('confirm_payment', args);
    if (error) throw new Error('Could not record payment');
    return data;
  },
  { testMode: isTestKey(process.env.FLW_SECRET_KEY) },
);
