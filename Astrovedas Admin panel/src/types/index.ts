export type Tone = 'brand' | 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'muted';

export type SessionMode = 'Chat' | 'Call';

export interface LiveSession {
  id: string;
  astrologerId: string;
  astrologerName: string;
  clientName: string;
  clientMobile: string;
  mode: SessionMode;
  topic: string;
  category: string;
  running: string;
  walletLeft: number;
  rate: number;
  /** Prepaid category session (₹200 / 6 min) or the free 2-minute chat. */
  billing?: 'Category' | 'Free';
}

export type SessionType = 'Free chat' | 'Category' | 'Per-minute';
export type EndReason = 'Balance over' | 'Time up' | 'Ended by user' | 'Call dropped' | 'Missed' | 'Ended by admin';

export interface SessionRecord {
  id: string;
  userName: string;
  userId: string;
  astrologerName: string;
  astrologerId: string;
  mode: SessionMode;
  type: SessionType;
  minutes: number;
  amount: number;
  endReason: EndReason;
  refundable?: boolean;
  refunded?: boolean;
  date: string;
}

export type UserStatus = 'Active' | 'New' | 'Blocked';

export interface UserConsultation {
  date: string;
  astrologer: string;
  sub: string;
  mode: SessionMode;
  topic: string;
  minutes: number;
  amount: string;
}

export interface AppUser {
  id: string;
  name: string;
  mobile: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  tob: string;
  city: string;
  state: string;
  joined: string;
  wallet: number;
  sessions: number;
  premium: 'Yearly' | 'Free';
  status: UserStatus;
  language: string;
  signupMethod: string;
  freeChatUsed: string;
}

export type AstrologerStatus = 'Online' | 'In session' | 'Offline' | 'Paused';

export interface Astrologer {
  id: string;
  name: string;
  displayName: string;
  mobile: string;
  email: string;
  skills: string[];
  categories: string[];
  rate: number;
  remedyCommission?: number;
  status: AstrologerStatus;
  hoursToday: number; // in minutes
  avg7: number; // hours
  lastActive: string;
  decEarnings: number;
  alert: string | null;
  experience: number;
  gender: 'Male' | 'Female' | 'Other';
  city: string;
  about: string;
  referralId: string;
  joined: string;
  bank: string;
  rating: number;
  reviews: number;
  pan?: string;
  aadhaarLast4?: string;
  accountHolder?: string;
  accountNumber?: string;
  ifsc?: string;
  accountType?: 'Savings' | 'Current';
}

export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export interface NumberChangeRequest {
  id: string;
  astrologerId: string;
  astrologerName: string;
  currentNumber: string;
  newNumber: string;
  reason: string;
  requested: string;
  status: ApprovalStatus;
  rejectReason?: string;
}

export interface DeletionRequest {
  id: string;
  astrologerId: string;
  astrologerName: string;
  mobile: string;
  joined: string;
  sessions: number;
  rating: number;
  requested: string;
  reason: string;
  closesOn: string;
  unsettled: number;
  lastSettlement: string;
  status: ApprovalStatus;
  rejectReason?: string;
}

export interface BankChangeRequest {
  id: string;
  astrologerId: string;
  astrologerName: string;
  currentBank: string;
  newBank: string;
  newBankDetail: string;
  nameMatches: boolean;
  requested: string;
  status: ApprovalStatus;
  rejectReason?: string;
}

export type SettlementStatus = 'Pending' | 'On hold' | 'Settled';

export interface Settlement {
  id: string;
  astrologerId: string;
  astrologerName: string;
  bank: string | null;
  bankHolder: string;
  minutes: number;
  consultations: number;
  remedy: number;
  referral: number;
  status: SettlementStatus;
  settledOn?: string;
  utr?: string;
  note?: string;
}

export interface SettlementHistoryRow {
  ref: string;
  astrologerId: string;
  astrologerName: string;
  month: string;
  earned: number;
  settled: number | null;
  settledOn: string | null;
  bank: string | null;
  utr: string | null;
  status: 'Paid' | 'Hold';
}

export type TxnType = 'Recharges' | 'Consultations' | 'Orders & pooja' | 'Premium';
export type TxnStatus = 'Successful' | 'Completed' | 'Failed' | 'Premium 5% off';

export interface Transaction {
  id: string;
  userName: string;
  userId: string;
  type: TxnType;
  description: string;
  method: string;
  amount: string;
  walletAfter: string;
  time: string;
  status: TxnStatus;
}

export interface PremiumSubscription {
  userName: string;
  userId: string;
  plan: string;
  amount: number;
  date: string;
  referralId: string | null;
  referrer: string | null;
  commission: number | null;
  status: 'Active' | 'Ended';
}

export interface Category {
  id: string;
  name: string;
  shortLine: string;
  headline: string;
  explore: [string, string, string];
  disclaimer: string;
  modes: SessionMode[];
  duration: number;
  price: number;
  premiumPrice: number | null;
  astrologers: number;
  booked: number;
  visible: boolean;
}

/** Remedies are poojas only: performed by our pandits online (live video) or at the user's home. */
export type RemedyMode = 'Online' | 'At home' | 'Both';

export interface Remedy {
  id: string;
  name: string;
  sub: string;
  mode: RemedyMode;
  /** e.g. "1.5 hours" */
  duration: string;
  price: number;
  premiumPrice?: number | null;
  commission: number;
  ordered: number;
  visible: boolean;
  planet: string;
  helpsWith: string;
  description: string;
  /** What the user can expect: calls, samagri, sankalp, video link. */
  howToUse: string;
}

export type SuggestionStatus = 'New' | 'Ordered' | 'Accepted' | 'Declined' | 'Expired';

export interface RemedySuggestion {
  id: string;
  suggested: string;
  astrologerName: string;
  astrologerId: string;
  clientName: string;
  clientId: string;
  remedy: string;
  price: string;
  status: SuggestionStatus;
  commission: string;
}

export interface RemedyOrder {
  ref: string;
  remedy: string;
  by: string;
  byId: string;
  user: string;
  userId: string;
  linkedOrder: string;
  orderStatus: string;
  commission: number;
  commissionStatus: 'Pending' | 'Credited' | 'Refunded';
  paid: number;
  suggestedIn: string;
  ordered: string;
  stepsDone: number;
}

export type PoojaStatus = 'New' | 'Contacted' | 'Scheduled' | 'Completed' | 'Refunded';

export interface CallLogEntry {
  time: string;
  result: string;
  note: string;
}

export interface PoojaOrder {
  id: string;
  placedLabel: string;
  placedAt: string;
  userName: string;
  mobile: string;
  pooja: string;
  source: string;
  suggestedBy: string | null;
  paid: number;
  payment: string;
  status: PoojaStatus;
  statusLabel: string;
  overdue?: boolean;
  modeLabel: string;
  timeLabel: string;
  mode: 'Online' | 'Offline' | null;
  city: string;
  address: string;
  gotra: string;
  note: string;
  commission: number;
  suggestedIn: string;
  calls: CallLogEntry[];
  scheduleDate?: string;
  scheduleTime?: string;
  pandit?: string;
  refundTo?: 'Original payment' | 'Wallet';
}

export interface Pandit {
  id: string;
  name: string;
  poojas: number;
  mobile: string;
  modes: 'Both' | 'Online' | 'Offline';
  city: string;
  active: boolean;
}

export type StoreOrderStatus = 'To ship' | 'Shipped' | 'Delivered' | 'Cancelled';

export interface StoreOrderItem {
  name: string;
  sub: string;
  variant: string;
  qty: number;
  amount: number;
}

export interface StoreOrder {
  id: string;
  userName: string;
  userId: string;
  item: string;
  itemSub: string;
  suggestedBy: string | null;
  commission: number | null;
  amount: number;
  paidOn: string;
  status: StoreOrderStatus;
  digital?: boolean;
  items: StoreOrderItem[];
  coupon?: { code: string; amount: number };
  mobile: string;
  address: string;
  payment: string;
  placed: string;
  createdAt?: string;
  courier?: string;
  tracking?: string;
}

export type ProductStatus = 'Live' | 'Out of stock' | 'Low stock' | 'Hidden';

export interface ProductVariant {
  size: string;
  mrp: number;
  price: number;
  stock: number;
}

export interface Product {
  id: string;
  name: string;
  sub: string;
  category: string;
  variants: ProductVariant[];
  bestseller: boolean;
  visible: boolean;
  benefits: string;
  description: string;
  delivery: string;
  sankalp: boolean;
  images?: string[];
}

export interface Video {
  id: string;
  title: string;
  by: string;
  topic: string;
  length: string;
  views: number | null;
  access: 'Premium' | 'Free';
  status: 'Live' | 'Draft';
  app: 'User' | 'Partner';
  description: string;
  added: string;
  order: number;
}

export interface Banner {
  id: string;
  title: string;
  sub: string;
  opens: string;
  shows: string;
  live: boolean;
}

export interface HoroscopeEntry {
  sign: string;
  done: boolean;
  text: string;
  colour: string;
  number: string;
  time: string;
  scores: { Love: number; Career: number; Health: number; Finance: number };
}

export type NoticeType = 'Action required' | 'Terms update' | 'Warning';

export interface Notice {
  id: string;
  subject: string;
  message: string;
  sentLabel: string;
  type: NoticeType;
  sentTo: string;
  read: number;
  total: number;
  dueDate?: string;
  acknowledge: boolean;
  target?: string;
  targetAstrologerId?: string;
  recipients?: NoticeAck[];
}

export interface NoticeAck {
  astrologerId: string;
  astrologerName: string;
  read: boolean;
  acknowledged: string | null;
}

export interface PushNotification {
  id: string;
  title: string;
  message: string;
  opens: string;
  audience: string;
  when: string;
  opened: string;
  status: 'Scheduled' | 'Sent' | 'Cancelled';
}

export interface AstrologerOffer {
  id: string;
  name: string;
  sub: string;
  who: string;
  value: string;
  dates: string;
  live: boolean;
}

export interface OffersSummary {
  astrologersUsingOffers: number;
  totalAstrologers: number;
  monthlyCouponDiscount: number;
  monthlyDiscountOrders: number;
  monthLabel: string;
}

export interface Coupon {
  id?: string;
  code: string;
  usedOn: 'Store' | 'Pooja' | 'Both';
  off: string;
  minOrder: number;
  used: number;
  limit: number | null;
  validTill: string;
  live: boolean;
}

export type IssueStatus = 'Open' | 'In progress' | 'Resolved';

export interface SupportIssue {
  id: string;
  fromName: string;
  fromId: string;
  fromKind: 'user' | 'partner';
  problem: string;
  context: string;
  via: string;
  received: string;
  status: IssueStatus;
  resolution?: string;
}

export interface AdminProfile {
  name: string;
  email: string;
  mobileMasked: string;
  passwordChanged: string;
}
