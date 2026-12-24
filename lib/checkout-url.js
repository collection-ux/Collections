export function isCheckoutUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && (u.hostname === 'paystack.com' || u.hostname.endsWith('.paystack.com')) && !u.username && !u.password;
  } catch { return false; }
}
