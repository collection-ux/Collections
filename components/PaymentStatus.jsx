'use client';
import { useState } from 'react';
import PayButton from './PayButton';
import { payState } from '../lib/rules';
const text = {
  review: 'Payment under review. It is waiting for manual investigation and is not confirmed. Do not pay again; contact the store.',
  pending: 'Payment is still being verified. Do not pay again.',
  failed: 'The last payment attempt failed. You can retry.',
  abandoned: 'Checkout was not completed. You can resume it.',
  unpaid: 'This order is unpaid.',
};
export default function PaymentStatus({ order }) {
  const state = payState(order), [busy, setBusy] = useState(false), [error, setError] = useState('');
  if (state === 'paid') return order.payments?.some((p) => p.status === 'review') ? <p className="my-3 border border-red p-3">A second payment is under review. Do not pay again; contact the store.</p> : null;
  const check = async () => {
    setBusy(true); setError('');
    const res = await fetch('/api/flutterwave/reconcile', { method: 'POST', body: JSON.stringify({ orderId: order.id }) }).catch(() => null);
    if (res?.ok) return location.reload();
    setError('Status could not be checked. Try again later.'); setBusy(false);
  };
  return <div className="my-3 border border-red p-3"><p>{text[state]}</p>
    {['pending', 'abandoned', 'failed'].includes(state) && <button className="btn ghost my-2" disabled={busy} onClick={check}>Check payment status</button>}
    {['unpaid', 'failed', 'abandoned'].includes(state) && order.status === 'pending' && <PayButton orderId={order.id} />}
    <p role="alert">{error}</p></div>;
}
