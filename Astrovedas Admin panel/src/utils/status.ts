import type { PillTone } from '../components/common/Pill';
import type { PoojaStatus, StoreOrderStatus } from '../types';

export const POOJA_TONE: Record<PoojaStatus, PillTone> = {
  New: 'brand',
  Contacted: 'warning',
  Scheduled: 'info',
  Completed: 'success',
  Refunded: 'muted',
};

export const STORE_TONE: Record<StoreOrderStatus, PillTone> = {
  'To ship': 'warning',
  Shipped: 'info',
  Delivered: 'success',
  Cancelled: 'muted',
};
