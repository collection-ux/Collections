import test from 'node:test';
import assert from 'node:assert';
import { createHmac } from 'node:crypto';
import { validSignature } from '../lib/signature.js';
const sign = (k, v) => createHmac('sha512', k).update(v).digest('hex'), h = (o) => new Headers(o);
test('legacy signature', () => {
  assert(validSignature('{}', h({ 'x-paystack-signature': sign('k', '{}') }), 'k'));
  assert(!validSignature('{"a":1}', h({ 'x-paystack-signature': sign('k', '{}') }), 'k'));
  assert(!validSignature('{}', h({}), 'k'));
});
test('timestamped signature', () => {
  const head = h({ 'paystack-signature': `t=1000,v1=whk_a:${sign('w', '1000.{}')}` });
  assert(validSignature('{}', head, 'k', 'w', 1100));
  assert(!validSignature('{}', head, 'k', 'w', 2000));
  assert(!validSignature('{}', head, 'k', 'other', 1100));
});
