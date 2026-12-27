import test from 'node:test';
import assert from 'node:assert';
import { payBlock } from '../lib/rules.js';
import { settleWith, findTransaction, toCents } from '../lib/settle.js';
import { addLine, totals } from '../lib/cart.js';
const order = { user_id: 'u', payment_status: 'unpaid', status: 'pending', shipping_cents: 500, total_cents: 20500 };
test('payment start rules', () => {
  assert.equal(payBlock(order, 'u'), null);
  assert(payBlock(order, 'someone-else'));
  for (const bad of [{ payment_status: 'paid' }, { status: 'cancelled' }, { shipping_cents: null }, { total_cents: 0 }]) assert(payBlock({ ...order, ...bad }, 'u'));
  assert(payBlock(order, 'u', [{ status: 'review' }]));
  assert(payBlock(order, 'u', [], [{ quantity: 2, product_variants: { stock: 1 } }]));
});
const tx = { tx_ref: 'EC-1', id: 7, amount: 205.5, charged_amount: 205.5, currency: 'USD', status: 'successful', customer: { email: 'a@b.co' }, meta: { order_id: 'o' } };
const settled = (over, opts) => settleWith('EC-1', async () => over && { ...tx, ...over }, async (x) => x, opts);
test('verified values are converted to cents and forwarded (mocked)', async () => {
  const got = await settled({});
  assert.deepEqual([got.amount, got.cur, got.mail, got.result, got.info.order_id, got.info.id], [20550, 'USD', 'a@b.co', 'success', 'o', 7]);
  assert.equal((await settled({ currency: 'NGN' })).cur, 'NGN');
  assert.equal((await settled({ charged_amount: 1 })).amount, null);
  assert.equal((await settled({ amount: 1.005, charged_amount: 2 })).amount, null);
  await assert.rejects(settleWith('EC-1', async () => ({ ...tx, tx_ref: 'other' }), async () => assert.fail()));
  await assert.rejects(settleWith('EC-1', async () => { throw new Error('down'); }, async () => assert.fail()));
  assert.equal((await settled(null)).result, 'abandoned');
});
test('cent conversion', () => {
  assert.deepEqual([toCents(0.29), toCents('19.99'), toCents(200)], [29, 1999, 20000]);
  for (const bad of [null, undefined, '', 'x', 1.001, Infinity]) assert.equal(toCents(bad), null, String(bad));
});
test('every gateway status is mapped; unknown ones are never success (mocked)', async () => {
  for (const [from, to] of [['successful', 'success'], ['failed', 'failed'], ['pending', 'pending'], ['success-pending-validation', 'pending'], [undefined, 'pending']]) assert.equal((await settled({ status: from })).result, to);
});
test('sandbox email prefix is removed in test mode only', async () => {
  const customer = { email: 'ravesb_1a2b_a@b.co' };
  assert.equal((await settled({ customer }, { testMode: true })).mail, 'a@b.co');
  assert.equal((await settled({ customer })).mail, customer.email);
});
test('transaction lookup trusts an ID only when its reference matches (mocked)', async () => {
  const calls = [], get = async (path) => { calls.push(path); return path.includes('/7/') ? tx : { tx_ref: 'by-ref' }; };
  assert.equal((await findTransaction(get, 'EC-1', '7')).id, 7);
  assert.equal((await findTransaction(get, 'EC-2', '7')).tx_ref, 'by-ref');
  calls.length = 0;
  await findTransaction(get, 'EC-1', '../balances');
  assert.deepEqual(calls, ['/transactions/verify_by_reference?tx_ref=EC-1']);
});
test('cart options and totals', () => {
  const item = { id: 'a', price: 200, available: true, sizes: ['M'], variants: [] };
  assert.equal(addLine([], item, { size: 'XL' }).length, 0);
  const cart = addLine(addLine([], item, { size: 'M' }), item, { size: 'M', qty: 2 });
  assert.equal(cart.length, 1);
  assert.equal(totals(cart, [item]).subtotal, 600);
});
test('a failed ID lookup cannot be masked by another transaction (mocked)', async () => {
  const get = async (path) => { if (path.includes('/verify_by')) return tx; throw new Error('timeout'); };
  await assert.rejects(findTransaction(get, 'EC-1', '8'));
  assert.equal((await findTransaction(get, 'EC-1', '7')).id, 7);
});
