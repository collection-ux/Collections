'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useStore } from './StoreProvider';
import { money } from '../lib/products';
import { totals } from '../lib/cart';
import { addressFields } from '../lib/fields';
import { supabase } from '../lib/supabase/client';
import { startPayment } from './PayButton';
import Form from './Form';
import Art from './Art';

const steps = ['Information', 'Shipping address', 'Shipping method', 'Review and place'];
export default function Checkout() {
  const { cart, ready, user, saved, wish, products } = useStore();
  const [methods, setMethods] = useState(null), [method, setMethod] = useState(''), [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  useEffect(() => { const db = supabase(); if (!db) return setMethods([]); db.from('shipping_methods').select('*').eq('active', true).then(({ data, error }) => error ? setProblem('Shipping options could not load. Refresh to retry.') : setMethods(data)); }, []);
  const [step, setStep] = useState(0), [info, setInfo] = useState({}), [address, setAddress] = useState({});
  if (!ready) return <p className="wrap">Loading your cart</p>;
  if (!cart.length) return <div className="wrap"><h1 className="mb-4 text-5xl">Checkout</h1><p className="mb-4">Your cart is empty.</p><Link className="btn" href="/shop">Browse the shop</Link></div>;
  const { subtotal } = totals(cart, products);
  const next = () => setStep(step + 1);
  const options = (methods || []).filter((m) => !m.countries?.length || m.countries.some((c) => c.trim().toLowerCase() === (address.country || '').trim().toLowerCase()));
  const place = async () => {
    setBusy(true); setProblem('');
    try {
      await saved();
      const db = supabase();
      const stored = await db.rpc('save_shopping', { lines: cart, wish });
      if (stored.error) throw stored.error;
      const { data: id, error } = await db.rpc('place_order', { ship: { ...address, email: info.email, method }, method, request: crypto.randomUUID() });
      if (error) throw error;
      try {
        await startPayment(id);
      } catch (error) {
        setProblem(error.message || 'Payment could not start. Please try again.');
        setBusy(false);
      }
      return;
    } catch { setProblem('The order was not saved. Check your cart and try again.'); }
    setBusy(false);
  };
  const panes = [
    <Form key="i" fields={[['first', 'First name'], ['last', 'Last name'], ['email', 'Email address', 'email']]} initial={info} submit="Continue to shipping" onValid={(v) => { setInfo(v); next(); }} />,
    <Form key="a" fields={addressFields} initial={address} submit="Continue to method" onValid={(v) => { setAddress(v); setMethod(''); next(); }} />,
    <>{!methods ? <p>Loading shipping options</p> : !options.length ? <p className="mb-4 border border-line p-4">No shipping is available to this country yet.</p> : options.map((m) => <label key={m.code} className="mb-3 flex gap-2 border border-line p-3"><input type="radio" checked={method === m.code} onChange={() => setMethod(m.code)} />{m.label}, {money(m.price_cents / 100)}</label>)}<button className="btn" disabled={!options.some((m) => m.code === method)} onClick={next}>Review order</button></>,
    <><p>{info.first} {info.last}, {info.email}</p><p className="mb-4">{addressFields.map(([n]) => address[n]).join(', ')}</p><p className="mb-4 text-sm text-mute">Your card is charged in US dollars (USD). Your bank may add its own conversion or international fees.</p>{user ? <button className="btn" disabled={busy} onClick={place}>{busy ? 'Please wait' : 'Continue to secure Flutterwave Checkout'}</button> : <Link className="btn" href="/login?next=/checkout">Log in to place your order</Link>}</>,
  ];
  return <div className="wrap"><h1 className="mb-4 text-5xl">Checkout</h1>
    <ol className="mb-6 flex flex-wrap gap-2 text-sm">{steps.map((s, i) => <li key={s}><button disabled={i > step} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined} className={`border p-2 disabled:opacity-40 ${i === step ? 'border-red' : 'border-line'}`}>{i + 1}. {s}</button></li>)}</ol>
    <div className="grid gap-8 md:grid-cols-[3fr_2fr]"><div><h2 className="mb-4 text-2xl">{steps[step]}</h2>{problem && <p role="alert" className="mb-3 text-red">{problem}</p>}{panes[step]}</div>
      <aside className="h-fit border border-line bg-card p-4">{cart.map((l) => { const p = products.find((x) => x.id === l.id); return <div key={l.key} className="mb-3 flex gap-3 text-sm"><div className="w-16 shrink-0"><Art item={p} /></div><div className="flex-1"><b>{p.name}</b><p className="text-mute">{[l.variant, l.size].filter(Boolean).join(', ')}</p><p>{l.qty} × {money(p.price)}</p></div><b>{money(p.price * l.qty)}</b></div>; })}
        <p>Subtotal: {money(subtotal)}</p><p>Shipping: {method ? money(methods.find((m) => m.code === method).price_cents / 100) : 'pending calculation'}</p><p className="font-bold">{method ? 'Estimated total' : 'Total before shipping'}: {money(subtotal + (method ? methods.find((m) => m.code === method).price_cents / 100 : 0))}</p></aside></div></div>;
}
