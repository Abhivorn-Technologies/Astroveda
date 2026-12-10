import type {
  AppUser,
  Astrologer,
  AstrologerOffer,
  BankChangeRequest,
  Banner,
  Category,
  Coupon,
  DeletionRequest,
  HoroscopeEntry,
  LiveSession,
  Notice,
  NumberChangeRequest,
  Pandit,
  PoojaOrder,
  PremiumSubscription,
  Product,
  PushNotification,
  Remedy,
  SessionRecord,
  Settlement,
  SettlementHistoryRow,
  StoreOrder,
  SupportIssue,
  Transaction,
  Video,
} from '../types';
import { createStore } from '../utils/store';
import { db } from './db';
import { http } from './http';

export interface HydrationState {
  status: 'idle' | 'loading' | 'ready';
  progress: number;
  message: string;
}

const DEFAULT_MESSAGE = 'Checking live sessions and pending approvals';

export const hydrationStore = createStore<HydrationState>({
  status: 'idle',
  progress: 0,
  message: DEFAULT_MESSAGE,
});

interface PaginatedDto<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

const fmtDate = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const fmtShortDate = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const mapUser = (u: Record<string, any>): AppUser => ({
  id: String(u.id),
  name: u.full_name || 'User',
  mobile: u.phone || '—',
  gender: u.gender === 'female' ? 'Female' : u.gender === 'other' ? 'Other' : 'Male',
  dob: u.birth_date || '—',
  tob: u.birth_time_unknown ? 'Unknown' : u.birth_time || '—',
  city: u.birth_place || '—',
  state: '',
  joined: fmtDate(u.created_at),
  wallet: 0,
  sessions: 0,
  premium: 'Free',
  status: u.is_blocked ? 'Blocked' : u.is_onboarded ? 'Active' : 'New',
  language: u.language === 'te' ? 'Telugu' : 'English',
  signupMethod: 'OTP',
  freeChatUsed: u.free_chat_used ? 'Used' : 'Available',
});

const mapAstrologer = (a: Record<string, any>): Astrologer => ({
  id: String(a.id),
  name: a.name,
  displayName: a.name,
  mobile: a.phone,
  email: a.email || '',
  skills: Array.isArray(a.specialities) ? a.specialities : [],
  categories: Array.isArray(a.specialities) ? a.specialities : [],
  rate: Number(a.rate_per_minute ?? 20),
  status: !a.is_active ? 'Paused' : a.is_busy ? 'In session' : a.is_online ? 'Online' : 'Offline',
  hoursToday: 0,
  avg7: 0,
  lastActive: fmtShortDate(a.created_at),
  decEarnings: 0,
  alert: null,
  experience: Number(a.experience_years ?? 0),
  gender: a.gender === 'Female' || a.gender === 'Other' ? a.gender : 'Male',
  city: a.city || '',
  about: a.bio || '',
  referralId: a.referral_code || '—',
  joined: fmtDate(a.created_at),
  remedyCommission: a.remedy_commission !== null && a.remedy_commission !== undefined ? Number(a.remedy_commission) : undefined,
  bank: a.bank || '—',
  pan: a.pan || undefined,
  aadhaarLast4: a.aadhaar_last4 || undefined,
  accountHolder: a.account_holder || undefined,
  accountNumber: a.account_number || undefined,
  ifsc: a.ifsc || undefined,
  accountType: a.account_type === 'Current' ? 'Current' : 'Savings',
  rating: Number(a.rating_avg ?? 5),
  reviews: Number(a.review_count ?? 0),
});

const mapLiveSession = (s: Record<string, any>): LiveSession => {
  const mins = Math.floor(Number(s.duration_seconds ?? 0) / 60);
  const secs = Number(s.duration_seconds ?? 0) % 60;
  return {
    id: String(s.id),
    astrologerId: s.astrologer_id ? String(s.astrologer_id) : '—',
    astrologerName: s.astrologer_name || 'Unassigned',
    clientName: s.user_name || 'User',
    clientMobile: s.user_phone || '—',
    mode: s.mode === 'call' ? 'Call' : 'Chat',
    topic: s.category_name || s.consultation_type || 'General',
    category: s.category_name || 'General',
    running: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    walletLeft: 0,
    rate: Number(s.rate_per_minute ?? 0),
    billing:
      s.consultation_type === 'free_chat'
        ? 'Free'
        : s.consultation_type === 'category'
          ? 'Category'
          : undefined,
  };
};

const mapSessionHistory = (s: Record<string, any>): SessionRecord => {
  const statusMap: Record<string, SessionRecord['endReason']> = {
    completed: 'Time up',
    cancelled: 'Ended by admin',
    dropped_early: 'Call dropped',
    no_answer: 'Missed',
  };
  return {
    id: String(s.id),
    userName: s.user_name || 'User',
    userId: String(s.user_id),
    astrologerName: s.astrologer_name || 'Unassigned',
    astrologerId: s.astrologer_id ? String(s.astrologer_id) : '—',
    mode: s.mode === 'call' ? 'Call' : 'Chat',
    type:
      s.consultation_type === 'free_chat'
        ? 'Free chat'
        : s.consultation_type === 'category'
          ? 'Category'
          : 'Per-minute',
    minutes: Math.max(1, Math.round(Number(s.duration_seconds ?? 0) / 60)),
    amount: Number(s.amount_charged ?? 0),
    endReason: statusMap[s.status] || 'Ended by user',
    refundable: Number(s.amount_charged ?? 0) > 0 && !s.is_refunded,
    refunded: Boolean(s.is_refunded),
    date: String(s.requested_at || '').slice(0, 10),
  };
};

const mapCategory = (c: Record<string, any>): Category => {
  const topics = Array.isArray(c.topics) ? c.topics : [];
  return {
    id: String(c.id),
    name: c.name,
    shortLine: c.description || '',
    headline: c.name,
    explore: [topics[0] || '', topics[1] || '', topics[2] || ''],
    disclaimer: c.disclaimer || '',
    modes: ['Chat', 'Call'],
    duration: Math.round(Number(c.duration_seconds ?? 360) / 60),
    price: Number(c.price ?? 200),
    premiumPrice: Math.round(Number(c.price ?? 200) * 0.95),
    astrologers: 0,
    booked: 0,
    visible: Boolean(c.is_active),
  };
};

const mapPoojaToRemedy = (p: Record<string, any>): Remedy => ({
  id: String(p.id),
  name: p.name,
  sub: p.category || 'Puja & Homam',
  mode: 'Both',
  duration: `${p.duration_minutes ?? 60} mins`,
  price: Number(p.online_price ?? 1100),
  commission: 0,
  ordered: Number(p.booking_count ?? 0),
  visible: Boolean(p.is_active),
  planet: p.category || 'General',
  helpsWith: Array.isArray(p.benefits) ? p.benefits.join(', ') : '',
  description: p.description || '',
  howToUse: Array.isArray(p.preparation_checklist) ? p.preparation_checklist.join(' · ') : '',
});

const mapPoojaBooking = (b: Record<string, any>): PoojaOrder => {
  let status: PoojaOrder['status'] = 'New';
  if (b.payment_status === 'refunded' || b.status === 'cancelled') status = 'Refunded';
  else if (b.status === 'completed') status = 'Completed';
  else if (b.assigned_pandit_name || b.meeting_url || b.booking_date) status = 'Scheduled';
  else if (b.visit_status === 'on_the_way' || b.visit_status === 'started') status = 'Contacted';

  return {
    id: String(b.id),
    placedLabel: fmtShortDate(b.created_at),
    placedAt: fmtDate(b.created_at),
    userName: b.participant_name || 'User',
    mobile: b.participant_mobile || '—',
    pooja: b.pooja_name || b.booking_number || 'Pooja',
    source: 'User app',
    suggestedBy: null,
    paid: Number(b.total_amount ?? 0),
    payment: `${b.payment_method || 'UPI'} · ${b.payment_status || 'paid'}`,
    status,
    statusLabel: status,
    modeLabel: b.mode ? (b.mode === 'online' ? 'Online · live video' : 'Offline · home') : 'Pending',
    timeLabel: b.booking_date ? `${b.booking_date} ${b.slot_time || ''}`.trim() : 'Unscheduled',
    mode: b.mode === 'online' ? 'Online' : b.mode === 'offline' ? 'Offline' : null,
    city: b.city || '—',
    address: b.address || '—',
    gotra: b.gotra || '—',
    note: b.landmark || '',
    commission: 0,
    suggestedIn: '—',
    calls: [],
    scheduleDate: b.booking_date || undefined,
    scheduleTime: b.slot_time || undefined,
    pandit: b.assigned_pandit_name || undefined,
  };
};

const mapProduct = (p: Record<string, any>): Product => ({
  id: String(p.id),
  name: p.name,
  sub: p.sku || '',
  category: p.category || 'Store',
  variants: (Array.isArray(p.variants) && p.variants.length > 0 ? p.variants : ['Standard']).map(
    (v: string) => ({
      size: v,
      mrp: Number(p.mrp ?? 0),
      price: Number(p.selling_price ?? 0),
      stock: Number(p.stock ?? 0),
    }),
  ),
  bestseller: Boolean(p.is_bestseller),
  visible: Boolean(p.is_active),
  benefits: Array.isArray(p.benefits) ? p.benefits.join(', ') : '',
  description: p.description || '',
  delivery: '3–5 business days',
  sankalp: false,
});

const mapOrder = (o: Record<string, any>): StoreOrder => {
  const statusMap: Record<string, StoreOrder['status']> = {
    placed: 'To ship',
    confirmed: 'To ship',
    preparing: 'To ship',
    shipped: 'Shipped',
    in_transit: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    returned: 'Cancelled',
  };
  const items = Array.isArray(o.items) ? o.items : [];
  const addr = o.shipping_address || {};
  return {
    id: String(o.id),
    userName: addr.name || 'Customer',
    userId: String(o.user_id || ''),
    item: items[0]?.product_name || o.order_number || 'Order',
    itemSub: items.length > 1 ? `+${items.length - 1} more` : items[0]?.variant || '',
    suggestedBy: null,
    commission: null,
    amount: Number(o.total_amount ?? 0),
    paidOn: fmtShortDate(o.created_at),
    status: statusMap[o.status] || 'To ship',
    items: items.map((it: Record<string, any>) => ({
      name: it.product_name || 'Item',
      sub: it.sku || '',
      variant: it.variant || 'Standard',
      qty: Number(it.quantity ?? 1),
      amount: Number(it.line_total ?? it.unit_price ?? 0),
    })),
    mobile: addr.mobile || '—',
    address: [addr.address, addr.city, addr.state, addr.pin_code].filter(Boolean).join(', ') || '—',
    payment: `${o.payment_method || 'UPI'} · ${o.payment_status || 'paid'}`,
    placed: fmtDate(o.created_at),
    courier: o.courier_name || undefined,
    tracking: o.tracking_number || undefined,
  };
};

const mapCoupon = (c: Record<string, any>): Coupon => ({
  code: c.code,
  usedOn: 'Store',
  off: c.discount_type === 'percent' ? `${c.discount_value}%` : `₹${c.discount_value}`,
  minOrder: Number(c.min_order_amount ?? 0),
  used: 0,
  limit: null,
  validTill: c.expires_at ? fmtDate(c.expires_at) : 'No expiry',
  live: Boolean(c.is_active),
});

const mapVideo = (v: Record<string, any>): Video => {
  const mins = Math.floor(Number(v.duration_seconds ?? 0) / 60);
  const secs = Number(v.duration_seconds ?? 0) % 60;
  return {
    id: String(v.id),
    title: v.title_en,
    by: 'ASTROVEDAS',
    topic: v.category || 'General',
    length: `${mins}:${String(secs).padStart(2, '0')}`,
    views: null,
    access: v.is_premium ? 'Premium' : 'Free',
    status: v.is_active ? 'Live' : 'Draft',
    app: 'User',
    description: v.description_en || '',
    added: fmtShortDate(v.created_at),
    order: 1,
  };
};

const mapBanner = (b: Record<string, any>): Banner => ({
  id: String(b.id),
  title: b.title,
  sub: b.subtitle || '',
  opens: b.deep_link || 'Home',
  shows: `Order #${b.display_order ?? 0}`,
  live: Boolean(b.is_active),
});

const mapTransaction = (t: Record<string, any>): Transaction => ({
  id: String(t.id),
  userName: t.user_name || 'User',
  userId: String(t.user_id),
  type:
    t.txn_type === 'recharge'
      ? 'Recharges'
      : t.txn_type === 'consultation'
        ? 'Consultations'
        : 'Orders & pooja',
  description: t.description || t.txn_type,
  method: t.gateway_payment_id ? 'Razorpay' : 'Wallet',
  amount: `${t.direction === 'credit' ? '+' : '-'}₹${Number(t.amount ?? 0).toLocaleString('en-IN')}`,
  walletAfter: `₹${Number(t.balance_after ?? 0).toLocaleString('en-IN')}`,
  time: fmtShortDate(t.created_at),
  status: t.status === 'failed' ? 'Failed' : t.status === 'success' ? 'Successful' : 'Completed',
});

const mapSubscription = (s: Record<string, any>): PremiumSubscription => ({
  userName: s.user_name || 'User',
  userId: String(s.user_id),
  plan: s.plan_name || s.billing_cycle || 'Premium',
  amount: Number(s.plan_price ?? 0),
  date: fmtShortDate(s.created_at),
  referralId: s.referral_code_used || null,
  referrer: s.referrer_name || null,
  commission: null,
  status: s.status === 'active' ? 'Active' : 'Ended',
});

const mapTicket = (t: Record<string, any>): SupportIssue => ({
  id: String(t.id),
  fromName: t.user_name || t.ticket_number || 'User',
  fromId: String(t.user_id || t.ticket_number || ''),
  fromKind: 'user',
  problem: t.subject || 'Support ticket',
  context: t.category || 'General',
  via: 'App',
  received: fmtShortDate(t.created_at),
  status: t.status === 'resolved' || t.status === 'closed' ? 'Resolved' : t.status === 'in_progress' ? 'In progress' : 'Open',
});

let hydrated = false;

function messageForProgress(pct: number): string {
  if (pct < 30) return 'Loading users and astrologer profiles';
  if (pct < 70) return DEFAULT_MESSAGE;
  if (pct < 95) return 'Syncing orders, settlements and catalogue';
  return 'Preparing your dashboard…';
}

export async function hydrateAllStores(force = false): Promise<void> {
  if (hydrated && !force) return;
  hydrated = true;

  hydrationStore.set(() => ({
    status: 'loading',
    progress: 8,
    message: 'Loading users and astrologer profiles',
  }));

  const requests = [
    http.get<PaginatedDto<Record<string, any>>>('/api/v1/admin/users?page=1&page_size=100'),
    http.get<PaginatedDto<Record<string, any>>>('/api/v1/admin/astrologers?page=1&page_size=100'),
    http.get<Record<string, any>[]>('/api/v1/admin/sessions/live'),
    http.get<Record<string, any>[]>('/api/v1/admin/sessions/history'),
    http.get<Record<string, any>[]>('/api/v1/admin/categories'),
    http.get<Record<string, any>[]>('/api/v1/admin/poojas'),
    http.get<PaginatedDto<Record<string, any>>>('/api/v1/admin/pooja-bookings?page=1&page_size=100'),
    http.get<PaginatedDto<Record<string, any>>>('/api/v1/admin/products?page=1&page_size=100'),
    http.get<PaginatedDto<Record<string, any>>>('/api/v1/admin/orders?page=1&page_size=100'),
    http.get<Record<string, any>[]>('/api/v1/admin/coupons'),
    http.get<Record<string, any>[]>('/api/v1/admin/videos'),
    http.get<Record<string, any>[]>('/api/v1/admin/banners'),
    http.get<Record<string, any>[]>('/api/v1/admin/transactions'),
    http.get<Record<string, any>[]>('/api/v1/admin/subscriptions'),
    http.get<{ items?: Record<string, any>[] }>('/api/v1/admin/support/tickets?page=1&page_size=100'),
    http.get<{ number_changes: NumberChangeRequest[]; deletions: DeletionRequest[]; bank_changes: BankChangeRequest[] }>('/api/v1/admin/approvals'),
    http.get<{ pending: Settlement[]; history: SettlementHistoryRow[] }>('/api/v1/admin/settlements'),
    http.get<Pandit[]>('/api/v1/admin/pandits'),
    http.get<AstrologerOffer[]>('/api/v1/admin/offers'),
    http.get<HoroscopeEntry[]>('/api/v1/admin/horoscope'),
    http.get<Notice[]>('/api/v1/admin/notices'),
    http.get<PushNotification[]>('/api/v1/admin/push-notifications'),
    http.get<Record<string, any>[]>('/api/v1/admin/subscription-plans'),
  ];

  let settled = 0;
  const total = requests.length;
  const tracked = requests.map((req) =>
    req.finally(() => {
      settled += 1;
      const pct = Math.min(96, Math.max(8, Math.round((settled / total) * 96)));
      hydrationStore.set(() => ({
        status: 'loading',
        progress: pct,
        message: messageForProgress(pct),
      }));
    }),
  );

  const results = await Promise.allSettled(tracked);

  const val = <T>(idx: number): T | null => {
    const r = results[idx];
    return r && r.status === 'fulfilled' ? (r.value as T) : null;
  };

  const usersRes = val<PaginatedDto<Record<string, any>>>(0);
  if (usersRes) db.users.set(() => usersRes.items.map(mapUser));

  const astrosRes = val<PaginatedDto<Record<string, any>>>(1);
  if (astrosRes) db.astrologers.set(() => astrosRes.items.map(mapAstrologer));

  const liveRes = val<Record<string, any>[]>(2);
  if (liveRes) db.liveSessions.set(() => liveRes.map(mapLiveSession));

  const histRes = val<Record<string, any>[]>(3);
  if (histRes) db.sessionHistory.set(() => histRes.map(mapSessionHistory));

  const catsRes = val<Record<string, any>[]>(4);
  if (catsRes) db.categories.set(() => catsRes.map(mapCategory));

  const poojasRes = val<Record<string, any>[]>(5);
  if (poojasRes) db.remedies.set(() => poojasRes.map(mapPoojaToRemedy));

  const bookingsRes = val<PaginatedDto<Record<string, any>>>(6);
  if (bookingsRes) db.poojaOrders.set(() => bookingsRes.items.map(mapPoojaBooking));

  const prodsRes = val<PaginatedDto<Record<string, any>>>(7);
  if (prodsRes) db.products.set(() => prodsRes.items.map(mapProduct));

  const ordersRes = val<PaginatedDto<Record<string, any>>>(8);
  if (ordersRes) db.storeOrders.set(() => ordersRes.items.map(mapOrder));

  const couponsRes = val<Record<string, any>[]>(9);
  if (couponsRes) db.coupons.set(() => couponsRes.map(mapCoupon));

  const videosRes = val<Record<string, any>[]>(10);
  if (videosRes) db.videos.set(() => videosRes.map(mapVideo));

  const bannersRes = val<Record<string, any>[]>(11);
  if (bannersRes) db.banners.set(() => bannersRes.map(mapBanner));

  const txnsRes = val<Record<string, any>[]>(12);
  if (txnsRes) db.transactions.set(() => txnsRes.map(mapTransaction));

  const subsRes = val<Record<string, any>[]>(13);
  if (subsRes) db.premium.set(() => subsRes.map(mapSubscription));

  const ticketsRes = val<{ items?: Record<string, any>[] }>(14);
  if (ticketsRes?.items) db.support.set(() => ticketsRes.items!.map(mapTicket));

  const approvalsRes = val<{ number_changes: NumberChangeRequest[]; deletions: DeletionRequest[]; bank_changes: BankChangeRequest[] }>(15);
  if (approvalsRes) {
    db.numberChanges.set(() => approvalsRes.number_changes || []);
    db.deletions.set(() => approvalsRes.deletions || []);
    db.bankChanges.set(() => approvalsRes.bank_changes || []);
  }

  const settlementsRes = val<{ pending: Settlement[]; history: SettlementHistoryRow[] }>(16);
  if (settlementsRes) {
    db.settlements.set(() => settlementsRes.pending || []);
    db.settlementHistory.set(() => settlementsRes.history || []);
  }

  const panditsRes = val<Pandit[]>(17);
  if (panditsRes && panditsRes.length > 0) db.pandits.set(() => panditsRes);

  const offersRes = val<AstrologerOffer[]>(18);
  if (offersRes && offersRes.length > 0) db.offers.set(() => offersRes);

  const horoscopeRes = val<HoroscopeEntry[]>(19);
  if (horoscopeRes && horoscopeRes.length > 0) db.horoscope.set(() => horoscopeRes);

  const noticesRes = val<Notice[]>(20);
  if (noticesRes) db.notices.set(() => noticesRes);

  const pushesRes = val<PushNotification[]>(21);
  if (pushesRes) db.pushes.set(() => pushesRes);

  const plansRes = val<Record<string, any>[]>(22);
  if (plansRes && plansRes.length > 0) {
    const monthly = plansRes.find((p) => p.billing_cycle === 'monthly');
    const yearly = plansRes.find((p) => p.billing_cycle === 'yearly');
    db.premiumPlans.set((prev) => ({
      yearly: yearly ? Number(yearly.price) : prev.yearly,
      monthly: monthly ? Number(monthly.price) : prev.monthly,
      discount: yearly ? Number(yearly.category_discount_percent) : monthly ? Number(monthly.category_discount_percent) : prev.discount,
      commission: yearly ? Number(yearly.referral_commission_percent) : monthly ? Number(monthly.referral_commission_percent) : prev.commission,
    }));
  }

  hydrationStore.set(() => ({
    status: 'ready',
    progress: 100,
    message: 'Dashboard ready',
  }));
}

export function resetHydration(): void {
  hydrated = false;
  hydrationStore.set(() => ({
    status: 'idle',
    progress: 0,
    message: DEFAULT_MESSAGE,
  }));
}
