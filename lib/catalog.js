import { cache } from 'react';
import { diagnose } from './diagnose.js';
import { serverClient } from './supabase/server';
export const getCatalog = cache(async () => {
  try {
    const db = await serverClient();
    const [p, c] = await Promise.all([db.from('products').select('*, categories(name), product_images(url, position), product_variants(size, style, available, in_stock)').eq('is_public', true).order('slug'), db.from('categories').select('name').order('name')]);
    if (p.error || c.error) throw p.error || c.error;
    const uniq = (list) => [...new Set(list)].filter(Boolean), order = ['S', 'M', 'L', 'XL', 'XXL'];
    return { categories: c.data.map((x) => x.name), products: p.data.map((r) => ({
      id: r.slug, name: r.name, category: r.categories.name, price: r.price_cents / 100, description: r.description.startsWith('Demonstration item') ? '' : r.description,
      // Hide seed placeholders until the real values are entered in Admin.
      details: Object.fromEntries(Object.entries(r.details || {}).filter(([, v]) => v !== 'To be confirmed')),
      featured: r.featured, isNew: r.is_new, best: r.best,
      images: r.product_images.sort((a, b) => a.position - b.position).map((i) => i.url),
      sizes: uniq(r.product_variants.map((v) => v.size)).sort((a, b) => order.indexOf(a) - order.indexOf(b) || a.localeCompare(b)),
      variants: uniq(r.product_variants.map((v) => v.style)),
      skus: r.product_variants.filter((v) => v.available).map((v) => `${v.size}|${v.style}`),
      available: r.available && (
  r.product_variants.length === 0 ||
  r.product_variants.some((v) => v.available)
),
// Sold-out options stay valid in carts; the database enforces stock at order time.
outs: r.product_variants.filter((v) => !v.in_stock).map((v) => `${v.size}|${v.style}`),
soldOut: r.product_variants.length > 0 &&
  r.product_variants.every((v) => !v.in_stock),
    })) };
  } catch (error) {
    const reason = diagnose(error);
    console.error('Catalogue load failed:', reason, error?.code || '', error?.message || error);
    return { products: [], categories: [], failed: true, reason };
  }
});
