import test from 'node:test';
import assert from 'node:assert';
import { validWebhook } from '../lib/signature.js';
const h = (o) => new Headers(o);
test('webhook secret hash', () => {
  assert(validWebhook(h({ 'verif-hash': 'my-secret' }), 'my-secret'));
  for (const bad of [{}, { 'verif-hash': '' }, { 'verif-hash': 'my-secreT' }, { 'x-paystack-signature': 'my-secret' }]) assert(!validWebhook(h(bad), 'my-secret'));
  assert(!validWebhook(h({ 'verif-hash': '' }), ''));
  assert(!validWebhook(h({ 'verif-hash': 'x' }), undefined));
});
