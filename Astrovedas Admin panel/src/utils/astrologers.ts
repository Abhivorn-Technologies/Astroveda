import type { AstrologerStatus } from '../types';

export const ASTRO_STATUS_TONE: Record<AstrologerStatus, 'success' | 'warning' | 'muted' | 'danger'> = {
  Online: 'success',
  'In session': 'warning',
  Offline: 'muted',
  Paused: 'danger',
};

/** 320 → "5h 20m"; 0 → "0h · not online". */
export function formatHours(minutes: number): string {
  if (minutes === 0) return '0h · not online';
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}
