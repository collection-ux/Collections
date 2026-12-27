import { createHash, timingSafeEqual } from 'node:crypto';
const digest = (v) => createHash('sha256').update(v).digest();
// Flutterwave v3 sends your dashboard "secret hash" in the verif-hash header. It is not a signature
// of the body, so the webhook body is never trusted: every payment is re-verified with the API.
export function validWebhook(headers, secret) {
  const given = headers.get('verif-hash');
  return !!secret && !!given && timingSafeEqual(digest(given), digest(secret));
}
