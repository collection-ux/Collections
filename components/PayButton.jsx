'use client';
import { useState } from 'react';
export async function startPayment(orderId) {
  const res = await fetch('/api/flutterwave/initialize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId }) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.url) throw new Error(body.error || 'Payment could not start. Please try again.');
  location.assign(body.url);
}
export default function PayButton({ orderId }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  return <><button className="btn my-3" disabled={busy} onClick={() => { setBusy(true); setError(''); startPayment(orderId).catch((e) => { setError(e.message); setBusy(false); }); }}>{busy ? 'Opening Flutterwave' : 'Continue to secure Flutterwave Checkout'}</button><p role="alert" className="text-red">{error}</p></>;
}
