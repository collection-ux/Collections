// Turns a Flutterwave verification result into the arguments of confirm_payment().
const STATUS = { successful: 'success', failed: 'failed' };

// Flutterwave amounts are in dollars; the database stores integer cents.
export function toCents(value) {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  const cents = Math.round(n * 100);
  return Number.isFinite(n) && Math.abs(n * 100 - cents) < 1e-6 ? cents : null;
}

// One reference can have several attempts, so try the transaction ID we were given first.
export async function findTransaction(get, reference, transactionId) {
  let lookupFailed = false;
  if (/^\d{1,20}$/.test(String(transactionId ?? ''))) {
    const found = await get(`/transactions/${transactionId}/verify`).catch(() => { lookupFailed = true; return null; });
    if (found?.tx_ref === reference) return found;
  }
  const other = await get(`/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`);
  // Do not let a different transaction stand in for one we could not check; the webhook will be retried.
  if (lookupFailed && String(other?.id) !== String(transactionId)) throw new Error('Transaction could not be checked');
  return other;
}

export async function settleWith(reference, verify, record, { testMode = false } = {}) {
  const d = await verify(reference);
  // No transaction yet: the customer opened checkout but has not paid.
  if (!d) return record({ ref: reference, amount: null, cur: null, mail: null, result: 'abandoned', info: {} });
  if (d.tx_ref !== reference) throw new Error('Reference mismatch');
  let amount = toCents(d.amount);
  // The card must not have been charged less than the order amount.
  if (d.charged_amount != null && !(toCents(d.charged_amount) >= amount)) amount = null;
  let mail = d.customer?.email ?? null;
  // Test mode can return "ravesb_<id>_you@example.com". Never applied to live keys.
  if (testMode && mail) mail = mail.replace(/^ravesb_[0-9a-z]+_/i, '');
  return record({
    ref: reference, amount, cur: d.currency ?? null, mail,
    result: STATUS[String(d.status).toLowerCase()] || 'pending',
    info: { response: d.processor_response, channel: d.payment_type, id: d.id, flw_ref: d.flw_ref, order_id: d.meta?.order_id, charged_amount: d.charged_amount },
  });
}
