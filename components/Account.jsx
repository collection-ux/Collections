'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import PaymentStatus from './PaymentStatus';
import { payState } from '../lib/rules';
import Form from './Form';
import { WishView } from './Drawer';
import { addressFields } from '../lib/fields';
import { money } from '../lib/products';
import { supabase } from '../lib/supabase/client';

const nav = [['', 'Overview'], ['orders', 'My Orders'], ['profile', 'My Profile'], ['addresses', 'Saved Addresses'], ['wishlist', 'Wishlist'], ['settings', 'Account Settings']];
const failed = 'Not saved. Please try again.';

export default function Account({ section = '', order }) {
  const [data, setData] = useState(null), [error, setError] = useState(''), [edit, setEdit] = useState(null), [busy, setBusy] = useState(false);
  const load = async () => {
    const db = supabase();
    const user = db && (await db.auth.getUser()).data.user;
    if (!user) return location.assign('/login');
    const [p, a, o] = await Promise.all([db.from('profiles').select('first_name, last_name, phone').single(), db.from('addresses').select('*').order('created_at'), db.from('orders').select('*, order_items(*), payments(status)').eq('user_id', user.id).order('created_at', { ascending: false })]);
    if (p.error || a.error || o.error) return setError('Your account could not be loaded. Refresh to try again.');
    setData({ user, profile: p.data, addresses: a.data, orders: o.data });
  };
  useEffect(() => { load().catch(() => setError('Your account could not be loaded.')); }, []);
  if (!data) return <p className="wrap" role="status">{error || 'Loading your account'}</p>;
  const { user, profile, addresses, orders } = data, db = supabase();
  const act = async (query) => { setBusy(true); const { error } = await query; setError(error ? failed : ''); if (!error) await load(); setBusy(false); return !error; };
  const logout = async () => { setBusy(true); const { error } = await db.auth.signOut(); if (error) { setError('Could not log out. Try again.'); setBusy(false); } else location.assign('/'); };
  const list = (rows) => rows.length ? rows.map((o) => <div key={o.id} className="mb-3 border border-line bg-card p-4"><b>{o.id.slice(0, 8)}</b> <span className="text-mute">{new Date(o.created_at).toLocaleDateString()}</span><p>{o.order_items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}</p><p>{money(o.total_cents / 100)}. {o.status}, {payState(o) === 'review' ? 'payment under review' : o.payment_status}.</p><Link className="underline" href={`/account/orders/${o.id}`}>View order</Link></div>) : <p className="text-mute">You have no orders yet.</p>;
  const one = orders.find((o) => o.id === order);
  const body = {
    '': <><p className="mb-4">Welcome{profile.first_name && `, ${profile.first_name}`}. {user.email}</p><p className="mb-4">{orders.length} orders. {addresses.length} saved addresses.</p>{list(orders.slice(0, 3))}</>,
    orders: !order ? list(orders) : one ? <><h2 className="text-2xl">Order {one.id.slice(0, 8)}</h2><p className="text-mute">Reference {one.id}. {new Date(one.created_at).toLocaleDateString()}. {one.status}, {one.payment_status}.</p>{payState(one) === 'paid' && <p className="my-3 border border-red p-3">Payment confirmed. Total paid: {money(one.total_cents / 100)} USD.</p>}<PaymentStatus order={one} />{one.order_items.map((i) => <p key={i.id} className="border-b border-line py-2">{[i.name, i.style, i.size].filter(Boolean).join(', ')}: {i.quantity} × {money(i.unit_cents / 100)}</p>)}<p className="my-3">Shipping: {one.shipping_cents === null ? 'pending' : money(one.shipping_cents / 100)}</p><p className="font-bold">Total: {money(one.total_cents / 100)}</p><p>Ship to: {addressFields.map(([n]) => one.shipping[n]).join(', ')}</p></> : <p>Order not found.</p>,
    profile: <><p className="mb-3 text-mute">Email: {user.email}</p><Form fields={[['first_name', 'First name'], ['last_name', 'Last name'], ['phone', 'Phone number', 'tel']]} initial={profile} submit="Save profile" onValid={async (v) => await act(db.from('profiles').update({ first_name: v.first_name, last_name: v.last_name, phone: v.phone }).eq('id', user.id)) ? 'Profile saved.' : failed} /></>,
    addresses: <>{!addresses.length && <p className="mb-3 text-mute">No saved addresses yet.</p>}
      {addresses.map((a) => <div key={a.id} className="mb-3 border border-line bg-card p-4"><p>{addressFields.map(([n]) => a[n]).join(', ')}</p><div className="flex gap-4 text-sm underline">{a.is_default ? <b>Default</b> : <button disabled={busy} onClick={() => act(db.rpc('set_default_address', { target: a.id }))}>Set as default</button>}<button onClick={() => setEdit(a)}>Edit</button><button disabled={busy} onClick={() => { setEdit(null); act(db.from('addresses').delete().eq('id', a.id)); }}>Delete</button></div></div>)}
      {edit ? <><Form key={edit.id || 'new'} fields={addressFields} initial={edit} submit="Save address" onValid={async (v) => { const row = Object.fromEntries(addressFields.map(([n]) => [n, v[n].trim()])); if (!await act(v.id ? db.from('addresses').update(row).eq('id', v.id) : db.from('addresses').insert(row))) return failed; setEdit(null); }} /><button className="underline" onClick={() => setEdit(null)}>Cancel</button></> : <button className="btn" onClick={() => setEdit({})}>Add address</button>}</>,
    wishlist: <WishView />,
    settings: <Link className="underline" href="/reset-password">Change password</Link>,
  };
  return <div className="wrap"><h1 className="mb-4 text-5xl">My account</h1>
    <div className="grid gap-6 md:grid-cols-[13rem_1fr]">
      <nav className="flex flex-wrap gap-2 md:flex-col">{nav.map(([s, t]) => <Link key={s} href={`/account${s && '/' + s}`} aria-current={s === section ? 'page' : undefined} className={`border p-2 ${s === section ? 'border-red' : 'border-line'}`}>{t}</Link>)}<button className="p-2 text-left underline" disabled={busy} onClick={logout}>Log out</button></nav>
      <div>{error && <p role="alert" className="text-red">{error}</p>}{body[section]}</div>
    </div></div>;
}
