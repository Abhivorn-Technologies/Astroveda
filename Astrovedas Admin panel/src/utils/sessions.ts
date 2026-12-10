import type { LiveSession } from '../types';
import { formatINR } from './format';

export function walletLabel(s: LiveSession): string {
  if (s.billing === 'Category') return 'Paid ₹200';
  if (s.billing === 'Free') return 'Free';
  return formatINR(s.walletLeft);
}

export function rateLabel(s: LiveSession): string {
  if (s.billing === 'Category') return '6 min';
  if (s.billing === 'Free') return '—';
  return `₹${s.rate}/min`;
}
