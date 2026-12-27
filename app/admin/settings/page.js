import Link from 'next/link';
import { payConfigError, isTestKey } from '../../../lib/env';
export const dynamic = 'force-dynamic';
// Shows whether settings exist. Values are never sent to the browser.
export default function Settings() {
  const e = process.env, key = e.FLW_SECRET_KEY || '';
  const rows = [['Supabase URL', e.NEXT_PUBLIC_SUPABASE_URL], ['Supabase publishable key', e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY], ['Supabase secret key', e.SUPABASE_SECRET_KEY], ['Flutterwave secret key', key], ['Flutterwave webhook secret hash', e.FLW_SECRET_HASH], ['Site URL', e.NEXT_PUBLIC_SITE_URL], ['EmailJS service ID', e.EMAILJS_SERVICE_ID], ['EmailJS template ID', e.EMAILJS_TEMPLATE_ID], ['EmailJS public key', e.EMAILJS_PUBLIC_KEY], ['EmailJS private key', e.EMAILJS_PRIVATE_KEY], ['Email hook secret', e.SEND_EMAIL_HOOK_SECRET]];
  const mode = isTestKey(key) ? 'Test' : key.startsWith('FLWSECK-') ? 'Live' : 'Not configured';
  return <div className="wrap !max-w-2xl"><Link className="underline" href="/admin">Back to admin</Link><h1 className="my-4 text-3xl">Settings</h1>
    <p className="mb-3">Flutterwave mode: <b>{mode}</b>. Live payments allowed: <b>{e.FLW_ALLOW_LIVE === 'true' ? 'Yes' : 'No'}</b>. Payment setup: <b>{payConfigError(e) ? 'Incomplete' : 'Ready'}</b>.</p>
    {rows.map(([n, v]) => <p key={n} className="flex justify-between gap-3 border-b border-line py-2"><span>{n}</span><b>{v ? 'Set' : 'Missing'}</b></p>)}
    <p className="mt-3 text-sm text-mute">Change these in Netlify environment variables, then redeploy.</p></div>;
}
