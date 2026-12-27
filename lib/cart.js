const clamp = (n) => Math.min(99, Math.max(1, n));
export function addLine(cart, item, { size = '', variant = '', qty = 1 } = {}) {
  const ok = (list, v) => list.length ? list.includes(v) : v === '';
  if (!item?.available || (item.skus?.length && !item.skus.includes(`${size}|${variant}`)) || !ok(item.sizes, size) || !ok(item.variants, variant) || !Number.isInteger(qty) || qty < 1) return cart;
  const key = [item.id, size, variant].join('|');
  return cart.some((l) => l.key === key)
    ? cart.map((l) => l.key === key ? { ...l, qty: clamp(l.qty + qty) } : l)
    : [...cart, { key, id: item.id, size, variant, qty: clamp(qty) }];
}
export const setQty = (cart, key, n) => !Number.isInteger(n) ? cart : n < 1 ? cart.filter((l) => l.key !== key) : cart.map((l) => l.key === key ? { ...l, qty: clamp(n) } : l);
// Rebuilds saved carts so invalid options, quantities and duplicates are dropped.
export const cleanCart = (cart, products) => Array.isArray(cart) ? cart.reduce((out, l) => addLine(out, products.find((p) => p.id === l?.id), l || {}), []) : [];
// Display estimate only. The server must recalculate prices before any payment.
export const totals = (cart, products) => ({ subtotal: cart.reduce((t, l) => t + products.find((p) => p.id === l.id).price * l.qty, 0) });
