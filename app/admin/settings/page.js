import Link from 'next/link';
import { payConfigError } from '../../../lib/env';
export const dynamic = 'force-dynamic';
// Shows whether settings exist. Values are never sent to the browser.
export default function Settings() {
  const e = process.env, key = e.PAYSTACK_SECRET_KEY || '';
  const rows = [['Supabase URL', e.NEXT_PUBLIC_SUPABASE_URL], ['Supabase publishable key', e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY], ['Supabase secret key', e.SUPABASE_SECRET_KEY], ['Paystack secret key', key], ['Paystack webhook secret', e.PAYSTACK_WEBHOOK_SECRET], ['Site URL', e.NEXT_PUBLIC_SITE_URL]];
  const mode = key.startsWith('sk_test_') ? 'Test' : key.startsWith('sk_live_') ? 'Live' : 'Not configured';
  return <div className="wrap !max-w-2xl"><Link className="underline" href="/admin">Back to admin</Link><h1 className="my-4 text-3xl">Settings</h1>
    <p className="mb-3">Paystack mode: <b>{mode}</b>. Live payments allowed: <b>{e.PAYSTACK_ALLOW_LIVE === 'true' ? 'Yes' : 'No'}</b>. Payment setup: <b>{payConfigError(e) ? 'Incomplete' : 'Ready'}</b>.</p>
    {rows.map(([n, v]) => <p key={n} className="flex justify-between gap-3 border-b border-line py-2"><span>{n}</span><b>{v ? 'Set' : 'Missing'}</b></p>)}
    <p className="mt-3 text-sm text-mute">Change these in Netlify environment variables, then redeploy.</p></div>;
}
