export type BadgeKey = 'live' | 'approvals' | 'pooja' | 'store' | 'support';

export interface NavItem {
  label: string;
  to: string;
  /** Path prefixes that keep this item active (nested screens). */
  match: string[];
  badge?: BadgeKey;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Sidebar structure exactly as in the Figma component "Admin / Sidebar". */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'OVERVIEW',
    items: [
      { label: 'Dashboard', to: '/', match: ['/'] },
      { label: 'Live sessions', to: '/live-sessions', match: ['/live-sessions'], badge: 'live' },
    ],
  },
  {
    label: 'PEOPLE',
    items: [
      { label: 'Users', to: '/users', match: ['/users'] },
      { label: 'Astrologers', to: '/astrologers', match: ['/astrologers'] },
      { label: 'Approvals', to: '/approvals', match: ['/approvals'], badge: 'approvals' },
    ],
  },
  {
    label: 'MONEY',
    items: [
      { label: 'Settlements', to: '/settlements', match: ['/settlements'] },
      { label: 'Wallet & payments', to: '/payments', match: ['/payments'] },
      { label: 'Premium & referrals', to: '/premium', match: ['/premium'] },
    ],
  },
  {
    label: 'CATALOGUE',
    items: [
      { label: 'Categories & pricing', to: '/categories', match: ['/categories'] },
      { label: 'Remedies', to: '/remedies', match: ['/remedies'] },
      { label: 'Pooja orders', to: '/pooja-orders', match: ['/pooja-orders'], badge: 'pooja' },
      { label: 'Store', to: '/store/orders', match: ['/store'], badge: 'store' },
      { label: 'Offers & coupons', to: '/offers', match: ['/offers'] },
    ],
  },
  {
    label: 'ENGAGE',
    items: [
      { label: 'Content & videos', to: '/content/videos', match: ['/content'] },
      { label: 'Notices', to: '/notices', match: ['/notices'] },
      { label: 'Support', to: '/support', match: ['/support'], badge: 'support' },
    ],
  },
  {
    label: 'SYSTEM',
    items: [{ label: 'Settings', to: '/settings', match: ['/settings'] }],
  },
];
