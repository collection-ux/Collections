export function check(name, v, all) {
  const t = typeof v === 'string' ? v.trim() : v;
  if (name === 'remember') return '';
  if (name === 'terms') return v ? '' : 'Accept the terms to continue.';
  if (!t) return 'This field is required.';
  if (name === 'code' && !/^\d{6,10}$/.test(t)) return 'Enter the numbers from the email.';
  if (name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return 'Enter an email like name@example.com.';
  if (name === 'phone' && !/^\+?[\d\s()-]{7,20}$/.test(t)) return 'Enter 7 to 20 digits, with country code if outside your country.';
  if (name === 'newPassword' && !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(v)) return 'Use 8+ characters with upper and lower case letters and a number.';
  if (name === 'confirm' && v !== all.newPassword) return 'Passwords do not match.';
  return '';
}
