import type {
  Astrologer,
  AstrologerOffer,
  Banner,
  CallLogEntry,
  Category,
  Coupon,
  HoroscopeEntry,
  Notice,
  NoticeAck,
  Pandit,
  PoojaOrder,
  Product,
  PushNotification,
  Remedy,
  Video,
} from '../types';
import { db } from './db';
import { http } from './http';

const replace = <T>(list: T[], match: (x: T) => boolean, patch: (x: T) => T): T[] =>
  list.map((x) => (match(x) ? patch(x) : x));

const isUuid = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

function formatINRPlain(n: number) {
  return `₹${n.toLocaleString('en-IN')}`;
}

/* ---------------- Sessions ---------------- */
export const sessionsApi = {
  async end(id: string) {
    if (isUuid(id)) {
      await http.post(`/api/v1/admin/sessions/${id}/end`);
    }
    const s = db.liveSessions.get().find((x) => x.id === id);
    db.liveSessions.set((list) => list.filter((x) => x.id !== id));
    if (s) {
      const [mm] = s.running.split(':').map(Number);
      db.sessionHistory.set((list) => [
        {
          id: s.id,
          userName: s.clientName,
          userId: '—',
          astrologerName: s.astrologerName,
          astrologerId: s.astrologerId,
          mode: s.mode,
          type: 'Per-minute',
          minutes: mm || 1,
          amount: (mm || 1) * s.rate,
          endReason: 'Ended by admin',
          date: new Date().toISOString().slice(0, 10),
        },
        ...list,
      ]);
    }
  },
  async refund(id: string) {
    if (isUuid(id)) {
      await http.post(`/api/v1/admin/sessions/${id}/refund`);
    }
    db.sessionHistory.set((list) =>
      replace(list, (x) => x.id === id, (x) => ({ ...x, refunded: true, refundable: false })),
    );
  },
};

/* ---------------- Users ---------------- */
export const usersApi = {
  async setBlocked(id: string, blocked: boolean) {
    if (isUuid(id)) {
      await http.patch(`/api/v1/admin/users/${id}/block`, { is_blocked: blocked });
    }
    db.users.set((list) =>
      replace(list, (u) => u.id === id, (u) => ({ ...u, status: blocked ? 'Blocked' : 'Active' })),
    );
  },
};

/* ---------------- Astrologers ---------------- */
export const astrologersApi = {
  async create(data: Omit<Astrologer, 'id' | 'referralId'> & { referralId?: string }): Promise<Astrologer> {
    const created = await http.post<Record<string, any>>('/api/v1/admin/astrologers', {
      name: data.name,
      phone: data.mobile,
      bio: data.about || undefined,
      specialities: data.skills,
      languages: ['en'],
      experience_years: data.experience,
      rate_per_minute: data.rate,
      is_online: data.status === 'Online',
      is_enrolled_free_chat: true,
      referral_code: data.referralId || undefined,
      email: data.email || undefined,
      gender: data.gender,
      city: data.city || undefined,
      remedy_commission: data.remedyCommission,
      pan: data.pan || undefined,
      aadhaar_last4: data.aadhaarLast4 || undefined,
      account_holder: data.accountHolder || undefined,
      account_number: data.accountNumber || undefined,
      ifsc: data.ifsc || undefined,
      account_type: data.accountType,
      bank: data.bank || undefined,
    });
    const astro: Astrologer = {
      ...data,
      id: String(created.id),
      referralId: created.referral_code || `AV${String(created.id).slice(0, 6).toUpperCase()}`,
    };
    db.astrologers.set((list) => [...list, astro]);
    return astro;
  },
  async update(id: string, patch: Partial<Astrologer>) {
    if (isUuid(id)) {
      await http.patch(`/api/v1/admin/astrologers/${id}/full`, {
        name: patch.name,
        phone: patch.mobile,
        bio: patch.about,
        specialities: patch.skills,
        experience_years: patch.experience,
        rate_per_minute: patch.rate,
        referral_code: patch.referralId || undefined,
        is_online: patch.status !== undefined ? patch.status === 'Online' : undefined,
        is_active: patch.status !== undefined ? patch.status !== 'Paused' : undefined,
        email: patch.email,
        gender: patch.gender,
        city: patch.city,
        remedy_commission: patch.remedyCommission,
        pan: patch.pan,
        aadhaar_last4: patch.aadhaarLast4,
        account_holder: patch.accountHolder,
        account_number: patch.accountNumber,
        ifsc: patch.ifsc,
        account_type: patch.accountType,
        bank: patch.bank,
      });
    }
    db.astrologers.set((list) => replace(list, (a) => a.id === id, (a) => ({ ...a, ...patch })));
  },
  async setPaused(id: string, paused: boolean) {
    if (isUuid(id)) {
      await http.patch(`/api/v1/admin/astrologers/${id}`, {
        is_active: !paused,
        is_online: paused ? false : undefined,
      });
    }
    db.astrologers.set((list) =>
      replace(list, (a) => a.id === id, (a) => ({ ...a, status: paused ? 'Paused' : 'Offline' })),
    );
  },
  nextId(): string {
    const ids = db.astrologers.get().map((a) => Number(a.id)).filter((n) => !Number.isNaN(n));
    return String(Math.max(...ids, 10040) + 1);
  },
};

/* ---------------- Approvals ---------------- */
export const approvalsApi = {
  async approveNumber(id: string) {
    await http.post(`/api/v1/admin/approvals/number_changes/${id}/approve`);
    const req = db.numberChanges.get().find((r) => r.id === id);
    db.numberChanges.set((list) => replace(list, (r) => r.id === id, (r) => ({ ...r, status: 'Approved' })));
    if (req) db.astrologers.set((list) => replace(list, (a) => a.id === req.astrologerId, (a) => ({ ...a, mobile: req.newNumber })));
  },
  async rejectNumber(id: string, reason: string) {
    await http.post(`/api/v1/admin/approvals/number_changes/${id}/reject`, { reason });
    db.numberChanges.set((list) =>
      replace(list, (r) => r.id === id, (r) => ({ ...r, status: 'Rejected', rejectReason: reason })),
    );
  },
  async approveDeletion(id: string) {
    await http.post(`/api/v1/admin/approvals/deletions/${id}/approve`);
    db.deletions.set((list) => replace(list, (r) => r.id === id, (r) => ({ ...r, status: 'Approved' })));
  },
  async settleDeletion(id: string, utr: string) {
    await http.post(`/api/v1/admin/approvals/deletions/${id}/settle`, { utr });
    db.deletions.set((list) =>
      replace(
        list,
        (r) => r.id === id,
        (r) => ({ ...r, lastSettlement: `${formatINRPlain(r.unsettled)} · paid · UTR ${utr}`, unsettled: 0 }),
      ),
    );
  },
  async rejectDeletion(id: string, reason: string) {
    await http.post(`/api/v1/admin/approvals/deletions/${id}/reject`, { reason });
    db.deletions.set((list) =>
      replace(list, (r) => r.id === id, (r) => ({ ...r, status: 'Rejected', rejectReason: reason })),
    );
  },
  async approveBank(id: string) {
    await http.post(`/api/v1/admin/approvals/bank_changes/${id}/approve`);
    const req = db.bankChanges.get().find((r) => r.id === id);
    db.bankChanges.set((list) => replace(list, (r) => r.id === id, (r) => ({ ...r, status: 'Approved' })));
    if (req) db.astrologers.set((list) => replace(list, (a) => a.id === req.astrologerId, (a) => ({ ...a, bank: req.newBank })));
  },
  async rejectBank(id: string, reason: string) {
    await http.post(`/api/v1/admin/approvals/bank_changes/${id}/reject`, { reason });
    db.bankChanges.set((list) =>
      replace(list, (r) => r.id === id, (r) => ({ ...r, status: 'Rejected', rejectReason: reason })),
    );
  },
};

/* ---------------- Settlements ---------------- */
export const settlementsApi = {
  async markSettled(ids: string[], data: { utr: string; date: string; note: string }) {
    const date = data.date.replace(/^0/, '').replace(/ \d{4}$/, '');
    await http.post('/api/v1/admin/settlements/mark-settled', {
      ids,
      utr: data.utr,
      date,
      note: data.note,
    });
    db.settlements.set((list) =>
      replace(
        list,
        (s) => ids.includes(s.id),
        (s) => ({ ...s, status: 'Settled', utr: data.utr, settledOn: date, note: data.note }),
      ),
    );
    const settled = db.settlements.get().filter((s) => ids.includes(s.id));
    db.settlementHistory.set((list) => [
      ...settled.map((s) => ({
        ref: s.id,
        astrologerId: s.astrologerId,
        astrologerName: s.astrologerName,
        month: 'Current',
        earned: s.consultations + s.remedy + s.referral,
        settled: s.consultations + s.remedy + s.referral,
        settledOn: date,
        bank: s.bank,
        utr: data.utr,
        status: 'Paid' as const,
      })),
      ...list.filter((h) => !ids.includes(h.ref)),
    ]);
  },
  async sendReminder(_id: string) {
    // No-op or notification trigger
  },
};

/* ---------------- Premium ---------------- */
export const premiumApi = {
  async savePlans(plans: { yearly: number; monthly: number; discount: number }) {
    const existing = await http.get<Record<string, any>[]>('/api/v1/admin/subscription-plans');
    const monthly = existing.find((p) => p.billing_cycle === 'monthly');
    const yearly = existing.find((p) => p.billing_cycle === 'yearly');
    if (monthly) {
      await http.patch(`/api/v1/admin/subscription-plans/${monthly.id}`, {
        price: plans.monthly,
        category_discount_percent: plans.discount,
      });
    } else {
      await http.post('/api/v1/admin/subscription-plans', {
        name: 'Monthly Premium',
        billing_cycle: 'monthly',
        price: plans.monthly,
        duration_days: 30,
        category_discount_percent: plans.discount,
      });
    }
    if (yearly) {
      await http.patch(`/api/v1/admin/subscription-plans/${yearly.id}`, {
        price: plans.yearly,
        category_discount_percent: plans.discount,
      });
    } else {
      await http.post('/api/v1/admin/subscription-plans', {
        name: 'Yearly Premium',
        billing_cycle: 'yearly',
        price: plans.yearly,
        duration_days: 365,
        category_discount_percent: plans.discount,
      });
    }
    db.premiumPlans.set((p) => ({ ...p, ...plans }));
  },
  async saveCommission(commission: number) {
    const existing = await http.get<Record<string, any>[]>('/api/v1/admin/subscription-plans');
    await Promise.all(
      existing.map((p) =>
        http.patch(`/api/v1/admin/subscription-plans/${p.id}`, {
          referral_commission_percent: commission,
        }),
      ),
    );
    db.premiumPlans.set((p) => ({ ...p, commission }));
  },
};

/* ---------------- Categories ---------------- */
export const categoriesApi = {
  async save(category: Category) {
    const slug = category.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    if (isUuid(category.id)) {
      await http.patch(`/api/v1/admin/categories/${category.id}`, {
        name: category.name,
        description: category.shortLine,
        topics: category.explore.filter(Boolean),
        duration_seconds: category.duration * 60,
        price: category.price,
        premium_price: category.premiumPrice,
        disclaimer: category.disclaimer || null,
        is_active: category.visible,
      });
      db.categories.set((list) => replace(list, (c) => c.id === category.id, () => category));
    } else {
      const created = await http.post<Record<string, any>>('/api/v1/admin/categories', {
        name: category.name,
        slug: slug || `cat-${Date.now()}`,
        description: category.shortLine,
        topics: category.explore.filter(Boolean),
        duration_seconds: Math.max(60, category.duration * 60),
        price: category.price,
        premium_price: category.premiumPrice,
        disclaimer: category.disclaimer || null,
        is_active: category.visible,
      });
      db.categories.set((list) => [...list, { ...category, id: String(created.id) }]);
    }
  },
  async setVisible(id: string, visible: boolean) {
    if (isUuid(id)) {
      await http.patch(`/api/v1/admin/categories/${id}`, { is_active: visible });
    }
    db.categories.set((list) => replace(list, (c) => c.id === id, (c) => ({ ...c, visible })));
  },
};

/* ---------------- Remedies (Poojas) ---------------- */
export const remediesApi = {
  async save(remedy: Remedy) {
    const mins = parseInt(remedy.duration, 10) || 60;
    const benefits = remedy.helpsWith
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const checklist = remedy.howToUse
      .split('·')
      .map((s) => s.trim())
      .filter(Boolean);
    if (isUuid(remedy.id)) {
      await http.patch(`/api/v1/admin/poojas/${remedy.id}`, {
        name: remedy.name,
        category: remedy.sub || 'Puja & Homam',
        description: remedy.description,
        benefits,
        preparation_checklist: checklist,
        online_price: remedy.price,
        offline_price: remedy.price,
        premium_price: remedy.premiumPrice ?? null,
        duration_minutes: Math.max(15, mins),
        is_active: remedy.visible,
      });
      db.remedies.set((list) => replace(list, (r) => r.id === remedy.id, () => remedy));
    } else {
      const created = await http.post<Record<string, any>>('/api/v1/admin/poojas', {
        name: remedy.name,
        category: remedy.sub || 'Puja & Homam',
        description: remedy.description,
        benefits,
        preparation_checklist: checklist,
        online_price: remedy.price,
        offline_price: remedy.price,
        premium_price: remedy.premiumPrice ?? null,
        duration_minutes: Math.max(15, mins),
        is_active: remedy.visible,
      });
      db.remedies.set((list) => [...list, { ...remedy, id: String(created.id) }]);
    }
  },
  async setVisible(id: string, visible: boolean) {
    if (isUuid(id)) {
      await http.patch(`/api/v1/admin/poojas/${id}`, { is_active: visible });
    }
    db.remedies.set((list) => replace(list, (r) => r.id === id, (r) => ({ ...r, visible })));
  },
};

/* ---------------- Pooja ---------------- */
const patchPooja = (id: string, patch: (o: PoojaOrder) => PoojaOrder) =>
  db.poojaOrders.set((list) => replace(list, (o) => o.id === id, patch));

export const poojaApi = {
  async addCall(id: string, entry: CallLogEntry) {
    if (isUuid(id)) {
      await http.patch(`/api/v1/admin/pooja-bookings/${id}`, { visit_status: 'on_the_way' });
    }
    patchPooja(id, (o) => ({
      ...o,
      calls: [...o.calls, entry],
      status: o.status === 'New' ? 'Contacted' : o.status,
      statusLabel: o.status === 'New' ? 'Contacted' : o.statusLabel,
      placedLabel: `${o.calls.length + 1} ${o.calls.length ? 'calls' : 'call'} · today`,
      modeLabel: o.status === 'New' ? entry.result : o.modeLabel,
      timeLabel: o.status === 'New' ? 'Waiting for user' : o.timeLabel,
    }));
  },
  async schedule(
    id: string,
    data: { mode: 'Online' | 'Offline'; date: string; time: string; pandit: string; address: string },
  ) {
    if (isUuid(id)) {
      const slotMatch = data.time.match(/^\d{2}:\d{2}/);
      await http.patch(`/api/v1/admin/pooja-bookings/${id}`, {
        mode: data.mode.toLowerCase(),
        assigned_pandit_name: data.pandit.split(' · ')[0],
        slot_time: slotMatch ? slotMatch[0] : '09:00',
        visit_status: 'scheduled',
      });
    }
    const shortDate = data.date.replace(/^\w+, /, '').replace(/ \d{4}$/, '');
    patchPooja(id, (o) => ({
      ...o,
      status: 'Scheduled',
      statusLabel: 'Scheduled',
      mode: data.mode,
      scheduleDate: data.date,
      scheduleTime: data.time,
      pandit: data.pandit,
      address: data.address,
      placedLabel: `Scheduled ${shortDate}`,
      modeLabel: data.mode === 'Online' ? 'Online · live video' : `Offline · ${data.pandit.split(' · ')[0]}`,
      timeLabel: `${shortDate}, ${data.time}${data.mode === 'Offline' ? ' · home' : ''}`,
    }));
  },
  async complete(id: string) {
    if (isUuid(id)) {
      await http.patch(`/api/v1/admin/pooja-bookings/${id}`, {
        status: 'completed',
        visit_status: 'completed',
      });
    }
    patchPooja(id, (o) => ({
      ...o,
      status: 'Completed',
      statusLabel: 'Completed',
      placedLabel: 'Completed',
      timeLabel: o.commission ? `₹${o.commission} commission released` : 'Completed',
    }));
  },
  async refund(id: string, data: { reason: string; amount: number; to: 'Original payment' | 'Wallet' }) {
    if (isUuid(id)) {
      await http.post(`/api/v1/admin/pooja-bookings/${id}/refund`, {
        reason: data.reason,
        amount: data.amount,
        refund_to: data.to,
      });
    }
    patchPooja(id, (o) => ({
      ...o,
      status: 'Refunded',
      statusLabel: 'Refunded',
      refundTo: data.to,
      placedLabel: 'Refunded',
      modeLabel: data.reason.split(' – ')[0],
      timeLabel: data.reason.split(' – ')[1] ?? `₹${data.amount.toLocaleString('en-IN')} refunded`,
    }));
  },
  async addPandit(p: Omit<Pandit, 'id' | 'poojas'>) {
    const created = await http.post<Pandit>('/api/v1/admin/pandits', p);
    db.pandits.set((list) => [...list, created]);
  },
  async setPanditActive(id: string, active: boolean) {
    await http.patch(`/api/v1/admin/pandits/${id}`, { active });
    db.pandits.set((list) => replace(list, (p) => p.id === id, (p) => ({ ...p, active })));
  },
};

/* ---------------- Store ---------------- */
export const storeApi = {
  async ship(id: string, courier: string, tracking: string) {
    if (isUuid(id)) {
      await http.patch(`/api/v1/admin/orders/${id}/status`, {
        status: 'shipped',
        courier_name: courier,
        tracking_number: tracking,
      });
    }
    db.storeOrders.set((list) =>
      replace(list, (o) => o.id === id, (o) => ({ ...o, status: 'Shipped', courier, tracking })),
    );
  },
  async sendDigital(id: string) {
    if (isUuid(id)) {
      await http.patch(`/api/v1/admin/orders/${id}/status`, { status: 'delivered' });
    }
    db.storeOrders.set((list) =>
      replace(list, (o) => o.id === id, (o) => ({ ...o, status: 'Delivered' })),
    );
  },
  async markDelivered(id: string) {
    if (isUuid(id)) {
      await http.patch(`/api/v1/admin/orders/${id}/status`, { status: 'delivered' });
    }
    db.storeOrders.set((list) =>
      replace(list, (o) => o.id === id, (o) => ({ ...o, status: 'Delivered' })),
    );
  },
  async cancel(id: string) {
    if (isUuid(id)) {
      await http.patch(`/api/v1/admin/orders/${id}/status`, { status: 'cancelled' });
    }
    db.storeOrders.set((list) =>
      replace(
        list,
        (o) => o.id === id,
        (o) => ({ ...o, status: 'Cancelled', payment: o.payment.replace('Successful', 'Refunded') }),
      ),
    );
  },
  async uploadImage(file: File, folder = 'products'): Promise<string> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await http.upload<{ url: string }>(`/api/v1/admin/uploads?folder=${encodeURIComponent(folder)}`, formData);
    return res.url;
  },
  async saveProduct(product: Product) {
    const firstVariant = product.variants[0] || { size: 'Standard', mrp: 999, price: 799, stock: 10 };
    const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
    const benefits = product.benefits
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (isUuid(product.id)) {
      await http.patch(`/api/v1/admin/products/${product.id}`, {
        name: product.name,
        category: product.category,
        description: product.description,
        benefits,
        variants: product.variants,
        images: product.images ?? [],
        mrp: firstVariant.mrp,
        selling_price: firstVariant.price,
        stock: totalStock,
        is_bestseller: product.bestseller,
        is_active: product.visible,
      });
      db.products.set((list) => replace(list, (p) => p.id === product.id, () => product));
    } else {
      const sku = product.sub?.trim() || `SKU-${Date.now()}`;
      const created = await http.post<Record<string, any>>('/api/v1/admin/products', {
        sku,
        name: product.name,
        category: product.category,
        description: product.description,
        benefits,
        images: product.images ?? [],
        variants: product.variants,
        mrp: firstVariant.mrp,
        selling_price: firstVariant.price,
        stock: totalStock,
        is_bestseller: product.bestseller,
        is_active: product.visible,
      });
      db.products.set((list) => [...list, { ...product, id: String(created.id) }]);
    }
  },
  async setProductVisible(id: string, visible: boolean) {
    if (isUuid(id)) {
      await http.patch(`/api/v1/admin/products/${id}`, { is_active: visible });
    }
    db.products.set((list) => replace(list, (p) => p.id === id, (p) => ({ ...p, visible })));
  },
};

/* ---------------- Offers & coupons ---------------- */
export const offersApi = {
  async refreshSummary() {
    const s = await http.get<Record<string, any>>('/api/v1/admin/offers/summary');
    db.offersSummary.set(() => ({
      astrologersUsingOffers: Number(s.astrologers_using_offers ?? 0),
      totalAstrologers: Number(s.total_astrologers ?? 0),
      monthlyCouponDiscount: Number(s.monthly_coupon_discount ?? 0),
      monthlyDiscountOrders: Number(s.monthly_discount_orders ?? 0),
      monthLabel: String(s.month_label || new Date().toLocaleDateString('en-IN', { month: 'short' })),
    }));
  },
  async setOfferLive(id: string, live: boolean) {
    await http.patch(`/api/v1/admin/offers/${id}`, { live });
    db.offers.set((list) => replace(list, (o) => o.id === id, (o) => ({ ...o, live })));
    void offersApi.refreshSummary().catch(() => {});
  },
  async createOffer(offer: Omit<AstrologerOffer, 'id'>) {
    const created = await http.post<AstrologerOffer>('/api/v1/admin/offers', offer);
    db.offers.set((list) => [created, ...list]);
    void offersApi.refreshSummary().catch(() => {});
    return created;
  },
  async updateOffer(id: string, patch: { name?: string; sub?: string; who?: string; value?: string; dates?: string }) {
    await http.patch(`/api/v1/admin/offers/${id}`, patch);
    db.offers.set((list) => replace(list, (o) => o.id === id, (o) => ({ ...o, ...patch })));
  },
  async deleteOffer(id: string) {
    await http.del(`/api/v1/admin/offers/${id}`);
    db.offers.set((list) => list.filter((o) => o.id !== id));
    void offersApi.refreshSummary().catch(() => {});
  },
  async setCouponLive(code: string, live: boolean) {
    const current = db.coupons.get().find((c) => c.code === code);
    let couponId = current?.id;
    if (!couponId) {
      const coupons = await http.get<Record<string, any>[]>('/api/v1/admin/coupons');
      const found = coupons.find((c) => c.code === code);
      couponId = found?.id ? String(found.id) : undefined;
    }
    if (couponId) {
      await http.patch(`/api/v1/admin/coupons/${couponId}`, { is_active: live });
    }
    db.coupons.set((list) => replace(list, (c) => c.code === code, (c) => ({ ...c, id: couponId ?? c.id, live })));
  },
  async createCoupon(coupon: Coupon, expiresAt?: string | null) {
    const isPercent = coupon.off.includes('%');
    const numericVal = parseFloat(coupon.off.replace(/[^0-9.]/g, '')) || 10;
    const created = await http.post<Record<string, any>>('/api/v1/admin/coupons', {
      code: coupon.code,
      discount_type: isPercent ? 'percent' : 'flat',
      discount_value: numericVal,
      min_order_amount: coupon.minOrder || 0,
      expires_at: expiresAt || null,
      is_active: coupon.live,
      used_on: coupon.usedOn,
      usage_limit: coupon.limit,
    });
    db.coupons.set((list) => [{ ...coupon, id: created?.id ? String(created.id) : undefined }, ...list]);
  },
  async updateCoupon(
    coupon: Coupon,
    patch: {
      usedOn: Coupon['usedOn'];
      off: string;
      minOrder: number;
      limit: number | null;
      validTill: string;
      expiresAt?: string | null;
    },
  ) {
    let couponId = coupon.id;
    if (!couponId) {
      const coupons = await http.get<Record<string, any>[]>('/api/v1/admin/coupons');
      const found = coupons.find((c) => c.code === coupon.code);
      couponId = found?.id ? String(found.id) : undefined;
    }
    if (!couponId) throw new Error('Coupon not found.');

    const isPercent = patch.off.includes('%');
    const numericVal = parseFloat(patch.off.replace(/[^0-9.]/g, '')) || 10;
    await http.patch(`/api/v1/admin/coupons/${couponId}`, {
      discount_type: isPercent ? 'percent' : 'flat',
      discount_value: numericVal,
      min_order_amount: patch.minOrder,
      used_on: patch.usedOn,
      usage_limit: patch.limit,
      clear_usage_limit: patch.limit === null,
      ...(patch.expiresAt !== undefined ? { expires_at: patch.expiresAt, clear_expiry: patch.expiresAt === null } : {}),
    });
    db.coupons.set((list) =>
      replace(
        list,
        (c) => c.code === coupon.code,
        (c) => ({
          ...c,
          id: couponId,
          usedOn: patch.usedOn,
          off: patch.off,
          minOrder: patch.minOrder,
          limit: patch.limit,
          validTill: patch.validTill,
        }),
      ),
    );
  },
};

/* ---------------- Content ---------------- */
export const contentApi = {
  async saveVideo(video: Video) {
    const [m = '5', s = '0'] = video.length.split(':');
    const parsed = (Number(m) || 0) * 60 + (Number(s) || 0);
    const duration = parsed > 0 ? parsed : 300;
    if (isUuid(video.id)) {
      await http.patch(`/api/v1/admin/videos/${video.id}`, {
        title_en: video.title,
        description_en: video.description,
        category: video.topic,
        duration_seconds: duration,
        is_premium: video.access === 'Premium',
        is_active: video.status === 'Live',
      });
      db.videos.set((list) => replace(list, (v) => v.id === video.id, () => video));
    } else {
      const created = await http.post<Record<string, any>>('/api/v1/admin/videos', {
        title_en: video.title,
        description_en: video.description,
        category: video.topic || 'General',
        video_url_en: 'https://cdn.astroveda.com/videos/placeholder.mp4',
        duration_seconds: duration,
        is_premium: video.access === 'Premium',
        is_active: video.status === 'Live',
      });
      db.videos.set((list) => [...list, { ...video, id: String(created.id) }]);
    }
  },
  async saveBanner(banner: Banner) {
    if (isUuid(banner.id)) {
      await http.patch(`/api/v1/admin/banners/${banner.id}`, {
        title: banner.title,
        subtitle: banner.sub,
        deep_link: banner.opens,
        is_active: banner.live,
      });
      db.banners.set((list) => replace(list, (b) => b.id === banner.id, () => banner));
    } else {
      const created = await http.post<Record<string, any>>('/api/v1/admin/banners', {
        title: banner.title,
        subtitle: banner.sub,
        image_url: 'https://cdn.astroveda.com/banners/default.png',
        deep_link: banner.opens,
        is_active: banner.live,
      });
      db.banners.set((list) => [...list, { ...banner, id: String(created.id) }]);
    }
  },
  async deleteBanner(id: string) {
    if (isUuid(id)) {
      await http.del(`/api/v1/admin/banners/${id}`);
    }
    db.banners.set((list) => list.filter((b) => b.id !== id));
  },
  async moveBanner(id: string, direction: -1 | 1) {
    const list = db.banners.get();
    const i = list.findIndex((b) => b.id === id);
    const j = i + direction;
    if (i < 0 || j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    db.banners.set(() => next);
    if (isUuid(next[i].id)) {
      await http.patch(`/api/v1/admin/banners/${next[i].id}`, { display_order: i }).catch(() => undefined);
    }
    if (isUuid(next[j].id)) {
      await http.patch(`/api/v1/admin/banners/${next[j].id}`, { display_order: j }).catch(() => undefined);
    }
  },
  async saveHoroscope(entry: HoroscopeEntry) {
    await http.put(`/api/v1/admin/horoscope/${encodeURIComponent(entry.sign)}`, entry);
    db.horoscope.set((list) => replace(list, (h) => h.sign === entry.sign, () => entry));
  },
  async publishHoroscope() {
    // Saved entries are already persisted via saveHoroscope
  },
};

/* ---------------- Notices & push ---------------- */
export const noticesApi = {
  async send(notice: Omit<Notice, 'id' | 'read' | 'sentLabel'>) {
    const created = await http.post<Notice>('/api/v1/admin/notices', notice);
    db.notices.set((list) => [created, ...list]);
    return created;
  },
  async getAcknowledgements(noticeId: string): Promise<NoticeAck[]> {
    return http.get<NoticeAck[]>(`/api/v1/admin/notices/${noticeId}/acknowledgements`);
  },
  async remind(astrologerId: string, noticeId?: string) {
    if (noticeId) {
      await http.post(`/api/v1/admin/notices/${noticeId}/remind`, { astrologer_id: astrologerId });
    }
  },
  async schedulePush(push: Omit<PushNotification, 'id' | 'opened'>) {
    const created = await http.post<PushNotification>('/api/v1/admin/push-notifications', push);
    db.pushes.set((list) => [created, ...list]);
  },
  async cancelPush(id: string) {
    await http.patch(`/api/v1/admin/push-notifications/${id}`, { status: 'Cancelled' });
    db.pushes.set((list) =>
      replace(list, (p) => p.id === id, (p) => ({ ...p, status: 'Cancelled' })),
    );
  },
  async updatePush(id: string, patch: Partial<PushNotification>) {
    await http.patch(`/api/v1/admin/push-notifications/${id}`, patch);
    db.pushes.set((list) => replace(list, (p) => p.id === id, (p) => ({ ...p, ...patch })));
  },
};

/* ---------------- Support ---------------- */
export const supportApi = {
  async resolve(id: string, resolution: string) {
    if (isUuid(id)) {
      await http.post(`/api/v1/admin/support/tickets/${id}/reply`, {
        message: resolution,
        status: 'resolved',
      });
    }
    db.support.set((list) =>
      replace(list, (i) => i.id === id, (i) => ({ ...i, status: 'Resolved', resolution })),
    );
  },
};

/* ---------------- Settings ---------------- */
export const settingsApi = {
  async updateProfile(name: string, email: string) {
    await http.patch('/api/v1/admin/me', { full_name: name, email });
    db.admin.set((a) => ({ ...a, name, email }));
  },
  markPasswordChanged() {
    db.admin.set((a) => ({
      ...a,
      passwordChanged: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    }));
  },
};
