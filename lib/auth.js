import { supabase } from './supabase/client';
const run = async (fn, ok) => {
  const db = supabase();
  if (!db) return { message: 'Accounts are not configured yet.' };
  const { error } = await fn(db);
  if (error) return { message: error.code === 'invalid_credentials' ? 'Email or password is incorrect.' : error.code === 'email_not_confirmed' ? 'Verify your email before logging in.' : 'That did not work. Please try again shortly.' };
  return { message: ok() };
};
const back = (next) => `${location.origin}/auth/callback?next=${next}`;
export const register = (v) => run((db) => db.auth.signUp({ email: v.email.trim(), password: v.newPassword, options: { data: { first_name: v.first.trim(), last_name: v.last.trim() }, emailRedirectTo: back('/account') } }), () => 'Check your email for a verification link.');
export const login = (v) => run((db) => db.auth.signInWithPassword({ email: v.email.trim(), password: v.password }), () => {
  const next = new URLSearchParams(location.search).get('next');
  location.assign(next === '/checkout' || /^\/(admin|account(\/[\w-]+)*)$/.test(next) ? next : '/account'); return 'Signing you in';
});
export const requestReset = (v) => run((db) => db.auth.resetPasswordForEmail(v.email.trim(), { redirectTo: back('/reset-password') }), () => 'If that email has an account, a reset link is on its way.');
export const resetPassword = (v) => run((db) => db.auth.updateUser({ password: v.newPassword }), () => 'Password updated.');
