// Small display helpers used across the app.

const kesFormatter = new Intl.NumberFormat('en-KE', {
  style: 'currency',
  currency: 'KES',
  maximumFractionDigits: 0,
});

/** 1500 -> "Ksh 1,500" */
export function formatKES(amount) {
  return kesFormatter.format(Number(amount) || 0).replace('KES', 'Ksh').replace(/ /g, ' ');
}

/** ISO string -> "8 Dec 2026, 14:05" */
export function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('en-KE', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

/** ISO string -> "8 Dec 2026" */
export function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "254712345678" -> "0712 345 678" (friendlier for Kenyan users) */
export function formatPhone(phone) {
  if (!phone) return '';
  const local = String(phone).replace(/^254/, '0');
  return local.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3');
}

/** "Wanjiku Kamau" -> "WK" for avatars */
export function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

/** Schedule -> "Every Mon, Thu" or "Monthly on the 1st" */
export function describeFrequency(s) {
  if (s.frequency === 'weekly') return `Every ${s.weekdays.join(', ')}`;
  const n = s.day_of_month;
  const suffix = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th';
  return `Monthly on the ${n}${suffix}`;
}

/** Date -> "2026-12-08" in the user's own time zone.
 *  (toISOString() uses UTC, which in Kenya (UTC+3) gives yesterday's date
 *  between midnight and 3 am.) */
export function toLocalISODate(date = new Date()) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
