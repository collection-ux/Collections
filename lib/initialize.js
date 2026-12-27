import { payBlock } from './rules.js';
import { isCheckoutUrl } from './checkout-url.js';
const reply = (status, body) => ({ status, body });
// Flutterwave closes a checkout session after SESSION_MINUTES. A saved link is reused while it is
// safely open, and replaced only once it is safely closed, so two checkouts are never payable at once.
export const SESSION_MINUTES = 30;
const REUSE_MS = (SESSION_MINUTES - 5) * 60000, CLOSED_MS = (SESSION_MINUTES + 5) * 60000;
const OPEN = ['initialized', 'pending', 'abandoned'];
// A checkout URL is returned only after it is saved, so an unsaved reference is safe to retire.
export async function startPayment(user, orderId, d) {
  const order = await d.getOrder(orderId, user.id);
  const past = order ? await d.getPayments(order.id) : [];
  const blocked = payBlock(order, user.id, past);
  if (blocked) return reply(409, { error: blocked });
  const done = reply(200, { url: `${d.site}/account/orders/${order.id}` });
  const open = past.find((p) => OPEN.includes(p.status));
  if (open?.provider === 'paystack') return reply(409, { error: 'An earlier payment attempt must be checked by the store before you can pay. Please contact us.' });
  const age = (p) => Date.now() - new Date(p.created_at);
  // Every link the customer may hold is re-verified, including "failed" ones: a declined card can be retried on the same page.
  const links = past.filter((p) => p.provider !== 'paystack' && [...OPEN, 'failed'].includes(p.status) && isCheckoutUrl(p.authorization_url))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  for (const p of links) {
    const state = await d.settle(p.reference).catch(() => null);
    if (state === 'success' || state === 'review') return done;
    if (state === 'pending') return reply(409, { error: 'Your payment is still being verified. Do not pay again.' });
    if (state === null && age(p) >= REUSE_MS) return reply(409, { error: 'Your last attempt could not be checked. Try again shortly. Do not pay twice.' });
  }
  try { await d.reserve(order.id); } catch { return reply(409, { error: 'An item is no longer available.' }); }
  const live = links.find((p) => age(p) < CLOSED_MS);
  if (live) {
    if (age(live) < REUSE_MS) return reply(200, { url: live.authorization_url });
    return reply(409, { error: 'Your last checkout is about to expire. Try again in a few minutes.' });
  }
  if (open) {
    if (!isCheckoutUrl(open.authorization_url) && age(open) < 60000) return reply(409, { error: 'A payment is already starting. Wait a minute and retry.' });
    await d.retire(open.reference);
  }
  const reference = d.newReference();
  if (!await d.insert({ order_id: order.id, user_id: user.id, reference, amount_cents: order.total_cents, provider: 'flutterwave' })) return reply(409, { error: 'A payment is already starting. Wait a minute and retry.' });
  let data;
  try { data = await d.initialize({ email: user.email, name: order.shipping?.name, amount: order.total_cents, reference, orderId: order.id }); }
  catch (error) {
    console.error('Flutterwave initialization failed:', error?.message || error);
    await d.retire(reference);
    return reply(502, { error: 'Payment could not start. Your cart is unchanged.' });
  }
  if (!isCheckoutUrl(data?.link)) { await d.retire(reference); return reply(502, { error: 'Payment could not start. Your cart is unchanged.' }); }
  if (!(await d.saveUrl(reference, data.link) || await d.saveUrl(reference, data.link))) return reply(503, { error: 'Payment could not be saved. Wait a minute and retry.' });
  return reply(200, { url: data.link });
}
