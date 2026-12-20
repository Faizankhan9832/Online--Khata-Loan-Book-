export function formatMoney(amount: number): string {
  const n = Math.abs(amount);
  const hasDecimals = Math.round(n * 100) % 100 !== 0;
  return `Rs. ${n.toLocaleString('en-PK', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Today's date as YYYY-MM-DD in the user's local time zone. */
export function todayISO(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Convert a Pakistani phone number to international format for wa.me links.
 * 0332 5920281 -> 923325920281, +92 332 5920281 -> 923325920281
 */
export function toWhatsAppNumber(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = '92' + digits.slice(1);
  return digits;
}

export function buildReminderLink(opts: {
  phone: string;
  customerName: string;
  shopName: string;
  balance: number;
}): string {
  const message =
    `Assalam o Alaikum ${opts.customerName}, ${opts.shopName} ke khaate mein ` +
    `aap ka ${formatMoney(opts.balance)} baqaya hai. ` +
    `Meherbani farma kar ada kar dein. Shukriya.`;
  return `https://wa.me/${toWhatsAppNumber(opts.phone)}?text=${encodeURIComponent(message)}`;
}
