import test from 'node:test';
import assert from 'node:assert';
import { createHmac } from 'node:crypto';
import { validHook, buildEmails } from '../lib/auth-email.js';
import { sendEmail } from '../lib/emailjs.js';

const key = Buffer.from('test-signing-key-0123456789'), secret = `v1,whsec_${key.toString('base64')}`, now = 1_800_000_000_000;
const headers = (body, time = now / 1000, k = key) => new Headers({ 'webhook-id': 'm1', 'webhook-timestamp': String(time), 'webhook-signature': `v1,${createHmac('sha256', k).update(`m1.${time}.${body}`).digest('base64')}` });

test('hook signature', () => {
  assert(validHook(headers('{}'), '{}', secret, now));
  assert(!validHook(headers('{}'), '{"changed":1}', secret, now));
  assert(!validHook(headers('{}', now / 1000, Buffer.from('other')), '{}', secret, now));
  assert(!validHook(headers('{}', now / 1000 - 600), '{}', secret, now), 'replayed later');
  assert(!validHook(new Headers(), '{}', secret, now));
  assert(!validHook(headers('{}'), '{}', '', now));
});
const user = { email: 'a@b.co', new_email: 'c@d.co' };
test('codes go to the right address', () => {
  for (const type of ['signup', 'recovery']) assert.deepEqual(buildEmails({ user, email_data: { email_action_type: type, token: '123456' } }).map((e) => [e.to_email, e.code]), [['a@b.co', '123456']]);
  assert.deepEqual(buildEmails({ user, email_data: { email_action_type: 'email_change', token: '1', token_new: '2' } }).map((e) => [e.to_email, e.code]), [['a@b.co', '1'], ['c@d.co', '2']]);
  assert.deepEqual(buildEmails({ user, email_data: { email_action_type: 'password_changed_notification' } }), []);
});
test('EmailJS request (mocked)', async () => {
  const env = { EMAILJS_SERVICE_ID: 's', EMAILJS_TEMPLATE_ID: 't', EMAILJS_PUBLIC_KEY: 'p', EMAILJS_PRIVATE_KEY: 'k' };
  let sent;
  await sendEmail({ code: '1' }, env, async (url, init) => { sent = [url, JSON.parse(init.body)]; return new Response('OK'); });
  assert.deepEqual(sent, ['https://api.emailjs.com/api/v1.0/email/send', { service_id: 's', template_id: 't', user_id: 'p', accessToken: 'k', template_params: { code: '1' } }]);
  await assert.rejects(sendEmail({}, env, async () => new Response('bad', { status: 403 })), /403/);
});
