import test from 'node:test';
import assert from 'node:assert';
import { isCheckoutUrl } from '../lib/checkout-url.js';
import { reconcile } from '../lib/reconcile.js';
test('checkout URL validation', () => {
  for (const good of ['https://checkout.flutterwave.com/v3/hosted/pay/abc', 'https://checkout-v2.dev-flutterwave.com/v3/hosted/pay/abc']) assert(isCheckoutUrl(good));
  for (const bad of [undefined, '', 'nonsense', 'http://checkout.flutterwave.com/a', 'https://flutterwave.com.evil.test/a', 'https://evilflutterwave.com', 'https://checkout.paystack.com/a', 'https://a@checkout.flutterwave.com/a', 'javascript:alert(1)']) assert(!isCheckoutUrl(bad), String(bad));
});
test('reconciliation throttle (mocked)', async () => {
  const run = (claim, settle = async () => {}, n = 1) => reconcile({ countOpen: async () => n, claim: async () => claim, settle });
  assert.equal((await run(['r'])).status, 200);
  assert.equal((await run([])).status, 429);
  assert.equal((await run([], undefined, 0)).status, 200);
  assert.equal((await run(['r'], async () => { throw new Error(); })).status, 502);
});
