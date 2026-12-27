'use client';
import Link from 'next/link';
import { useStore } from './StoreProvider';
import { money } from '../lib/products';
import { totals } from '../lib/cart';
import Art from './Art';

const Name = ({ p }) => { const { setPanel } = useStore(); return <Link className="font-bold" href={`/product/${p.id}`} onClick={() => setPanel(null)}>{p.name}</Link>; };
const Empty = ({ text }) => { const { setPanel } = useStore(); return <><p className="mb-4 text-mute">{text}</p><Link className="btn" href="/shop" onClick={() => setPanel(null)}>Browse the shop</Link></>; };

export function CartView() {
  const { cart, qty, count, setPanel, products } = useStore();
  const find = (id) => products.find((p) => p.id === id);
  if (!cart.length) return <Empty text="Your cart is empty." />;
  const { subtotal } = totals(cart, products);
  return <>
    {cart.map((l) => { const p = find(l.id); return <div key={l.key} className="flex gap-3 border-b border-line py-3">
      <div className="w-20 shrink-0"><Art item={p} /></div>
      <div className="flex-1 text-sm"><Name p={p} /><p className="text-mute">{[l.variant, l.size].filter(Boolean).join(', ')}</p><p>{money(p.price)} each</p>
        <div className="mt-2 flex items-center gap-3"><button aria-label="Decrease quantity" className="border border-line px-3" onClick={() => qty(l.key, l.qty - 1)}>-</button>{l.qty}<button aria-label="Increase quantity" className="border border-line px-3" onClick={() => qty(l.key, l.qty + 1)}>+</button><button className="text-red" onClick={() => qty(l.key, 0)}>Remove</button></div></div>
      <b>{money(p.price * l.qty)}</b></div>; })}
    <dl className="my-4 grid grid-cols-2 gap-1 [&>dd]:text-right"><dt>Items</dt><dd>{count}</dd><dt>Subtotal</dt><dd>{money(subtotal)}</dd><dt>Shipping</dt><dd>To be confirmed</dd><dt className="font-bold">Estimated total</dt><dd className="font-bold">{money(subtotal)}</dd></dl>
    <p className="text-sm text-mute">Total excludes shipping. Payment is completed on Flutterwave.</p>
    <Link className="btn mt-4 w-full" href="/checkout" onClick={() => setPanel(null)}>Go to checkout</Link>
  </>;
}

export function WishView() {
  const { wish, like, add, open, products } = useStore();
  const find = (id) => products.find((p) => p.id === id);
  if (!wish.length) return <Empty text="No saved items. Tap the heart on a product to save it." />;
  return wish.map(find).filter(Boolean).map((p) => <div key={p.id} className="flex gap-3 border-b border-line py-3">
    <div className="w-20 shrink-0"><Art item={p} /></div>
    <div className="flex-1 text-sm"><Name p={p} /><p>{money(p.price)}</p>
      <div className="mt-2 flex gap-3"><button disabled={!p.available} onClick={() => { if (p.sizes.length || p.variants.length) open(p, true); else { add(p); like(p.id); } }}>{p.sizes.length || p.variants.length ? 'Choose options' : 'Move to cart'}</button><button className="text-red" onClick={() => like(p.id)}>Remove</button></div></div>
  </div>);
}
