/** Indian number grouping, e.g. 182400 → "1,82,400". */
export function formatNumber(value: number): string {
  return value.toLocaleString('en-IN');
}

/** Rupee amount, e.g. 4500 → "₹4,500". */
export function formatINR(value: number): string {
  const sign = value < 0 ? '− ' : '';
  return `${sign}₹${formatNumber(Math.abs(value))}`;
}

export function initial(name: string): string {
  const cleaned = name.replace(/^(Dr\.|Pt\.)\s+/i, '');
  return (cleaned.trim()[0] ?? name.trim()[0] ?? '?').toUpperCase();
}

/** Format a UUID into a short, readable Partner ID (e.g. "6693935a-..." → "AVP-669393"). */
export function formatPartnerId(id: string): string {
  if (!id || id.length <= 12) return id;
  return `AVP-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-07" → "07 Dec 2026" */
export function formatDate(iso: string, opts: { year?: boolean; pad?: boolean } = {}): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso || '—';
  const { year = true, pad = true } = opts;
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const day = pad ? String(d).padStart(2, '0') : String(d);
  return year ? `${day} ${MONTHS[m - 1]} ${y}` : `${day} ${MONTHS[m - 1]}`;
}

export function todayISO(): string {
  // The design's "today" is 7 Dec 2026; mock data is anchored to it.
  return '2026-12-07';
}

export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function includesText(haystack: Array<string | number | undefined>, needle: string): boolean {
  const q = needle.trim().toLowerCase();
  if (!q) return true;
  return haystack.some((h) => String(h ?? '').toLowerCase().includes(q));
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Next `count` days after the design's "today", e.g. "Sun, 14 Dec 2026". */
export function upcomingDays(count: number, startOffset = 1): string[] {
  const base = new Date(Date.UTC(2026, 11, 7));
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() + startOffset + i);
    return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  });
}

/** "5:00 AM" … "8:00 PM" in 30-minute steps. */
export function timeSlots(from = 5, to = 20): string[] {
  const out: string[] = [];
  for (let h = from; h <= to; h += 1) {
    for (const m of [0, 30]) {
      if (h === to && m) break;
      const hh = h % 12 === 0 ? 12 : h % 12;
      out.push(`${hh}:${m ? '30' : '00'} ${h < 12 ? 'AM' : 'PM'}`);
    }
  }
  return out;
}
