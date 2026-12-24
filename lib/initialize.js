import { payBlock } from './rules.js';
import { isCheckoutUrl } from './checkout-url.js';
const reply = (status, body) => ({ status, body });
// A checkout URL is returned only after it is saved, so an unsaved reference is safe to retire.
export async function startPayment(user, orderId, d) {
  const order = await d.getOrder(orderId, user.id);
  const past = order ? await d.getPayments(order.id) : [];
  const blocked = payBlock(order, user.id, past);
  if (blocked) return reply(409, { error: blocked });
  const done = reply(200, { url: `${d.site}/account/orders/${order.id}` });
  const open = past.find((p) => ['initialized', 'pending', 'abandoned'].includes(p.status));
  let state = null;
  if (open) state = await d.settle(open.reference).catch(() => null);
  if (state === 'success' || state === 'review') return done;
  if (state === 'pending') return reply(409, { error: 'Your payment is still being verified. Do not pay again.' });
  try { await d.reserve(order.id); } catch { return reply(409, { error: 'An item is no longer available.' }); }
  if (open && state !== 'failed') {
    if (isCheckoutUrl(open.authorization_url)) return reply(200, { url: open.authorization_url });
    if (Date.now() - new Date(open.created_at) < 60000) return reply(409, { error: 'A payment is already starting. Wait a minute and retry.' });
    await d.retire(open.reference);
  }
  const reference = d.newReference();
  if (!await d.insert({ order_id: order.id, user_id: user.id, reference, amount_cents: order.total_cents })) return reply(409, { error: 'A payment is already starting. Wait a minute and retry.' });
  let data;
  try { data = await d.initialize({ email: user.email, amount: order.total_cents, reference, orderId: order.id }); }
  catch (error) {
  console.error('Paystack initialization failed:', error?.message || error);
  await d.retire(reference);
  return reply(502, { error: 'Payment could not start. Your cart is unchanged.' });
  }
  if (!isCheckoutUrl(data?.authorization_url)) { await d.retire(reference); return reply(502, { error: 'Payment could not start. Your cart is unchanged.' }); }
  if (!(await d.saveUrl(reference, data.authorization_url) || await d.saveUrl(reference, data.authorization_url))) return reply(503, { error: 'Payment could not be saved. Wait a minute and retry.' });
  return reply(200, { url: data.authorization_url });
}
