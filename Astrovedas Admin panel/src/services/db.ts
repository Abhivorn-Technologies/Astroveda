import type {
  AdminProfile,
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
  NoticeAck,
  NumberChangeRequest,
  Pandit,
  PoojaOrder,
  PremiumSubscription,
  Product,
  PushNotification,
  Remedy,
  RemedyOrder,
  RemedySuggestion,
  SessionRecord,
  Settlement,
  SettlementHistoryRow,
  StoreOrder,
  SupportIssue,
  Transaction,
  UserConsultation,
  Video,
} from '../types';
import { createStore } from '../utils/store';

export const db = {
  liveSessions: createStore<LiveSession[]>([]),
  sessionHistory: createStore<SessionRecord[]>([]),
  users: createStore<AppUser[]>([]),
  astrologers: createStore<Astrologer[]>([]),
  numberChanges: createStore<NumberChangeRequest[]>([]),
  deletions: createStore<DeletionRequest[]>([]),
  bankChanges: createStore<BankChangeRequest[]>([]),
  settlements: createStore<Settlement[]>([]),
  settlementHistory: createStore<SettlementHistoryRow[]>([]),
  transactions: createStore<Transaction[]>([]),
  premium: createStore<PremiumSubscription[]>([]),
  premiumPlans: createStore({ yearly: 500, monthly: 149, discount: 5, commission: 25 }),
  categories: createStore<Category[]>([]),
  freeChat: createStore({ minutes: 2, timesPerUser: 1, showOnHome: true }),
  remedies: createStore<Remedy[]>([]),
  remedySuggestions: createStore<RemedySuggestion[]>([]),
  remedyOrders: createStore<RemedyOrder[]>([]),
  poojaOrders: createStore<PoojaOrder[]>([]),
  pandits: createStore<Pandit[]>([]),
  storeOrders: createStore<StoreOrder[]>([]),
  products: createStore<Product[]>([]),
  offers: createStore<AstrologerOffer[]>([]),
  coupons: createStore<Coupon[]>([]),
  videos: createStore<Video[]>([]),
  banners: createStore<Banner[]>([]),
  horoscope: createStore<HoroscopeEntry[]>([]),
  notices: createStore<Notice[]>([]),
  noticeAcks: createStore<NoticeAck[]>([]),
  pushes: createStore<PushNotification[]>([]),
  support: createStore<SupportIssue[]>([]),
  admin: createStore<AdminProfile>({
    name: 'Admin',
    email: '',
    mobileMasked: '',
    passwordChanged: '',
  }),
};

export const topReferrers: Array<{
  name: string;
  referralId: string;
  referred: number;
  subscribed: number;
  commission: number;
}> = [];
export const userConsultations: UserConsultation[] = [];
export const userRemedies: Record<
  string,
  Array<{
    remedy: string;
    sub: string;
    by: string;
    price: string;
    status: 'New' | 'Ordered' | 'Accepted' | 'Declined';
    commission: string;
  }>
> = {};
