// Form validation helpers. Each returns an error message string, or '' if valid.
// The backend will validate again: frontend checks are for a good experience,
// not for security.

/**
 * Convert common Kenyan phone formats to 2547XXXXXXXX / 2541XXXXXXXX,
 * the format M-Pesa's STK Push expects. Returns null if it can't.
 */
export function normalizeKenyanPhone(input) {
  const digits = String(input || '').replace(/[\s\-()+]/g, '');
  let match = digits.match(/^0([71]\d{8})$/);
  if (match) return `254${match[1]}`;
  match = digits.match(/^254([71]\d{8})$/);
  if (match) return `254${match[1]}`;
  match = digits.match(/^([71]\d{8})$/);
  if (match) return `254${match[1]}`;
  return null;
}

export function validatePhone(value) {
  if (!value) return 'Phone number is required.';
  return normalizeKenyanPhone(value) ? '' : 'Enter a valid Safaricom-style number, e.g. 0712 345 678.';
}

export function validateEmail(value) {
  if (!value) return 'Email is required.';
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) ? '' : 'Enter a valid email address.';
}

export function validatePassword(value) {
  if (!value) return 'Password is required.';
  if (value.length < 8) return 'Use at least 8 characters.';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'Use both letters and numbers.';
  return '';
}

export function validateRequired(value, label = 'This field') {
  return String(value ?? '').trim() ? '' : `${label} is required.`;
}
