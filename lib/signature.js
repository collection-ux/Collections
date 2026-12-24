import { createHmac, timingSafeEqual } from 'node:crypto';
const same = (expected, hex) => /^[0-9a-f]{128}$/.test(hex || '') && timingSafeEqual(expected, Buffer.from(hex, 'hex'));
// Supports Paystack-Signature (whsec_) and x-paystack-signature (secret key).
export function validSignature(raw, headers, key, whsec, now = Date.now() / 1000) {
  const signed = headers.get('paystack-signature');
  if (whsec && signed) {
    const parts = signed.split(',').map((p) => p.trim()), t = parts.find((p) => p.startsWith('t='))?.slice(2);
    if (!t || !(Math.abs(now - Number(t)) <= 300)) return false;
    const expected = createHmac('sha512', whsec).update(`${t}.${raw}`).digest();
    return parts.some((p) => p.startsWith('v1=') && same(expected, p.split(':')[1]));
  }
  return !!key && same(createHmac('sha512', key).update(raw).digest(), headers.get('x-paystack-signature'));
}
