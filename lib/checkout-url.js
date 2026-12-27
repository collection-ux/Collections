// Live links are on flutterwave.com; test-mode links can be on dev-flutterwave.com.
const HOSTS = ['flutterwave.com', 'dev-flutterwave.com'];
export function isCheckoutUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && HOSTS.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`)) && !u.username && !u.password;
  } catch { return false; }
}
