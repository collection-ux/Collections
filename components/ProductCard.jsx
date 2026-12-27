'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { useStore } from './StoreProvider';
import { money } from '../lib/products';
import Art from './Art';

export function useGo() {
  const router = useRouter(), { setPanel } = useStore();
  return (to) => { setPanel(null); router.push(to === 'home' ? '/' : to === 'All' ? '/shop' : `/shop?category=${encodeURIComponent(to)}`); };
}

export function Buy({ item, move }) {
  const s = useStore();
  const [size, setSize] = useState(''), [variant, setVariant] = useState(''), [qty, setQty] = useState(1);
  const need = item.sizes.length && !size ? 'Select a size' : item.variants.length && !variant ? 'Select a style' : item.skus?.length && !item.skus.includes(`${size}|${variant}`) ? 'Unavailable' : item.outs?.includes(`${size}|${variant}`) ? 'Out of stock' : '', liked = s.wish.includes(item.id);
  const chip = (on) => `border px-3 py-2 ${on ? 'border-red bg-red' : 'border-line'}`;
  return <div className="space-y-4">
    <p className="text-2xl font-bold">{money(item.price)}</p>
    <p className="text-mute">{item.description}</p>
    <p className="text-sm">{item.category}. {item.available && !item.soldOut ? 'In stock' : 'Sold out'}</p>
    {[[item.variants, variant, setVariant, 'Style'], [item.sizes, size, setSize, 'Size']].map(([list, val, set, label]) => list.length > 0 && <fieldset key={label}><legend className="mb-2 text-sm">{label}</legend><div className="flex flex-wrap gap-2">{list.map((z) => <button key={z} aria-pressed={val === z} onClick={() => set(z)} className={chip(val === z)}>{z}</button>)}</div></fieldset>)}
    <div className="flex items-center gap-3"><button className={chip()} aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))}>-</button><span aria-live="polite">{qty}</span><button className={chip()} aria-label="Increase quantity" onClick={() => setQty(Math.min(99, qty + 1))}>+</button></div>
    <button className="btn w-full" disabled={!item.available || item.soldOut || !!need} onClick={() => { s.add(item, { size, variant, qty }); if (move) s.like(item.id); }}>{need || 'Add to cart'}</button>
    <button className="btn ghost w-full" aria-pressed={liked} onClick={() => s.like(item.id)}>{liked ? 'Remove from wishlist' : 'Add to wishlist'}</button>
  </div>;
}

export default function Card({ item }) {
  const s = useStore();
  const liked = s.wish.includes(item.id);
  return <article className="group border border-line bg-card transition hover:border-red">
    <div className="relative overflow-hidden">
      <button className="block w-full" onClick={() => s.open(item)} aria-label={`View ${item.name}`}><Art item={item} /></button>
      <button onClick={() => s.like(item.id)} aria-pressed={liked} aria-label={`Wishlist ${item.name}`} className="absolute right-2 top-2 bg-ink p-2"><Heart size={18} fill={liked ? '#D7192D' : 'none'} /></button>
    </div>
    <div className="p-3">
      <p className="text-xs text-mute">{item.category}{item.isNew && ', new'}</p>
      <h3 className="text-lg"><Link href={`/product/${item.id}`}>{item.name}</Link></h3>
      <p className="flex justify-between text-sm"><b>{money(item.price)}</b><span className="text-mute">{item.available && !item.soldOut ? 'In stock' : 'Sold out'}</span></p>
      <div className="mt-3 flex gap-2">
        <Link className="btn ghost flex-1 !px-2" href={`/product/${item.id}`} onClick={() => s.setPanel(null)}>View product</Link>
        <button className="btn flex-1 !px-2" disabled={!item.available || item.soldOut} onClick={() => item.sizes.length || item.variants.length ? s.open(item) : s.add(item)}>{item.sizes.length || item.variants.length ? 'Choose options' : 'Add to cart'}</button>
      </div>
    </div>
  </article>;
}
