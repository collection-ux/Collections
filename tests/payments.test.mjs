import test from 'node:test';
import assert from 'node:assert';
import { payBlock } from '../lib/rules.js';
import { settleWith } from '../lib/settle.js';
import { addLine, totals } from '../lib/cart.js';
const order = { user_id: 'u', payment_status: 'unpaid', status: 'pending', shipping_cents: 500, total_cents: 20500 };
test('payment start rules', () => {
  assert.equal(payBlock(order, 'u'), null);
  assert(payBlock(order, 'someone-else'));
  for (const bad of [{ payment_status: 'paid' }, { status: 'cancelled' }, { shipping_cents: null }, { total_cents: 0 }]) assert(payBlock({ ...order, ...bad }, 'u'));
  assert(payBlock(order, 'u', [{ status: 'review' }]));
  assert(payBlock(order, 'u', [], [{ quantity: 2, product_variants: { stock: 1 } }]));
});
test('verification forwards gateway amount and currency (mocked)', async () => {
  const got = await settleWith('r', async () => ({ reference: 'r', amount: 1, currency: 'NGN', status: 'success' }), async (x) => x);
  assert.deepEqual([got.amount, got.cur, got.result], [1, 'NGN', 'success']);
  await assert.rejects(settleWith('r', async () => ({ reference: 'other' }), async () => assert.fail()));
});
test('cart options and totals', () => {
  const item = { id: 'a', price: 200, available: true, sizes: ['M'], variants: [] };
  assert.equal(addLine([], item, { size: 'XL' }).length, 0);
  const cart = addLine(addLine([], item, { size: 'M' }), item, { size: 'M', qty: 2 });
  assert.equal(cart.length, 1);
  assert.equal(totals(cart, [item]).subtotal, 600);
});
test('every gateway status is forwarded unchanged (mocked)', async () => {
  for (const status of ['success', 'failed', 'abandoned', 'pending']) {
    const got = await settleWith('r', async () => ({ reference: 'r', status }), async (x) => x);
    assert.equal(got.result, status);
  }
});
