import test from 'node:test';
import assert from 'node:assert';
import { diagnose } from '../lib/diagnose.js';
test('catalogue failures are classified', () => {
  const env = { NEXT_PUBLIC_SUPABASE_URL: 'x', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'x' };
  assert.equal(diagnose({}, {}), 'missing_configuration');
  assert.equal(diagnose({ code: '42703' }, env), 'schema_out_of_date');
  assert.equal(diagnose({ code: '42501' }, env), 'permission_denied');
  assert.equal(diagnose({ message: 'Invalid API key' }, env), 'invalid_key');
  assert.equal(diagnose({ message: 'TypeError: fetch failed' }, env), 'unreachable');
});
