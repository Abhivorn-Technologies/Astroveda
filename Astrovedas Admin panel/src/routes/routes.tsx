import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

type Page = LazyExoticComponent<ComponentType>;

export interface RouteDef {
  path: string;
  page: Page;
  /** Figma frame this route implements, or "code" for screens built because Figma had none. */
  source: string;
  title: string;
}

const p = (loader: () => Promise<{ default: ComponentType }>) => lazy(loader);

export const authRoutes: RouteDef[] = [
  { path: '/login', page: p(() => import('../pages/auth/LoginPage')), source: 'A00 Admin login', title: 'Sign in' },
  { path: '/forgot-password', page: p(() => import('../pages/auth/ForgotPasswordPage')), source: 'A00a Forgot password', title: 'Forgot password' },
  { path: '/verify-code', page: p(() => import('../pages/auth/VerifyCodePage')), source: 'A00d Verify code', title: 'Verify code' },
  { path: '/reset-password', page: p(() => import('../pages/auth/ResetPasswordPage')), source: 'A00b Reset password', title: 'Reset password' },
  { path: '/password-updated', page: p(() => import('../pages/auth/PasswordUpdatedPage')), source: 'A00c Password updated', title: 'Password updated' },
];

export const appRoutes: RouteDef[] = [
  { path: '/', page: p(() => import('../pages/dashboard/DashboardPage')), source: 'A01 Dashboard', title: 'Dashboard' },
  { path: '/live-sessions', page: p(() => import('../pages/sessions/LiveSessionsPage')), source: 'A02 Live sessions', title: 'Live sessions' },
  { path: '/live-sessions/history', page: p(() => import('../pages/sessions/SessionHistoryPage')), source: 'A28 Session history', title: 'Session history' },
  { path: '/users', page: p(() => import('../pages/users/UsersPage')), source: 'A03 Users', title: 'Users' },
  { path: '/users/:id', page: p(() => import('../pages/users/UserDetailPage')), source: 'A04 User detail', title: 'User' },
  { path: '/astrologers', page: p(() => import('../pages/astrologers/AstrologersPage')), source: 'A05 Astrologers', title: 'Astrologers' },
  { path: '/astrologers/new', page: p(() => import('../pages/astrologers/AstrologerFormPage')), source: 'A06 Add astrologer · A06a Add custom skill', title: 'Add astrologer' },
  { path: '/astrologers/:id', page: p(() => import('../pages/astrologers/AstrologerDetailPage')), source: 'A07 Astrologer detail', title: 'Astrologer' },
  { path: '/astrologers/:id/edit', page: p(() => import('../pages/astrologers/AstrologerFormPage')), source: 'code (edit mode of A06)', title: 'Edit astrologer' },
  { path: '/approvals', page: p(() => import('../pages/approvals/ApprovalsPage')), source: 'A08 · A08 menu · A08b · A08c · A08d', title: 'Approvals' },
  { path: '/settlements', page: p(() => import('../pages/settlements/SettlementsPage')), source: 'A09 Settlements · A10 Mark settled', title: 'Settlements' },
  { path: '/settlements/history', page: p(() => import('../pages/settlements/SettlementHistoryPage')), source: 'A31 Settlement history', title: 'Settlement history' },
  { path: '/payments', page: p(() => import('../pages/payments/WalletPaymentsPage')), source: 'A11 Wallet & payments', title: 'Wallet & payments' },
  { path: '/premium', page: p(() => import('../pages/premium/PremiumPage')), source: 'A12 Premium & referrals', title: 'Premium & referrals' },
  { path: '/categories', page: p(() => import('../pages/categories/CategoriesPage')), source: 'A13 Categories & pricing', title: 'Categories & pricing' },
  { path: '/categories/new', page: p(() => import('../pages/categories/CategoryFormPage')), source: 'code (add mode of A30)', title: 'Add category' },
  { path: '/categories/:id/edit', page: p(() => import('../pages/categories/CategoryFormPage')), source: 'A30 Add / edit category', title: 'Edit category' },
  { path: '/remedies', page: p(() => import('../pages/remedies/RemediesPage')), source: 'A14 Remedies', title: 'Remedies' },
  { path: '/remedies/suggested', page: p(() => import('../pages/remedies/SuggestedRemediesPage')), source: 'A42 Suggested remedies', title: 'Suggested remedies' },
  { path: '/remedies/orders', page: p(() => import('../pages/remedies/RemedyOrdersPage')), source: 'A43 Remedy orders', title: 'Remedy orders' },
  { path: '/remedies/new', page: p(() => import('../pages/remedies/RemedyFormPage')), source: 'code (add mode of A41)', title: 'Add pooja' },
  { path: '/remedies/:id/edit', page: p(() => import('../pages/remedies/RemedyFormPage')), source: 'A41 Add / edit remedy', title: 'Edit pooja' },
  { path: '/pooja-orders', page: p(() => import('../pages/pooja/PoojaOrdersPage')), source: 'A15 Pooja orders', title: 'Pooja orders' },
  { path: '/pooja-orders/pandits', page: p(() => import('../pages/pooja/PanditsPage')), source: 'A27 Pandits', title: 'Pandits' },
  { path: '/pooja-orders/:id', page: p(() => import('../pages/pooja/PoojaOrderDetailPage')), source: 'A15a Pooja order detail · A15b Cancel & refund', title: 'Pooja order' },
  { path: '/store/orders', page: p(() => import('../pages/store/StoreOrdersPage')), source: 'A16 Store orders', title: 'Store orders' },
  { path: '/store/orders/:id', page: p(() => import('../pages/store/OrderDetailPage')), source: 'A24 Order detail', title: 'Order' },
  { path: '/store/products', page: p(() => import('../pages/store/StoreProductsPage')), source: 'A22 Store products', title: 'Store products' },
  { path: '/store/products/new', page: p(() => import('../pages/store/ProductFormPage')), source: 'code (add mode of A23)', title: 'Add product' },
  { path: '/store/products/:id/edit', page: p(() => import('../pages/store/ProductFormPage')), source: 'A23 Add / edit product', title: 'Edit product' },
  { path: '/offers', page: p(() => import('../pages/offers/OffersPage')), source: 'A38 Offers & coupons', title: 'Offers & coupons' },
  { path: '/content/videos', page: p(() => import('../pages/content/UserVideosPage')), source: 'A17 Videos', title: 'Content' },
  { path: '/content/partner-videos', page: p(() => import('../pages/content/PartnerVideosPage')), source: 'A33 Partner app videos', title: 'Content' },
  { path: '/content/banners', page: p(() => import('../pages/content/HomeBannersPage')), source: 'A32 Home banners', title: 'Content' },
  { path: '/content/horoscope', page: p(() => import('../pages/content/HoroscopePage')), source: 'A34 Horoscope', title: 'Content' },
  { path: '/content/upload', page: p(() => import('../pages/content/UploadVideoPage')), source: 'A40 Upload video · A40a User app', title: 'Upload video' },
  { path: '/content/videos/:id/edit', page: p(() => import('../pages/content/UploadVideoPage')), source: 'code (edit mode of A40)', title: 'Edit video' },
  { path: '/notices', page: p(() => import('../pages/notices/NoticesPage')), source: 'A18 Notices', title: 'Notices' },
  { path: '/notices/push', page: p(() => import('../pages/notices/PushPage')), source: 'A37 Push to users', title: 'Notices & push' },
  { path: '/support', page: p(() => import('../pages/support/SupportPage')), source: 'A20 Support', title: 'Support' },
  { path: '/settings', page: p(() => import('../pages/settings/SettingsPage')), source: 'A21 Settings', title: 'Settings' },
];
