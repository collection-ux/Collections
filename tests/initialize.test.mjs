import test from 'node:test';
import assert from 'node:assert';
import { startPayment } from '../lib/initialize.js';
import { payState } from '../lib/rules.js';
import { payConfigError } from '../lib/env.js';
const ok = (p) => `https://checkout.paystack.com/${p}`;
const user = { id: 'u', email: 'a@b.co' }, order = { id: 'o', user_id: 'u', payment_status: 'unpaid', status: 'pending', shipping_cents: 0, total_cents: 100 };
const deps = (over = {}) => { const log = []; return { log, site: 's', getOrder: async () => order, getPayments: async () => [], settle: async () => 'failed', reserve: async () => {}, retire: async (r) => log.push(`retire ${r}`), newReference: () => 'new', insert: async () => true, saveUrl: async () => true, initialize: async () => ({ authorization_url: ok('pay') }), ...over }; };
const run = (over) => startPayment(user, 'o', deps(over));
const open = (status, url = ok('old')) => async () => [{ status, reference: 'r', authorization_url: url, created_at: 0 }];
test('initialization and retries (mocked)', async () => {
  assert.equal((await run()).body.url, ok('pay'));
  assert.equal((await run({ getPayments: open('initialized'), settle: async () => 'abandoned' })).body.url, ok('old'));
  assert.equal((await run({ getPayments: open('initialized') })).body.url, ok('pay'));
  assert.equal((await run({ getPayments: open('pending'), settle: async () => 'pending' })).status, 409);
  assert.equal((await run({ getPayments: open('review') })).status, 409);
  assert.equal((await run({ reserve: async () => { throw new Error(); } })).status, 409);
  assert.equal((await run({ insert: async () => false })).status, 409);
});
test('failures never expose an unsaved URL (mocked)', async () => {
  const d = deps({ initialize: async () => { throw new Error(); } });
  assert.equal((await startPayment(user, 'o', d)).status, 502);
  assert.deepEqual(d.log, ['retire new']);
  const res = await run({ saveUrl: async () => false });
  assert.equal(res.status, 503);
  assert.equal(res.body.url, undefined);
  const orphan = deps({ getPayments: open('initialized', null), settle: async () => { throw new Error(); } });
  assert.equal((await startPayment(user, 'o', orphan)).body.url, ok('pay'));
  assert.deepEqual(orphan.log, ['retire r']);
});
test('payment states and configuration', () => {
  for (const s of ['review', 'pending', 'failed', 'abandoned']) assert.equal(payState({ ...order, payments: [{ status: s }] }), s);
  const env = { NEXT_PUBLIC_SUPABASE_URL: 'x', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'x', SUPABASE_SECRET_KEY: 'x', PAYSTACK_SECRET_KEY: 'sk_test_x', NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' };
  assert.equal(payConfigError(env), null);
  assert(payConfigError({ ...env, PAYSTACK_SECRET_KEY: 'sk_live_x', PAYSTACK_ALLOW_LIVE: 'true' }));
  assert(payConfigError({ ...env, SUPABASE_SECRET_KEY: '' }));
});
test('invalid provider or stored URLs are never returned (mocked)', async () => {
  for (const authorization_url of [undefined, 'http://checkout.paystack.com/a', 'bad']) assert.equal((await run({ initialize: async () => ({ authorization_url }) })).status, 502);
  assert.equal((await run({ getPayments: open('initialized', 'bad') })).body.url, ok('pay'));
});
