'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useStore } from './StoreProvider';
import Card, { Buy } from './ProductCard';
import Art from './Art';

export default function ProductView({ id }) {
  const { products } = useStore();
  const item = products.find((p) => p.id === id);
  const [view, setView] = useState(0);
  if (!item) return <p className="wrap">Product not found.</p>;
  const views = item.images.length || 3;
  const related = [...products.filter((p) => p.id !== id)].sort((a, b) => (b.category === item.category) - (a.category === item.category)).slice(0, 4);
  return <div className="wrap">
    <Link href="/shop" className="text-sm text-mute">Back to shop</Link>
    <div className="mt-4 grid gap-8 md:grid-cols-2">
      <div><div className="border border-line"><Art item={item} view={view} /></div>
        <div className="mt-2 flex flex-wrap gap-2">{Array.from({ length: views }, (_, i) => <button key={i} aria-label={`Image ${i + 1}`} aria-pressed={view === i} onClick={() => setView(i)} className={`w-20 overflow-hidden border ${view === i ? 'border-red' : 'border-line'}`}><Art item={item} view={i} /></button>)}</div></div>
      <div><h1 className="mb-3 text-5xl">{item.name}</h1><Buy item={item} />
        <h2 className="mt-8 text-2xl">Product information</h2><dl className="text-mute">{Object.entries(item.details).map(([k, v]) => <div key={k}>{k}: {v}</div>)}</dl>
        <h2 className="mt-6 text-2xl">Shipping</h2><p className="text-mute">Methods and prices are shown at checkout. <Link className="underline" href="/info/shipping">Shipping policy</Link></p></div>
    </div>
    <h2 className="mb-4 mt-14 text-3xl">Related products</h2><div className="grid4">{related.map((p) => <Card key={p.id} item={p} />)}</div>
  </div>;
}
