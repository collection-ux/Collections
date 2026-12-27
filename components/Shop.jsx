'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useStore } from './StoreProvider';
import Card from './ProductCard';

const clothing = ['T-Shirts','Hoodies','Sweatshirts'];
const prices = { any: [0, Infinity], 'Under $50': [0, 49.99], '$50 to $150': [50, 150], 'Over $150': [150.01, Infinity] };
const shows = { 'All products': () => true, Featured: (p) => p.featured, 'New arrivals': (p) => p.isNew, 'Best sellers': (p) => p.best };

export default function Shop({ initial = 'All', query = '' }) {
  const { products, categories } = useStore();
  const start = { q: query, cat: initial, price: 'any', show: 'All products', stock: false, sort: 'featured' };
  const [f, setF] = useState(start);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const [min, max] = prices[f.price];
  const list = products.filter((p) => (f.cat === 'All' || p.category === f.cat || (f.cat === 'Clothing' && clothing.includes(p.category)))
    && p.price >= min && p.price <= max && shows[f.show](p) && (!f.stock || p.available)
    && `${p.name} ${p.category}`.toLowerCase().includes(f.q.trim().toLowerCase()))
    .sort((a, b) => f.sort === 'low' ? a.price - b.price : f.sort === 'high' ? b.price - a.price : !!b.featured - !!a.featured);
  const select = (k, label, opts) => <select aria-label={label} value={f[k]} onChange={set(k)} className="border border-line bg-card p-3">{opts.map((o) => <option key={o} value={o}>{o === 'any' ? 'Any price' : o === 'All' ? 'All categories' : o}</option>)}</select>;
  return <section className="wrap"><h1 className="mb-2 text-5xl">{f.cat === 'All' ? 'Shop' : f.cat}</h1>
    <p className="mb-6 max-w-2xl text-mute">Music-inspired fashion, footwear and collectibles. Prices are in US dollars. See <Link className="underline" href="/info/shipping">shipping</Link> and <Link className="underline" href="/info/returns">returns</Link>.</p>
    <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Categories">{['All', 'Clothing', ...categories].map((c) => <button key={c} aria-pressed={f.cat === c} onClick={() => setF({ ...f, cat: c })} className={`border px-3 py-2 text-sm ${f.cat === c ? 'border-red bg-red' : 'border-line'}`}>{c}</button>)}</div>
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <input aria-label="Search products" placeholder="Search products" value={f.q} onChange={set('q')} className="border border-line bg-card p-3" />
      {select('price', 'Price', Object.keys(prices))}
      {select('show', 'Collection', Object.keys(shows))}
      <select aria-label="Sort" value={f.sort} onChange={set('sort')} className="border border-line bg-card p-3"><option value="featured">Featured first</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select>
      <label className="flex gap-2 p-3"><input type="checkbox" checked={f.stock} onChange={set('stock')} />In stock only</label>
      <button className="underline" onClick={() => setF({ ...start, cat: 'All' })}>Clear filters</button>
    </div>
    <p role="status" className="mb-4 text-sm text-mute">{list.length} products</p>
    {list.length ? <div className="grid4">{list.map((p) => <Card key={p.id} item={p} />)}</div> : <p>No products match. Clear the filters to see everything.</p>}
  </section>;
}
