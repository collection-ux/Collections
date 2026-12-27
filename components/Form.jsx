'use client';
import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { check } from '../lib/validate';

const secret = ['password', 'newPassword', 'confirm'];
// fields: [name, label, type]
export default function Form({ fields, initial = {}, submit, onValid, onChange, children }) {
  const [v, setV] = useState(initial), [err, setErr] = useState({}), [show, setShow] = useState(false), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault(); setMsg('');
    const found = Object.fromEntries(fields.map(([n]) => [n, check(n, v[n] ?? '', v)]).filter(([, m]) => m));
    setErr(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try { setMsg(await onValid(v) || ''); } catch { setMsg('Something went wrong. Please try again.'); }
    setBusy(false);
  };
  return <form noValidate onSubmit={send} className="space-y-4">
    {fields.map(([n, label, type = 'text']) => {
      const box = type === 'checkbox';
      return <div key={n}><label className={box ? 'flex flex-row-reverse justify-end gap-2' : 'block'}><span className="text-sm">{label}</span>
        <input type={secret.includes(n) && show ? 'text' : type} aria-invalid={!!err[n]} {...(box ? { checked: !!v[n] } : { value: v[n] ?? '' })} onChange={(e) => { setMsg(''); const next = { ...v, [n]: box ? e.target.checked : e.target.value }; setV(next); onChange?.(next); }} {...(n === 'code' ? { inputMode: 'numeric', autoComplete: 'one-time-code' } : {})} className={box ? '' : 'mt-1 w-full border border-line bg-card p-3'} /></label>
        {n === 'newPassword' && <p className="text-xs text-mute">8+ characters, upper and lower case, one number.</p>}
        {err[n] && <p role="alert" className="text-sm text-red">{err[n]}</p>}</div>;
    })}
    {fields.some(([n]) => secret.includes(n)) && <button type="button" className="flex gap-2 text-sm" aria-pressed={show} onClick={() => setShow(!show)}>{show ? <EyeOff size={18} /> : <Eye size={18} />}{show ? 'Hide' : 'Show'} password</button>}
    {children}
    <button className="btn w-full" disabled={busy}>{busy ? 'Please wait' : submit}</button>
    <p role="status" className="text-sm">{msg}</p>
  </form>;
}
