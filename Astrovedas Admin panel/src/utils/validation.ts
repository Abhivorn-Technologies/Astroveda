export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/** Indian mobile: +91 followed by 10 digits (spaces allowed). */
export const isIndianMobile = (v: string) => /^(\+91)?[6-9]\d{9}$/.test(v.replace(/\s+/g, ''));

export const isPAN = (v: string) => /^[A-Z]{5}\d{4}[A-Z]$/.test(v.trim().toUpperCase());

export const isIFSC = (v: string) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v.trim().toUpperCase());

export function passwordRules(pw: string, old?: string) {
  return {
    length: pw.length >= 8,
    number: /\d/.test(pw),
    capital: /[A-Z]/.test(pw),
    notOld: old === undefined ? true : pw.length > 0 && pw !== old,
  };
}

export type Errors<T extends string> = Partial<Record<T, string>>;

/** "9849022715" → "+91 98490 22715" */
export function formatMobile(v: string): string {
  const digits = v.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  if (digits.length !== 10) return v.trim();
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

const IFSC_BANKS: Record<string, string> = {
  HDFC: 'HDFC Bank',
  ICIC: 'ICICI Bank',
  SBIN: 'State Bank of India',
  UTIB: 'Axis Bank',
  CNRB: 'Canara Bank',
  KKBK: 'Kotak Mahindra Bank',
  PUNB: 'Punjab National Bank',
};

/** Mock IFSC lookup. A real integration would call an IFSC directory API. */
export function lookupIFSC(v: string): string | null {
  const code = v.trim().toUpperCase();
  if (!isIFSC(code)) return null;
  if (code === 'HDFC0001234') return 'HDFC Bank · Kondapur, Hyderabad';
  return IFSC_BANKS[code.slice(0, 4)] ?? 'Bank found';
}
