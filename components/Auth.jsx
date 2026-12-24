'use client';
import Link from 'next/link';
import Form from './Form';
import * as auth from '../lib/auth';
const email = ['email', 'Email address', 'email'], pw = [['newPassword', 'New password', 'password'], ['confirm', 'Confirm password', 'password']];
const modes = {
  register: ['Create account', [['first', 'First name'], ['last', 'Last name'], email, ...pw, ['terms', 'I accept the terms and conditions', 'checkbox']], 'register', [['/login', 'Already registered? Log in']]],
  login: ['Log in', [email, ['password', 'Password', 'password']], 'login', [['/forgot-password', 'Forgot password?'], ['/register', 'Create an account']]],
  forgot: ['Forgot password', [email], 'requestReset', [['/login', 'Back to login']]],
  reset: ['Reset password', pw, 'resetPassword', [['/login', 'Back to login']]],
};
export default function Auth({ mode }) {
  const [title, fields, action, links] = modes[mode];
  return <AuthForm title={title} fields={fields} action={action} links={links} />;
}
function AuthForm({ title, fields, action, links }) {
  return <div className="wrap !max-w-md"><h1 className="mb-6 text-5xl">{title}</h1><Submit fields={fields} action={action} title={title} />
    <div className="flex flex-wrap gap-4 text-sm underline">{links.map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}</div></div>;
}
const Submit = ({ fields, action, title }) => <Form fields={fields} submit={title} onValid={async (v) => (await auth[action](v)).message} />;
