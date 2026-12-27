'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase/client';

import { Overview, Summary } from './AdminViews';

const IMAGE_BUCKET = 'product-images';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

// Every read and write is also enforced by database security rules.
const tabs = {
  overview: {},
  products: { select: '*, product_images(url, position)', fields: 'slug name description category_id:ref.categories price_cents:money available:bool is_public:bool featured:bool is_new:bool', add: true },
  categories: { fields: 'name', add: true },
  product_variants: { fields: 'product_id:ref.products size style stock:number low_at:number available:bool stock_change:number stock_note stop_tracking:bool', add: true, remove: true },
  product_images: { fields: 'product_id:ref.products position:number', add: true, remove: true },
  shipping_methods: { fields: 'code label price_cents:money countries:list active:bool', add: true, key: 'code' },
  orders: { fields: 'status:status', select: '*, order_items(name,size,style,quantity,unit_cents), order_notes(note,created_at)' },
  payments: { select: 'reference, order_id, user_id, provider, amount_cents, currency, status, channel:gateway->>channel, created_at, verified_at' },
  reservations: {},
  inventory_log: {},
  customers: {},
};
const box = 'w-full border border-line bg-card p-2';

function getManagedStoragePath(url) {
  try {
    const parsed = new URL(url);
    const project = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
    const prefix = `/storage/v1/object/public/${IMAGE_BUCKET}/`;
    if (parsed.origin !== project.origin || !parsed.pathname.startsWith(prefix)) return null;
    return decodeURIComponent(parsed.pathname.slice(prefix.length));
  } catch {
    return null;
  }
}

export default function Admin() {
  const [tab, setTab] = useState('overview'), [rows, setRows] = useState(null), [refs, setRefs] = useState({}), [edit, setEdit] = useState(null), [q, setQ] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false), [status, setStatus] = useState('');
  const [imageFile, setImageFile] = useState(null), [imagePreview, setImagePreview] = useState('');
  const cfg = tabs[tab], key = cfg.key || 'id';
  const fields = (cfg.fields || '').split(' ').filter(Boolean).map((f) => f.split(':'))
    .filter(([n]) => tab !== 'product_variants' || (edit?.fresh ? !['stock_change', 'stock_note', 'stop_tracking'].includes(n) : n !== 'stock'));

  useEffect(() => {
    if (!imageFile) { setImagePreview(''); return; }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const load = async (t = tab) => {
    const db = supabase();
    const res = t === 'overview' ? await db.rpc('admin_stats') : t === 'customers' ? await db.rpc('admin_customers') : t === 'product_variants' ? await db.rpc('admin_variants') : await db.from(t).select(tabs[t].select || '*').limit(500);
    const [c, p] = await Promise.all([db.from('categories').select('id,name'), db.from('products').select('id,name')]);
    if (res.error || c.error || p.error) return setMsg('Could not load. Refresh to retry.');
    setRefs({ categories: c.data, products: p.data });
    setRows(t === 'overview' ? [res.data] : res.data);
  };
  useEffect(() => { setRows(null); setEdit(null); setMsg(''); setQ(''); setStatus(''); setImageFile(null); load(tab).catch(() => setMsg('Could not load.')); }, [tab]);

  const run = async (query) => {
    setBusy(true);
    const { error } = await query;
    setMsg(error ? 'Not saved. Check the values; duplicates and disallowed changes are rejected.' : 'Saved.');
    if (!error) { setEdit(null); await load(); }
    setBusy(false);
  };

  const save = async (e) => {
    e.preventDefault();
    const db = supabase();
    if (tab === 'product_images' && edit.fresh) {
      if (!imageFile) return setMsg('Choose an image before saving.');
      if (!IMAGE_TYPES[imageFile.type]) return setMsg('Use a JPG, PNG, WebP, or AVIF image.');
      if (imageFile.size > MAX_IMAGE_BYTES) return setMsg('Image must be 5 MB or smaller.');
      if (!edit.product_id) return setMsg('Choose a product first.');

      setBusy(true);
      setMsg('Uploading image…');
      const extension = IMAGE_TYPES[imageFile.type];
      const path = `${edit.product_id}/${crypto.randomUUID()}.${extension}`;
      try {
        const uploaded = await db.storage.from(IMAGE_BUCKET).upload(path, imageFile, {
          cacheControl: '3600', upsert: false, contentType: imageFile.type,
        });
        if (uploaded.error) throw uploaded.error;
        const { data: publicData } = db.storage.from(IMAGE_BUCKET).getPublicUrl(path);
        let position;
        if (edit.position === '' || edit.position == null) {
          const latest = await db.from('product_images').select('position').eq('product_id', edit.product_id).order('position', { ascending: false }).limit(1).maybeSingle();
          if (latest.error) throw latest.error;
          position = (latest.data?.position ?? -1) + 1;
        } else {
          position = Number(edit.position);
        }
        const saved = await db.from('product_images').insert({ product_id: edit.product_id, url: publicData.publicUrl, position });
        if (saved.error) {
          await db.storage.from(IMAGE_BUCKET).remove([path]);
          throw saved.error;
        }
        setEdit(null);
        setImageFile(null);
        setMsg('Image uploaded and added to the product. Position 0 is the main image.');
        await load();
      } catch (error) {
        setMsg(`Image upload failed: ${error.message || 'Please try again.'}`);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (tab === 'orders') {
      const note = edit.note?.trim();
      return run((async () => {
        const a = await db.rpc('set_order_status', { target: edit.id, new_status: edit.status });
        if (edit.status !== edit.was && a.error) return a;
        return note ? db.from('order_notes').insert({ order_id: edit.id, note }) : {};
      })());
    }
    const row = Object.fromEntries(fields.map(([n, type]) => { const v = edit[n]; return [n, type === 'bool' ? !!v : type === 'money' ? Math.round(Number(v) * 100) : type === 'number' ? (v === '' || v == null ? null : Number(v)) : type === 'list' ? String(v || '').split(',').map((x) => x.trim()).filter(Boolean) : v ?? '']; }));
    if (row.low_at === null) delete row.low_at;
    if (tab === 'product_variants' && !edit.fresh) {
      const { stock_change, stock_note, stop_tracking, ...rest } = row;
      return run((async () => {
        const saved = await db.from(tab).update(rest).eq('id', edit.id);
        if (saved.error || (stock_change === null && !stop_tracking)) return saved;
        return db.rpc('admin_adjust_stock', { target: edit.id, delta: stock_change, note: stock_note, untrack: stop_tracking });
      })());
    }
    if (tab === 'products' && edit.fresh) return run((async () => {
      const made = await db.from('products').insert(row).select('id').single();
      return made.error ? made : db.from('product_variants').insert({ product_id: made.data.id });
    })());
    run(edit[key] && !edit.fresh ? db.from(tab).update(row).eq(key, edit[key]) : db.from(tab).insert(row));
  };

  const removeProductImage = async (row) => {
    if (!window.confirm('Permanently delete this image?')) return;
    setBusy(true);
    const db = supabase();
    try {
      const { error } = await db.from('product_images').delete().eq('id', row.id);
      if (error) throw error;
      const path = getManagedStoragePath(row.url);
      if (path) {
        const removed = await db.storage.from(IMAGE_BUCKET).remove([path]);
        if (removed.error) {
          setMsg('Image record deleted, but its storage file could not be removed. Check Storage permissions.');
          await load();
          return;
        }
      }
      setEdit(null);
      setMsg('Product image deleted.');
      await load();
    } catch (error) {
      setMsg(`Could not delete image: ${error.message || 'Please try again.'}`);
    } finally {
      setBusy(false);
    }
  };

  // Swaps through a temporary position because (product, position) is unique.
  const moveEarlier = async (row) => {
    const prev = rows.filter((r) => r.product_id === row.product_id && r.position < row.position).sort((a, b) => b.position - a.position)[0];
    if (!prev) return setMsg('This is already the main image.');
    setBusy(true);
    const set = (id, position) => supabase().from('product_images').update({ position }).eq('id', id);
    let failed = (await set(row.id, -1)).error;
    if (!failed) failed = (await set(prev.id, row.position)).error || (await set(row.id, prev.position)).error;
    setMsg(failed ? 'Reorder failed. Check the image positions.' : 'Order updated.');
    await load(); setBusy(false);
  };

  const blank = () => ({ fresh: true, ...Object.fromEntries(fields.map(([n, t]) => [n, t === 'bool' ? n === 'available' : ''])) });
  const label = (k, v) => k === 'product_id' ? refs.products?.find((p) => p.id === v)?.name : k === 'category_id' ? refs.categories?.find((c) => c.id === v)?.name : v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? '');
  const shown = (rows || []).filter((r) => !status || r.status === status).filter((r) => JSON.stringify(r).toLowerCase().includes(q.toLowerCase()) || label('product_id', r.product_id)?.toLowerCase().includes(q.toLowerCase()));

  const groups = { Store: ['overview', 'orders', 'customers', 'payments'], Catalogue: ['products', 'categories', 'product_images', 'product_variants'], Operations: ['reservations', 'inventory_log', 'shipping_methods'] };
  const names = { product_images: 'Product images', product_variants: 'Variants and stock', inventory_log: 'Inventory history', shipping_methods: 'Shipping' };
  const name = (t) => names[t] || t[0].toUpperCase() + t.slice(1);

  return <div className="mx-auto max-w-7xl px-4 py-6 lg:grid lg:grid-cols-[14rem_1fr] lg:gap-6">
    <button className="btn ghost mb-3 lg:hidden" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? 'Close menu' : `Menu: ${name(tab)}`}</button>
    <nav aria-label="Admin" className={`${menu ? 'block' : 'hidden'} mb-4 h-fit rounded-lg border border-line bg-panel p-3 lg:block`}>{Object.entries(groups).map(([g, list]) => <div key={g} className="mb-3"><p className="mb-1 text-xs uppercase text-mute">{g}</p>{list.map((t) => <button key={t} onClick={() => { setTab(t); setMenu(false); }} aria-current={t === tab ? 'page' : undefined} className={`block w-full rounded px-3 py-2 text-left ${t === tab ? 'bg-red font-bold' : 'hover:bg-card'}`}>{name(t)}</button>)}</div>)}<a className="block px-3 py-2 hover:underline" href="/admin/settings">Settings</a></nav>
    <div className="min-w-0"><h1 className="mb-4 text-3xl">{name(tab)}</h1>
    <p role="status">{msg}</p>
    {tab !== 'overview' && <input aria-label="Search and filter" placeholder="Search name, reference or status" value={q} onChange={(e) => setQ(e.target.value)} className={`${box} mb-3`} />}
    {tab === 'orders' && <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className={`${box} mb-3`}><option value="">All statuses</option>{['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map((s) => <option key={s}>{s}</option>)}</select>}
    {cfg.add && <button className="btn mb-3" onClick={() => { setEdit(blank()); setImageFile(null); }}>Add new</button>}
    {edit && !edit.drop && <form onSubmit={save} className="mb-6 space-y-3 border border-red p-4">
      {tab === 'product_images' && edit.fresh ? <>
        <label className="block text-sm">Product
          <select required className={box} value={edit.product_id || ''} onChange={(e) => setEdit({ ...edit, product_id: e.target.value })}>
            <option value="">Choose a product</option>{refs.products?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="block text-sm">Image file (JPG, PNG, WebP, or AVIF; max 5 MB)
          <input required type="file" accept="image/jpeg,image/png,image/webp,image/avif" className={`${box} file:mr-3`} onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
        </label>
        {imagePreview && <img src={imagePreview} alt="Selected product preview" className="h-40 w-40 rounded border border-line object-contain" />}
        <label className="block text-sm">Display position (leave blank to add at the end; 0 = main image)
          <input type="number" min="0" step="1" required className={box} value={edit.position ?? ''} onChange={(e) => setEdit({ ...edit, position: e.target.value })} />
        </label>
      </> : fields.map(([n, type]) => <label key={n} className="block text-sm">{type === 'money' ? 'price (USD)' : n.replaceAll('_', ' ')}
        {type === 'bool' ? <input type="checkbox" className="ml-2" checked={!!edit[n]} onChange={(e) => setEdit({ ...edit, [n]: e.target.checked })} />
          : type === 'status' || type?.startsWith('ref.') ? <select required className={box} value={edit[n] || ''} onChange={(e) => setEdit({ ...edit, [n]: e.target.value })}><option value="">Choose</option>{type === 'status' ? ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map((s) => <option key={s}>{s}</option>) : refs[type.slice(4)]?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
          : <input type={['number', 'money'].includes(type) ? 'number' : 'text'} min={n === 'stock_change' ? undefined : '0'} step={type === 'money' ? '0.01' : '1'} required={['slug', 'name', 'code', 'label', 'url', 'price_cents'].includes(n)} disabled={n === 'code' && !edit.fresh} className={box} value={edit[n] ?? ''} onChange={(e) => setEdit({ ...edit, [n]: e.target.value })} />}</label>)}
      {edit.url && <img src={edit.url} alt="Preview" className="w-32" />}
      {tab === 'orders' && <label className="block text-sm">Add internal note<input className={box} value={edit.note || ''} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></label>}
      <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button> <button type="button" className="underline" onClick={() => { setEdit(null); setImageFile(null); }}>Cancel</button>
    </form>}
    {!rows ? <div role="status" aria-label="Loading" className="h-40 animate-pulse rounded-lg bg-card" /> : tab === 'overview' ? rows[0] && <Overview stats={rows[0]} /> : !shown.length ? <p className="text-mute">Nothing here yet.</p> : shown.map((r, i) => <div key={r[key] || r.reference || i} className="mb-2 break-words rounded-lg border border-line bg-card p-3 text-sm">
      <Summary row={r} label={label} />
      {tab === 'product_images' && <button disabled={busy} className="mr-4 py-2 underline" onClick={() => moveEarlier(r)}>{r.position === 0 ? 'Main image' : 'Move earlier'}</button>}
      <div className="flex gap-4 underline">{cfg.fields && <button onClick={() => setEdit({ ...r, was: r.status, countries: r.countries?.join(', '), ...(r.price_cents != null && { price_cents: (r.price_cents / 100).toFixed(2) }) })}>Edit</button>}
        {cfg.remove && <button disabled={busy} onClick={() => edit?.drop === r.id ? (tab === 'product_images' ? removeProductImage(r) : run(supabase().from(tab).delete().eq('id', r.id))) : setEdit({ drop: r.id })}>{edit?.drop === r.id ? 'Confirm delete' : 'Delete'}</button>}</div>
    </div>)}
    </div></div>;
}
