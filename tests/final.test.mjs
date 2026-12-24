import test from 'node:test';
import assert from 'node:assert';
import { isCheckoutUrl } from '../lib/checkout-url.js';
import { reconcile } from '../lib/reconcile.js';
test('checkout URL validation', () => {
  assert(isCheckoutUrl('https://checkout.paystack.com/abc'));
  for (const bad of [undefined, '', 'nonsense', 'http://checkout.paystack.com/a', 'https://paystack.com.evil.test/a', 'https://evilpaystack.com', 'javascript:alert(1)']) assert(!isCheckoutUrl(bad), String(bad));
});
test('reconciliation throttle (mocked)', async () => {
  const run = (claim, settle = async () => {}, n = 1) => reconcile({ countOpen: async () => n, claim: async () => claim, settle });
  assert.equal((await run(['r'])).status, 200);
  assert.equal((await run([])).status, 429);
  assert.equal((await run([], undefined, 0)).status, 200);
  assert.equal((await run(['r'], async () => { throw new Error(); })).status, 502);
});
