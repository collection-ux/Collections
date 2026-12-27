import { supabase } from './supabase/client';
const PROBLEMS = {
  invalid_credentials: 'Email or password is incorrect.',
  otp_expired: 'That code is wrong or has expired. Request a new one.',
  over_email_send_rate_limit: 'Please wait a minute before asking for another email.',
  same_password: 'Choose a password you have not used before.',
};
const problem = (error) => PROBLEMS[error.code] || 'That did not work. Please try again shortly.';
const run = async (fn) => {
  const db = supabase();
  if (!db) return { message: 'Accounts are not configured yet.' };
  return fn(db.auth);
};
const back = (next) => `${location.origin}/auth/callback?next=${next}`;
const go = (path, email) => location.assign(`${path}?email=${encodeURIComponent(email)}`);

export const register = (v) => run(async (auth) => {
  const email = v.email.trim();
  const { data, error } = await auth.signUp({ email, password: v.newPassword, options: { data: { first_name: v.first.trim(), last_name: v.last.trim() }, emailRedirectTo: back('/account') } });
  if (error) return { message: problem(error) };
  if (data.session) location.assign('/account'); else go('/verify', email);
  return { message: 'Check your email for a verification code.' };
});
export const login = (v) => run(async (auth) => {
  const email = v.email.trim();
  const { error } = await auth.signInWithPassword({ email, password: v.password });
  if (error?.code === 'email_not_confirmed') {
    await auth.resend({ type: 'signup', email });
    go('/verify', email);
    return { message: 'Verify your email before logging in.' };
  }
  if (error) return { message: problem(error) };
  const next = new URLSearchParams(location.search).get('next');
  location.assign(next === '/checkout' || /^\/(admin|account(\/[\w-]+)*)$/.test(next) ? next : '/account');
  return { message: 'Signing you in' };
});
export const verify = (v) => run(async (auth) => {
  const { error } = await auth.verifyOtp({ email: v.email.trim(), token: v.code.trim(), type: 'email' });
  if (error) return { message: problem(error) };
  location.assign('/account');
  return { message: 'Email verified. Signing you in' };
});
export const resend = (email) => run(async (auth) => {
  const { error } = await auth.resend({ type: 'signup', email: email.trim() });
  return { message: error ? problem(error) : 'If your account still needs verifying, a new code is on its way.' };
});
export const requestReset = (v) => run(async (auth) => {
  const email = v.email.trim();
  const { error } = await auth.resetPasswordForEmail(email, { redirectTo: back('/reset-password') });
  if (error) return { message: problem(error) };
  go('/reset-password', email);
  return { message: 'If that email has an account, a code is on its way.' };
});
// A code works once, so remember that it was accepted in case the new password is rejected.
let verified = '';
export const resetPassword = (v) => run(async (auth) => {
  const email = v.email.trim().toLowerCase();
  if (verified !== email) {
    const { error } = await auth.verifyOtp({ email, token: v.code.trim(), type: 'recovery' });
    if (error) return { message: problem(error) };
    verified = email;
  }
  const { error } = await auth.updateUser({ password: v.newPassword });
  if (error) return { message: problem(error) };
  verified = '';
  location.assign('/account');
  return { message: 'Password updated.' };
});
