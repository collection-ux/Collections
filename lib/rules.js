// Returns why payment must not start, or null.
export function payBlock(order, userId, payments = [], items = []) {
  if (!order || order.user_id !== userId) return 'Order not found.';
  if (order.payment_status !== 'unpaid' || order.status !== 'pending') return 'This order cannot be paid.';
  if (order.shipping_cents === null) return 'Shipping has not been priced.';
  if (!Number.isInteger(order.total_cents) || order.total_cents <= 0) return 'Invalid order total.';
  if (payments.some((p) => p.status === 'review' || p.status === 'success')) return 'A payment for this order is being checked. Do not pay again.';
  if (items.some((i) => i.product_variants?.stock != null && i.product_variants.stock < i.quantity)) return 'An item is out of stock.';
  return null;
}

export function payState(order) {
  const has = (s) => order.payments?.some((p) => p.status === s);
  if (order.payment_status === 'paid') return 'paid';
  if (has('review')) return 'review';
  if (has('pending')) return 'pending';
  if (has('abandoned')) return 'abandoned';
  return has('failed') ? 'failed' : 'unpaid';
}
