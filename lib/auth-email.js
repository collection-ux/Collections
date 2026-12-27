// Supabase "Send Email" hook: Supabase creates and checks the codes, this only delivers them.
import { createHmac, timingSafeEqual } from 'node:crypto';

// Standard Webhooks signature, as used by Supabase auth hooks.
export function validHook(headers, body, secret, now = Date.now()) {
  const id = headers.get('webhook-id'), time = headers.get('webhook-timestamp'), given = headers.get('webhook-signature');
  const key = Buffer.from(String(secret || '').trim().replace(/^v1,/, '').replace(/^whsec_/, ''), 'base64');
  if (!key.length || !id || !time || !given || !(Math.abs(now / 1000 - Number(time)) <= 300)) return false;
  const want = Buffer.from(createHmac('sha256', key).update(`${id}.${time}.${body}`).digest('base64'));
  return given.split(' ').some((part) => {
    const got = Buffer.from(part.startsWith('v1,') ? part.slice(3) : '');
    return got.length === want.length && timingSafeEqual(got, want);
  });
}

const STORE = 'EMINEM COLLECTION';
const TEXT = {
  signup: ['Your verification code', 'Enter this code to verify your email and finish creating your account.'],
  recovery: ['Your password reset code', 'Enter this code to choose a new password.'],
  email_change: ['Confirm your email change', 'Enter this code to confirm your new email address.'],
  email: ['Your login code', 'Enter this code to continue.'],
  magiclink: ['Your login code', 'Enter this code to continue.'],
  invite: ['Your invitation code', 'Enter this code to accept your invitation.'],
  reauthentication: ['Your security code', 'Enter this code to confirm it is you.'],
};

// Returns the emails to send. Notifications that carry no code are skipped.
export function buildEmails({ user, email_data: d } = {}) {
  const text = TEXT[d?.email_action_type];
  if (!text) return [];
  const mail = (to_email, code) => ({ to_email, code, store_name: STORE, subject: `${STORE}: ${text[0]}`, heading: text[0], message: `${text[1]} The code expires soon. If you did not ask for it, ignore this email.` });
  if (d.email_action_type !== 'email_change') return [mail(user.email, d.token)];
  // Supabase sends both codes when "secure email change" is on.
  if (d.token && d.token_new) return [mail(user.email, d.token), mail(user.new_email, d.token_new)];
  return [mail(user.new_email || user.email, d.token_new || d.token)];
}
