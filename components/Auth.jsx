'use client';
import { useState } from 'react';
import Link from 'next/link';
import Form from './Form';
import * as auth from '../lib/auth';
const email = ['email', 'Email address', 'email'], code = ['code', 'Code from your email'], pw = [['newPassword', 'New password', 'password'], ['confirm', 'Confirm password', 'password']];
const modes = {
  register: ['Create account', [['first', 'First name'], ['last', 'Last name'], email, ...pw, ['terms', 'I accept the terms and privacy policy', 'checkbox']], 'register', [['/login', 'Already registered? Log in'], ['/info/terms', 'Terms'], ['/info/privacy', 'Privacy']]],
  login: ['Log in', [email, ['password', 'Password', 'password']], 'login', [['/forgot-password', 'Forgot password?'], ['/register', 'Create an account']]],
  forgot: ['Forgot password', [email], 'requestReset', [['/login', 'Back to login']]],
  verify: ['Verify email', [email, code], 'verify', [['/login', 'Back to login']]],
  reset: ['Reset password', [email, code, ...pw], 'resetPassword', [['/forgot-password', 'Send a new code'], ['/login', 'Back to login']]],
};
export default function Auth({ mode, address = '' }) {
  const [title, fields, action, links] = modes[mode];
  const [to, setTo] = useState(address), [note, setNote] = useState(''), [wait, setWait] = useState(false);
  const again = async () => {
    if (!to.trim()) return setNote('Enter your email address first.');
    setWait(true); setNote((await auth.resend(to)).message);
    setTimeout(() => setWait(false), 60000);
  };
  return <div className="wrap !max-w-md"><h1 className="mb-6 text-5xl">{title}</h1>
    {(mode === 'verify' || mode === 'reset') && <p className="mb-4 text-mute">Enter the code we emailed you. Check your spam folder too.</p>}
    <Form fields={fields} initial={address ? { email: address } : {}} submit={title} onChange={(v) => setTo(v.email || '')} onValid={async (v) => (await auth[action](v)).message} />
    {mode === 'verify' && <div className="my-4"><button className="text-sm underline disabled:opacity-40" disabled={wait} onClick={again}>Send a new code</button><p role="status" className="text-sm">{note}</p></div>}
    <div className="mt-4 flex flex-wrap gap-4 text-sm underline">{links.map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}</div></div>;
}
