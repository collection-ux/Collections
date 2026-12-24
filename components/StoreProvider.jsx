'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase/client';
import { addLine, setQty, cleanCart } from '../lib/cart';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

// Browser storage for now. Swap these effects for Supabase later.
export default function StoreProvider({ children, catalog }) {
  const { products, categories, failed } = catalog;
  const loaded = useRef('');
  const [cart, setCart] = useState([]), [wish, setWish] = useState([]), [panel, setPanel] = useState(null), [ready, setReady] = useState(false);
  const [user, setUser] = useState(null), [syncError, setSyncError] = useState('');
  const queue = useRef(Promise.resolve());
  // Guests use browser storage. Signed-in customers use the database.
  useEffect(() => {
    if (failed || !products.length) return;
    let guest = { cart: [], wish: [] };
    try { guest = { ...guest, ...JSON.parse(localStorage.getItem('ec-store') || '{}') }; } catch {}
    const slugs = (ids) => [...new Set(ids)].filter((id) => products.some((p) => p.id === id));
    (async () => {
      const db = supabase(), u = db ? (await db.auth.getUser()).data.user : null;
      let lines = cleanCart(guest.cart, products), saved = slugs(guest.wish || []);
      if (lines.length < (guest.cart || []).length) setSyncError('Some items are no longer available and were removed from your cart.');
      if (u) {
        const [c, w] = await Promise.all([db.from('cart_items').select('quantity, product_variants(size, style, products(slug))'), db.from('wishlist_items').select('products(slug)')]);
        if (c.error || w.error) return setSyncError('Your saved cart could not be loaded. Refresh to try again.');
        const stored = c.data.filter((r) => r.product_variants?.products).map((r) => ({ id: r.product_variants.products.slug, size: r.product_variants.size, variant: r.product_variants.style, qty: r.quantity }));
        const merged = cleanCart([...stored, ...lines], products);
        if (stored.some((s) => !merged.some((m) => m.id === s.id && m.size === s.size && m.variant === s.variant))) setSyncError('An unavailable item was removed from your saved cart.');
        const changed = lines.length || (guest.wish || []).length || stored.length !== merged.length;
        lines = merged;
        saved = slugs([...w.data.map((r) => r.products?.slug), ...saved]);
        const { error } = changed ? await db.rpc('save_shopping', { lines, wish: saved }) : {};
        if (error) return setSyncError('Your cart could not be saved. Refresh to try again.');
        try { localStorage.removeItem('ec-store'); } catch {}
      }
      loaded.current = JSON.stringify([lines, saved]);
      setUser(u); setCart(lines); setWish(saved); setReady(true);
    })().catch(() => setSyncError('Your cart could not be loaded. Refresh to try again.'));
  }, []);
  useEffect(() => {
    if (!ready || loaded.current === JSON.stringify([cart, wish])) return;
    loaded.current = '';
    if (!user) { try { localStorage.setItem('ec-store', JSON.stringify({ cart, wish })); } catch {} return; }
    queue.current = queue.current.then(async () => {
      const { error } = await supabase().rpc('save_shopping', { lines: cart, wish });
      setSyncError(error ? 'Your latest change was not saved. Please try again.' : '');
    }).catch(() => setSyncError('Your latest change was not saved.'));
  }, [cart, wish]);
  const value = {
    products, categories, failed,
    cart, wish, panel, setPanel, ready, user, syncError, saved: () => queue.current, clear: () => setCart([]),
    count: cart.reduce((n, l) => n + l.qty, 0),
    like: (id) => ready && setWish((w) => w.includes(id) ? w.filter((x) => x !== id) : [...w, id]),
    open: (item, move) => setPanel({ item, move }),
    add: (item, opts) => { if (!ready) return; setCart((c) => addLine(c, item, opts)); setPanel('Cart'); },
    qty: (key, n) => setCart((c) => setQty(c, key, n)),
  };
  return <Ctx.Provider value={value}>{syncError && <p role="alert" className="bg-red p-2 text-center">{syncError}</p>}{children}</Ctx.Provider>;
}
