'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Search, User, Heart, ShoppingBag, Menu, X } from 'lucide-react';
import { useStore } from './StoreProvider';
import { Buy, useGo } from './ProductCard';
import Art from './Art';
import { CartView, WishView } from './Drawer';

const nav = [['Home','home'],['Shop','All'],['Clothing','Clothing'],['Shoes','Shoes'],['Concert Cards','Concert Cards'],['Collectibles','Collectibles'],['Accessories','Accessories']];
const info = {
  About: 'An independently operated store. Not affiliated with or endorsed by Eminem or his representatives.',
  Contact: 'Contact details will be added before launch.', FAQs: 'Collectible cards are not tickets and give no access or benefits.',
  Shipping: 'Shipping regions, costs and times are not yet set.', Returns: 'Returns policy to be written before launch.',
  Privacy: 'Privacy policy to be written before launch.', Terms: 'Terms and conditions to be written before launch.',
  Social: 'Social media accounts are not yet linked.', Account: 'Sign-in arrives with the backend stage.',
};

export default function Shell({ children }) {
  const { panel, setPanel, count, products, failed } = useStore();
  const [menu, setMenu] = useState(false), [find, setFind] = useState(null);
  const router = useRouter(), route = useGo(), path = usePathname();
  useEffect(() => { setMenu(false); }, [path]);
  useEffect(() => {
    if (!panel) return;
    const key = (e) => e.key === 'Escape' && setPanel(null);
    document.body.style.overflow = 'hidden'; addEventListener('keydown', key);
    return () => { document.body.style.overflow = ''; removeEventListener('keydown', key); };
  }, [panel]);
  const go = (to) => { setMenu(false); route(to); };
  return <div id="home">
    <header className="sticky top-0 z-20 border-b border-line bg-ink/95">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
        <button className="lg:hidden" onClick={() => setMenu(!menu)} aria-label="Menu" aria-expanded={menu}><Menu /></button>
        <button onClick={() => go('home')} className="mr-auto text-lg font-bold">EMINEM <span className="block text-xs text-red">COLLECTION</span></button>
        <nav className={`${menu ? 'flex' : 'hidden'} order-last w-full flex-col gap-3 text-sm lg:order-none lg:mr-auto lg:flex lg:w-auto lg:flex-row`}>{nav.map(([label, to]) => <button key={label} onClick={() => go(to)} className="text-left hover:text-red">{label}</button>)}</nav>
        <button aria-label="Search" aria-expanded={find !== null} onClick={() => setFind(find === null ? '' : null)}><Search size={20} /></button>
        {[['Account', User], ['Wishlist', Heart], ['Cart', ShoppingBag]].map(([n, Icon]) => <button key={n} aria-label={n} onClick={() => n === 'Account' ? router.push('/account') : setPanel(n)} className="flex gap-1"><Icon size={20} />{n === 'Cart' && <span>{count}</span>}</button>)}
      </div>
      {find !== null && <form className="mx-auto flex max-w-7xl gap-2 px-4 pb-3" onSubmit={(e) => { e.preventDefault(); setPanel(null); setFind(null); router.push(`/shop?q=${encodeURIComponent(find.trim())}`); }}>
        <input autoFocus aria-label="Search the store" placeholder="Search the store" value={find} onChange={(e) => setFind(e.target.value)} className="flex-1 border border-line bg-card p-2" /><button className="btn">Search</button></form>}
    </header>
    <main>{!/^\/($|shop|product|checkout)/.test(path) ? children : failed ? <p className="wrap" role="alert">The store could not load. Please refresh.</p> : !products.length ? <p className="wrap">No products yet.</p> : children}</main>
    <footer className="border-t border-line bg-panel"><div className="wrap">
      <p className="text-xl font-bold">EMINEM COLLECTION</p>
      <div className="my-5 flex flex-wrap gap-4 text-sm">{Object.keys(info).filter((k) => !['Account', 'Social'].includes(k)).map((k) => <button key={k} onClick={() => { setPanel(null); router.push(`/info/${k.toLowerCase()}`); }}>{k}</button>)}<button onClick={() => go('All')}>Shop</button></div>
      <p className="text-xs text-mute">Independently operated. Not affiliated with or endorsed by Eminem. © {new Date().getFullYear()} EMINEM COLLECTION.</p>
    </div></footer>
    {panel && <div className="fixed inset-0 z-30 flex justify-end bg-black/70" onClick={() => setPanel(null)}>
      <div role="dialog" aria-modal="true" className="h-full w-full max-w-md overflow-y-auto bg-panel p-6" onClick={(e) => e.stopPropagation()}>
        <button autoFocus aria-label="Close" className="ml-auto block" onClick={() => setPanel(null)}><X /></button>
        {panel.item ? <div key={panel.item.id}><Art item={panel.item} /><h2 className="my-3 text-3xl">{panel.item.name}</h2><Buy item={panel.item} move={panel.move} /></div>
          : <><h2 className="mb-4 text-3xl">{panel}</h2>{panel === 'Cart' ? <CartView /> : panel === 'Wishlist' ? <WishView /> : <p className="text-mute">{info[panel]}</p>}</>}
      </div>
    </div>}
  </div>;
}
