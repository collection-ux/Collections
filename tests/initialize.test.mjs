import test from 'node:test';
import assert from 'node:assert';
import { startPayment } from '../lib/initialize.js';
import { payState } from '../lib/rules.js';
import { payConfigError } from '../lib/env.js';
const ok = (p) => `https://checkout.flutterwave.com/${p}`;
const user = { id: 'u', email: 'a@b.co' }, order = { id: 'o', user_id: 'u', payment_status: 'unpaid', status: 'pending', shipping_cents: 0, total_cents: 100 };
const deps = (over = {}) => { const log = []; return { log, site: 's', getOrder: async () => order, getPayments: async () => [], settle: async () => 'failed', reserve: async () => {}, retire: async (r) => log.push(`retire ${r}`), newReference: () => 'new', insert: async () => true, saveUrl: async () => true, initialize: async () => ({ link: ok('pay') }), ...over }; };
const run = (over) => startPayment(user, 'o', deps(over));
const open = (status, url = ok('old'), at = Date.now() - 120000) => async () => [{ status, reference: 'r', authorization_url: url, created_at: at }];
test('initialization and retries (mocked)', async () => {
  assert.equal((await run()).body.url, ok('pay'));
  assert.equal((await run({ getPayments: open('initialized'), settle: async () => 'abandoned' })).body.url, ok('old'));
  assert.equal((await run({ getPayments: open('initialized') })).body.url, ok('old'));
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
  const env = { NEXT_PUBLIC_SUPABASE_URL: 'x', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'x', SUPABASE_SECRET_KEY: 'x', FLW_SECRET_KEY: 'FLWSECK_TEST-x', FLW_SECRET_HASH: 'h', NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' };
  assert.equal(payConfigError(env), null);
  assert(payConfigError({ ...env, FLW_SECRET_KEY: 'FLWSECK-x', FLW_ALLOW_LIVE: 'true' }));
  assert(payConfigError({ ...env, SUPABASE_SECRET_KEY: '' }));
});
test('invalid provider or stored URLs are never returned (mocked)', async () => {
  for (const link of [undefined, 'http://checkout.flutterwave.com/a', 'bad']) assert.equal((await run({ initialize: async () => ({ link }) })).status, 502);
  assert.equal((await run({ getPayments: open('initialized', 'bad') })).body.url, ok('pay'));
});
test('expired links, old Paystack attempts and the stored row (mocked)', async () => {
  const old = Date.now() - 3600000;
  const d = deps({ getPayments: open('initialized', ok('old'), old), settle: async () => 'abandoned' });
  assert.equal((await startPayment(user, 'o', d)).body.url, ok('pay'));
  assert.deepEqual(d.log, ['retire r']);
  assert.equal((await run({ getPayments: open('initialized', ok('old'), old), settle: async () => { throw new Error(); } })).status, 409);
  assert.equal((await run({ getPayments: async () => [{ status: 'pending', reference: 'r', provider: 'paystack' }], settle: async () => assert.fail() })).status, 409);
  let row, sent;
  await run({ insert: async (r) => { row = r; return true; }, initialize: async (x) => { sent = x; return { link: ok('pay') }; } });
  assert.deepEqual([row.amount_cents, row.provider, row.user_id, sent.amount, sent.email], [100, 'flutterwave', 'u', 100, 'a@b.co']);
});
test('a declined or nearly expired link never leads to a second open checkout (mocked)', async () => {
  const at = (minutes, status = 'failed') => open(status, ok('old'), Date.now() - minutes * 60000);
  const never = { initialize: async () => assert.fail('second checkout') };
  assert.equal((await run({ ...never, getPayments: at(2) })).body.url, ok('old'));
  assert.equal((await run({ ...never, getPayments: at(27) })).status, 409);
  assert.equal((await run({ getPayments: at(40) })).body.url, ok('pay'));
  assert.equal((await run({ ...never, getPayments: at(90), settle: async () => 'success' })).body.url, 's/account/orders/o');
  assert.equal((await run({ ...never, getPayments: at(90), settle: async () => { throw new Error(); } })).status, 409);
});
