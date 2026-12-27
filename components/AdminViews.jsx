'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase/client';
import { money } from '../lib/products';

const title = (k) => k.replaceAll('_', ' ');
const card = 'rounded-lg border border-line bg-card p-4';
const Badge = ({ v }) => <span className={`rounded-full border px-2 py-0.5 text-xs capitalize ${['paid', 'success', 'delivered'].includes(v) ? 'border-green-500 text-green-400' : ['failed', 'cancelled', 'review'].includes(v) ? 'border-red text-red' : 'border-line text-mute'}`}>{v}</span>;

export function Overview({ stats }) {
  const [more, setMore] = useState(null);
  useEffect(() => {
    const db = supabase();
    Promise.all([
      db.from('orders').select('id, status, payment_status, total_cents, created_at').order('created_at', { ascending: false }).limit(5),
      db.rpc('admin_variants'),
      db.from('inventory_log').select('id, reason, old_stock, new_stock, created_at').order('created_at', { ascending: false }).limit(5),
      db.from('products').select('id, name'),
    ]).then(([o, v, l, p]) => setMore(o.error || v.error || l.error || p.error ? { error: true } : {
      orders: o.data, log: l.data,
      low: v.data.filter((x) => x.stock !== null && x.stock <= x.low_at).map((x) => ({ ...x, name: p.data.find((y) => y.id === x.product_id)?.name })),
    })).catch(() => setMore({ error: true }));
  }, []);
  const months = Object.entries(stats.sales_by_month || {}).sort().slice(-12), top = Math.max(1, ...months.map(([, n]) => Number(n)));
  const list = (head, rows, line, none) => <section className={card}><h2 className="mb-2 text-xl">{head}</h2>{rows.length ? rows.map((r) => <div key={r.id} className="flex flex-wrap justify-between gap-2 border-t border-line py-2 text-sm">{line(r)}</div>) : <p className="text-sm text-mute">{none}</p>}</section>;
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{[['Verified revenue', money(Number(stats.verified_sales_usd))], ['Orders', stats.orders], ['Pending orders', stats.pending_orders], ['Paid orders', stats.paid_orders], ['Products', stats.products], ['Customers', stats.customers], ['Low stock', stats.low_stock_variants], ['Payments to review', stats.payments_needing_review]].map(([k, v]) => <div key={k} className={card}><p className="text-xs text-mute">{k}</p><p className="break-words text-2xl font-bold">{v}</p></div>)}</div>
    <section className={card}><h2 className="mb-2 text-xl">Revenue by month</h2>{months.length ? months.map(([m, n]) => <div key={m} className="flex items-center gap-2 py-1 text-sm"><span className="w-16 shrink-0">{m}</span><div className="flex-1"><div className="h-3 rounded bg-red" style={{ width: `${(Number(n) / top) * 100}%` }} /></div><span>{money(Number(n))}</span></div>) : <p className="text-sm text-mute">No verified payments yet.</p>}<p className="mt-2 text-xs text-mute">Verified payments only. Test-mode payments are included.</p></section>
    {!more ? <div className={`${card} h-32 animate-pulse`} role="status" aria-label="Loading" /> : more.error ? <p role="alert">Recent activity could not load.</p> : <div className="grid gap-4 xl:grid-cols-3">
      {list('Recent orders', more.orders, (o) => <><span>{o.id.slice(0, 8)}</span><span>{money(o.total_cents / 100)}</span><Badge v={o.payment_status} /></>, 'No orders yet.')}
      {list('Low stock', more.low, (v) => <><span>{[v.name, v.style, v.size].filter(Boolean).join(', ')}</span><b>{v.stock} left</b></>, 'Nothing is low.')}
      {list('Stock activity', more.log, (l) => <><span className="break-all">{l.reason}</span><span>{l.old_stock ?? 'new'} → {l.new_stock ?? 'untracked'}</span></>, 'No activity yet.')}
    </div>}
  </div>;
}

export function Summary({ row, label }) {
  const thumb = row.url || [...(row.product_images || [])].sort((a, b) => a.position - b.position)[0]?.url;
  const cents = row.total_cents ?? row.price_cents ?? row.amount_cents;
  const name = row.name || row.label || (row.product_id && label('product_id', row.product_id)) || row.reference || (row.id && `#${String(row.id).slice(0, 8)}`) || row.code;
  return <div className="flex gap-3">
    {thumb && <img src={thumb} alt="" className="h-16 w-16 shrink-0 rounded border border-line object-contain" />}
    <div className="min-w-0 flex-1">
      <p className="flex flex-wrap items-center gap-2 font-bold">{name}{cents != null && <span>{money(cents / 100)}</span>}{[row.status, row.payment_status].filter(Boolean).map((v, i) => <Badge key={i} v={v} />)}</p>
      <details><summary className="cursor-pointer py-1 text-mute">Details</summary>
        {Object.entries(row).filter(([k]) => !['product_images', 'url'].includes(k)).map(([k, v]) => <p key={k}><span className="text-mute">{title(k)}: </span>{Array.isArray(v) && typeof v[0] === 'object' ? v.map((x) => Object.values(x).join(' · ')).join('; ') : v && typeof v === 'object' ? Object.values(v).join(', ') : k.endsWith('_cents') && v != null ? money(v / 100) : label(k, v)}</p>)}
      </details>
    </div>
  </div>;
}
