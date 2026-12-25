'use client';
import { useState } from 'react';
import { money } from '../lib/products';
import { useStore } from './StoreProvider';
import Card, { useGo } from './ProductCard';
import Art from './Art';

const clothing = ['T-Shirts','Hoodies','Sweatshirts'];
const Section = ({ title, items }) => !!items.length && <section className="wrap"><h2 className="mb-6 text-4xl">{title}</h2><div className="grid4">{items.map((i) => <Card key={i.id} item={i} />)}</div></section>;

export default function Home() {
  const s = useStore(), go = useGo(), { products, categories } = s;
  const vip = products.find((p) => p.category === 'Concert Cards') || products[0];
  const [email, setEmail] = useState(''), [note, setNote] = useState('');
  const subscribe = (e) => { e.preventDefault(); setNote(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Email looks valid. Email sign-up is not available yet.' : 'Enter a valid email, like name@example.com.'); };
  return <>
      <section className="bg-[radial-gradient(circle_at_80%_30%,#D7192D55,transparent_55%)]">
        <div className="wrap grid items-center gap-8 !py-20 md:grid-cols-[3fr_2fr]">
          <div>
            <h1 className="text-5xl leading-tight sm:text-7xl">The legacy.<br />The style.<br />The collection.</h1>
            <p className="my-6 max-w-md text-mute">Discover a curated collection of music-inspired fashion, footwear and collectibles.</p>
            <div className="flex flex-wrap gap-3"><button className="btn" onClick={() => go('All')}>SHOP COLLECTION</button><a className="btn ghost" href="#featured">EXPLORE PRODUCTS</a></div>
          </div>
          <Art item={products.find((p) => p.category === 'Hoodies') || products[0]} />
        </div>
      </section>
      <section className="wrap"><h2 className="mb-6 text-4xl">Shop by category</h2>
        <div className="grid4">{categories.filter((c) => products.some((p) => p.category === c)).map((c) => <button key={c} onClick={() => go(c)} className="group overflow-hidden border border-line bg-card hover:border-red"><Art item={products.find((p) => p.category === c)} /><h3 className="p-3 text-xl">{c}</h3></button>)}</div>
      </section>
      <section className="border-y border-red bg-panel"><div className="wrap grid items-center gap-8 md:grid-cols-2">
        <div className="group overflow-hidden"><Art item={vip} /></div>
        <div><h2 className="text-5xl">{vip.name}</h2><p className="my-4 text-mute">{vip.description}</p><p className="mb-4 text-3xl">From {money(vip.price)}</p>
          <div className="flex gap-3"><button className="btn ghost" onClick={() => s.open(vip)}>View product</button><button className="btn" onClick={() => vip.sizes.length || vip.variants.length ? s.open(vip) : s.add(vip)}>Add to cart</button></div></div>
      </div></section>
      <div id="featured"><Section title="Featured products" items={products.filter((p) => p.featured)} /></div>
      <Section title="New arrivals" items={products.filter((p) => p.isNew)} />
      <Section title="Clothing collection" items={products.filter((p) => clothing.includes(p.category))} />
      <Section title="Footwear collection" items={products.filter((p) => p.category === 'Shoes')} />
      <Section title="Accessories collection" items={products.filter((p) => ['Accessories','Caps','Masks'].includes(p.category))} />
      <section className="bg-red px-4 py-16 text-center"><h2 className="text-4xl">Collect the moment. Own the style.</h2><p className="my-4">Explore distinctive pieces from the Eminem Collection.</p><button className="btn !bg-ink" onClick={() => go('All')}>SHOP COLLECTION</button></section>
      <Section title="Best sellers" items={products.filter((p) => p.best)} />
      <section className="wrap text-center"><h2 className="text-4xl">Stay connected to the collection.</h2>
        <form noValidate onSubmit={subscribe} className="mt-5 flex flex-wrap justify-center gap-2"><input type="email" aria-label="Email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} className="border border-line bg-card p-3" /><button className="btn">Subscribe</button></form>
        <p role="status" className="mt-3 text-sm text-mute">{note}</p>
      </section>
    </>;
}
