import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { SearchInput, Tabs, Toggle } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { FieldGroup, TextField } from '../../components/forms/Field';
import { Modal } from '../../components/modals/Modal';
import { DataTable, RowActions, TwoLine } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { offersApi } from '../../services/api';
import { db } from '../../services/db';
import type { AstrologerOffer, Coupon } from '../../types';
import { formatDate, formatINR, includesText } from '../../utils/format';
import { useStore } from '../../utils/store';

type UsedOn = Coupon['usedOn'];
type DiscountKind = '%' | '₹';

/** Figma: A38 Offers & coupons. The "Edit offer" dialog is built in code. */
export default function OffersPage() {
  const toast = useToast();
  const offers = useStore(db.offers);
  const offersSummary = useStore(db.offersSummary);
  const coupons = useStore(db.coupons);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<AstrologerOffer | 'new' | null>(null);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);

  useEffect(() => {
    void offersApi.refreshSummary().catch(() => {});
  }, []);

  const rows = coupons.filter((c) => includesText([c.code], query));
  const liveOffers = offers.filter((o) => o.live).length;
  const liveCoupons = coupons.filter((c) => c.live).length;

  return (
    <div className="stack">
      <PageHeader
        title="Offers & coupons"
        subtitle="Offers astrologers can turn on in their app, and coupon codes for Store and Pooja."
        actions={
          <>
            <SearchInput value={query} onChange={setQuery} placeholder="Search coupons by code" width={240} />
            <Button variant="primary" onClick={() => document.getElementById('coupon-code')?.focus()}>
              + New coupon
            </Button>
          </>
        }
      />

      <KpiRow cols={4}>
        <KpiCard label="Offers live" value={liveOffers} hint="Astrologers choose which to use" />
        <KpiCard
          label="Astrologers using offers"
          value={offersSummary.astrologersUsingOffers}
          hint={`Of ${offersSummary.totalAstrologers}`}
        />
        <KpiCard label="Coupons live" value={liveCoupons} valueTone="success" hint="Store & pooja" />
        <KpiCard
          label={`Coupon discount (${offersSummary.monthLabel})`}
          value={formatINR(offersSummary.monthlyCouponDiscount)}
          hint={`On ${offersSummary.monthlyDiscountOrders} ${offersSummary.monthlyDiscountOrders === 1 ? 'order' : 'orders'}`}
        />
      </KpiRow>

      <Card
        title="Astrologer offers"
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span className="t-small-muted">Shown in the Partner app Offers screen</span>
            <Button size="sm" onClick={() => setEditing('new')}>
              + New offer
            </Button>
          </div>
        }
      >
        <DataTable
          rows={offers}
          rowKey={(o) => o.id}
          minWidth={820}
          columns={[
            { key: 'o', header: 'Offer', width: 300, render: (o) => <TwoLine main={o.name} sub={o.sub} /> },
            { key: 'w', header: 'Who gets it', width: 220, render: (o) => o.who },
            { key: 'v', header: 'Value', width: 110, render: (o) => <span className="t-strong c-primary">{o.value}</span> },
            { key: 'd', header: 'Dates', width: 140, render: (o) => o.dates },
            {
              key: 'l',
              header: 'Live',
              width: 84,
              align: 'center',
              render: (o) => (
                <div style={{ display: 'flex', justifyContent: 'center' }} onClick={(e) => e.stopPropagation()}>
                  <Toggle
                    checked={o.live}
                    label={`${o.name} live`}
                    onChange={async (v) => {
                      await offersApi.setOfferLive(o.id, v);
                      toast.success(v ? `${o.name} is live in the Partner app.` : `${o.name} is turned off.`);
                    }}
                  />
                </div>
              ),
            },
            {
              key: 'e',
              header: 'Actions',
              srHeader: true,
              width: 72,
              align: 'right',
              render: (o) => (
                <RowActions>
                  <Button size="sm" onClick={() => setEditing(o)}>
                    Edit
                  </Button>
                </RowActions>
              ),
            },
          ]}
        />
      </Card>

      <div className="split" style={{ ['--aside' as string]: '356px' }}>
        <Card title="Coupons">
          <DataTable
            rows={rows}
            rowKey={(c) => c.code}
            minWidth={620}
            empty={{ title: 'No coupons match', body: 'Try another code.' }}
            columns={[
              { key: 'c', header: 'Code', width: 120, render: (c) => <span className="t-strong" style={{ letterSpacing: 0.5 }}>{c.code}</span> },
              { key: 'f', header: 'For', width: 70, render: (c) => c.usedOn },
              { key: 'o', header: 'Off', width: 60, render: (c) => c.off },
              { key: 'm', header: 'Min order', width: 90, align: 'right', render: (c) => formatINR(c.minOrder) },
              {
                key: 'u',
                header: 'Used',
                width: 100,
                align: 'right',
                render: (c) => <span className={c.limit !== null && c.used >= c.limit ? 'c-danger' : undefined}>{c.used.toLocaleString('en-IN')} / {c.limit === null ? '∞' : c.limit}</span>,
              },
              { key: 'v', header: 'Valid till', width: 90, render: (c) => c.validTill },
              {
                key: 'l',
                header: 'Live',
                width: 80,
                align: 'center',
                render: (c) => (
                  <div style={{ display: 'flex', justifyContent: 'center' }} onClick={(e) => e.stopPropagation()}>
                    <Toggle
                      checked={c.live}
                      label={`${c.code} live`}
                      disabled={!c.live && c.limit !== null && c.used >= c.limit}
                      onChange={async (v) => {
                        await offersApi.setCouponLive(c.code, v);
                        toast.success(v ? `${c.code} is live.` : `${c.code} is paused.`);
                      }}
                    />
                  </div>
                ),
              },
              {
                key: 'e',
                header: 'Actions',
                srHeader: true,
                width: 72,
                align: 'right',
                render: (c) => (
                  <RowActions>
                    <Button size="sm" onClick={() => setEditingCoupon(c)}>
                      Edit
                    </Button>
                  </RowActions>
                ),
              },
            ]}
          />
        </Card>
        <NewCouponCard />
      </div>

      {editing && <OfferDialog offer={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {editingCoupon && <EditCouponDialog coupon={editingCoupon} onClose={() => setEditingCoupon(null)} />}
    </div>
  );
}

function NewCouponCard() {
  const toast = useToast();
  const today = new Date().toISOString().slice(0, 10);
  const [code, setCode] = useState('');
  const [usedOn, setUsedOn] = useState<UsedOn>('Store');
  const [kind, setKind] = useState<DiscountKind>('%');
  const [discount, setDiscount] = useState('');
  const [minOrder, setMinOrder] = useState('');
  const [limit, setLimit] = useState('');
  const [perUser, setPerUser] = useState('1');
  const [starts, setStarts] = useState(today);
  const [ends, setEnds] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);

  const clear = (k: string) => setErrors((e) => ({ ...e, [k]: undefined }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const e: Record<string, string> = {};
    const d = Number(discount);
    const min = Number(minOrder);
    if (!/^[A-Z0-9]{4,15}$/.test(code)) e.code = '4–15 capital letters or digits.';
    if (kind === '%' ? !(d >= 1 && d <= 50) : !(d >= 10 && d <= 5000)) e.discount = kind === '%' ? '1–50%.' : '₹10–₹5,000.';
    if (!(min >= 0) || minOrder === '') e.minOrder = 'Enter a minimum order (0 for none).';
    else if (kind === '₹' && d >= min && min > 0) e.minOrder = 'Must be more than the discount.';
    if (limit && !(Number(limit) >= 1)) e.limit = 'Leave empty for no limit.';
    if (!(Number(perUser) >= 1 && Number(perUser) <= 10)) e.perUser = '1–10.';
    if (!starts) e.starts = 'Pick a start date.';
    if (ends && ends < starts) e.ends = 'Ends after it starts.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await offersApi.createCoupon(
        {
          code,
          usedOn,
          off: kind === '%' ? `${d}%` : `₹${d}`,
          minOrder: min,
          used: 0,
          limit: limit ? Number(limit) : null,
          validTill: ends ? formatDate(ends, { year: false, pad: false }) : 'No expiry',
          live: starts <= today,
        },
        ends ? `${ends}T23:59:59Z` : null,
      );
      toast.success(`${code} created${starts > today ? ` and goes live on ${formatDate(starts)}` : ''}.`);
      setCode('');
      setDiscount('');
      setMinOrder('');
      setLimit('');
      setEnds('');
    } catch (err) {
      setErrors({ code: err instanceof Error ? err.message : 'Could not create the coupon.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="New coupon">
      <form className="stack-16" onSubmit={submit} noValidate>
        <TextField id="coupon-code" label="Code" value={code} onChange={(v) => { setCode(v.toUpperCase().replace(/\s/g, '')); clear('code'); }} placeholder="SANKRANTI20" maxLength={15} error={errors.code} />
        <FieldGroup label="Use on">
          <Tabs<UsedOn> ariaLabel="Use on" value={usedOn} onChange={setUsedOn} items={[{ key: 'Store', label: 'Store' }, { key: 'Pooja', label: 'Pooja' }, { key: 'Both', label: 'Both' }]} />
        </FieldGroup>
        <div className="form-grid">
          <TextField
            label="Discount"
            value={discount}
            onChange={(v) => { setDiscount(v.replace(/\D/g, '')); clear('discount'); }}
            inputMode="numeric"
            placeholder="20"
            suffix={
              <button type="button" className="t-link" onClick={() => setKind(kind === '%' ? '₹' : '%')} aria-label={`Discount in ${kind === '%' ? 'percent' : 'rupees'}; switch`}>
                {kind}
              </button>
            }
            error={errors.discount}
          />
          <TextField label="Min order" value={minOrder} onChange={(v) => { setMinOrder(v.replace(/\D/g, '')); clear('minOrder'); }} inputMode="numeric" placeholder="999" suffix="₹" error={errors.minOrder} />
          <TextField label="Usage limit" value={limit} onChange={(v) => { setLimit(v.replace(/\D/g, '')); clear('limit'); }} inputMode="numeric" placeholder="300" error={errors.limit} />
          <TextField label="Per user" value={perUser} onChange={(v) => { setPerUser(v.replace(/\D/g, '')); clear('perUser'); }} inputMode="numeric" error={errors.perUser} />
          <TextField label="Starts" type="date" value={starts} min={today} onChange={(v) => { setStarts(v); clear('starts'); }} error={errors.starts} />
          <TextField label="Ends" type="date" value={ends} min={starts} onChange={(v) => { setEnds(v); clear('ends'); }} error={errors.ends} />
        </div>
        <Button variant="primary" type="submit" block loading={busy}>
          Create coupon
        </Button>
      </form>
    </Card>
  );
}

type AudiencePreset = 'All users' | 'New users' | 'Premium' | 'Custom';
type OfferValueKind = '%' | '₹' | 'min';
type OfferSchedule = 'Always' | 'Range';

const AUDIENCE_LABEL: Record<Exclude<AudiencePreset, 'Custom'>, string> = {
  'All users': 'All users',
  'New users': 'New users · first session',
  Premium: 'Premium members',
};

function parseAudience(who?: string): { preset: AudiencePreset; custom: string } {
  if (!who || who === 'All users') return { preset: 'All users', custom: '' };
  if (who === AUDIENCE_LABEL['New users']) return { preset: 'New users', custom: '' };
  if (who === AUDIENCE_LABEL.Premium) return { preset: 'Premium', custom: '' };
  return { preset: 'Custom', custom: who };
}

function parseOfferValue(raw?: string): { kind: OfferValueKind; amount: string } {
  if (!raw) return { kind: '%', amount: '' };
  const num = raw.match(/\d+(\.\d+)?/)?.[0] ?? '';
  if (raw.includes('₹')) return { kind: '₹', amount: num };
  if (raw.toLowerCase().includes('min')) return { kind: 'min', amount: num };
  return { kind: '%', amount: num };
}

function OfferDialog({ offer, onClose }: { offer: AstrologerOffer | null; onClose: () => void }) {
  const toast = useToast();
  const isNew = offer === null;
  const today = new Date().toISOString().slice(0, 10);
  const initialAudience = parseAudience(offer?.who);
  const initialValue = parseOfferValue(offer?.value);

  const [name, setName] = useState(offer?.name ?? '');
  const [sub, setSub] = useState(offer?.sub ?? '');
  const [audiencePreset, setAudiencePreset] = useState<AudiencePreset>(initialAudience.preset);
  const [customWho, setCustomWho] = useState(initialAudience.custom);
  const [valueKind, setValueKind] = useState<OfferValueKind>(initialValue.kind);
  const [amount, setAmount] = useState(initialValue.amount);
  const [schedule, setSchedule] = useState<OfferSchedule>(!offer || offer.dates === 'Always' ? 'Always' : 'Range');
  const [starts, setStarts] = useState(today);
  const [ends, setEnds] = useState('');
  const [customDates, setCustomDates] = useState(offer && offer.dates !== 'Always' ? offer.dates : '');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);

  const clear = (k: string) => setErrors((e) => ({ ...e, [k]: undefined }));

  const save = async () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Offer name is required.';
    const resolvedWho = audiencePreset === 'Custom' ? customWho.trim() : AUDIENCE_LABEL[audiencePreset];
    if (!resolvedWho) e.who = 'Enter who gets this offer.';

    const num = Number(amount);
    if (!amount || !(num > 0)) {
      e.amount = 'Enter a valid number.';
    } else if (valueKind === '%' && num > 100) {
      e.amount = '1–100%.';
    }

    let resolvedDates = 'Always';
    if (schedule === 'Range') {
      if (starts && ends) {
        if (ends < starts) e.ends = 'End date must be after start date.';
        else resolvedDates = `${formatDate(starts, { year: false, pad: false })} – ${formatDate(ends, { year: false, pad: false })}`;
      } else if (customDates.trim()) {
        resolvedDates = customDates.trim();
      } else {
        e.ends = 'Pick a start and end date.';
      }
    }

    setErrors(e);
    if (Object.keys(e).length > 0) return;

    const resolvedValue =
      valueKind === '%' ? `${num}% off` : valueKind === '₹' ? `₹${num} off` : `Free ${num} min`;

    setBusy(true);
    try {
      if (isNew) {
        await offersApi.createOffer({
          name: name.trim(),
          sub: sub.trim(),
          who: resolvedWho,
          value: resolvedValue,
          dates: resolvedDates,
          live: true,
        });
        toast.success(`${name.trim()} created.`);
      } else {
        await offersApi.updateOffer(offer.id, {
          name: name.trim(),
          sub: sub.trim(),
          who: resolvedWho,
          value: resolvedValue,
          dates: resolvedDates,
        });
        toast.success(`${name.trim()} updated.`);
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      heading={isNew ? 'New astrologer offer' : `Edit offer · ${offer.name}`}
      width={500}
      fillFooter
      footer={
        <>
          {!isNew && (
            <Button
              variant="danger"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await offersApi.deleteOffer(offer.id);
                  toast.success(`${offer.name} removed.`);
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
            >
              Delete
            </Button>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={busy} onClick={save}>
            {isNew ? 'Create offer' : 'Save offer'}
          </Button>
        </>
      }
    >
      <TextField
        label="Offer name"
        value={name}
        onChange={(v) => { setName(v); clear('name'); }}
        placeholder="First chat free"
        error={errors.name}
      />
      <TextField
        label="Subtitle / description"
        value={sub}
        onChange={setSub}
        placeholder="First 2 minutes free for new users"
      />
      <FieldGroup label="Who gets it">
        <Tabs<AudiencePreset>
          ariaLabel="Who gets it"
          value={audiencePreset}
          onChange={(v) => { setAudiencePreset(v); clear('who'); }}
          items={[
            { key: 'All users', label: 'All users' },
            { key: 'New users', label: 'New users' },
            { key: 'Premium', label: 'Premium' },
            { key: 'Custom', label: 'Custom' },
          ]}
        />
      </FieldGroup>
      {audiencePreset === 'Custom' && (
        <TextField
          label="Custom audience"
          value={customWho}
          onChange={(v) => { setCustomWho(v); clear('who'); }}
          placeholder="e.g. Returning users · 3+ sessions"
          error={errors.who}
        />
      )}
      <div className="form-grid">
        <FieldGroup label="Discount type">
          <Tabs<OfferValueKind>
            ariaLabel="Discount type"
            value={valueKind}
            onChange={(v) => { setValueKind(v); clear('amount'); }}
            items={[
              { key: '%', label: '% off' },
              { key: '₹', label: '₹ off' },
              { key: 'min', label: 'Free min' },
            ]}
          />
        </FieldGroup>
        <TextField
          label="Value"
          value={amount}
          onChange={(v) => { setAmount(v.replace(/\D/g, '')); clear('amount'); }}
          inputMode="numeric"
          placeholder={valueKind === '%' ? '20' : valueKind === '₹' ? '50' : '2'}
          suffix={valueKind}
          error={errors.amount}
        />
      </div>
      <FieldGroup label="Dates">
        <Tabs<OfferSchedule>
          ariaLabel="Offer schedule"
          value={schedule}
          onChange={(v) => { setSchedule(v); clear('ends'); }}
          items={[
            { key: 'Always', label: 'Always' },
            { key: 'Range', label: 'Date range' },
          ]}
        />
      </FieldGroup>
      {schedule === 'Range' && (
        <div className="form-grid">
          <TextField
            label="Starts"
            type="date"
            value={starts}
            onChange={(v) => { setStarts(v); setCustomDates(''); clear('ends'); }}
          />
          <TextField
            label="Ends"
            type="date"
            value={ends}
            min={starts}
            onChange={(v) => { setEnds(v); setCustomDates(''); clear('ends'); }}
            error={errors.ends}
          />
        </div>
      )}
    </Modal>
  );
}

function EditCouponDialog({ coupon, onClose }: { coupon: Coupon; onClose: () => void }) {
  const toast = useToast();
  const initialKind: DiscountKind = coupon.off.includes('%') ? '%' : '₹';
  const initialAmount = coupon.off.replace(/[^0-9.]/g, '');

  const [usedOn, setUsedOn] = useState<UsedOn>(coupon.usedOn);
  const [kind, setKind] = useState<DiscountKind>(initialKind);
  const [discount, setDiscount] = useState(initialAmount);
  const [minOrder, setMinOrder] = useState(String(coupon.minOrder));
  const [limit, setLimit] = useState(coupon.limit !== null ? String(coupon.limit) : '');
  const [ends, setEnds] = useState('');
  const [clearExpiry, setClearExpiry] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);

  const clear = (k: string) => setErrors((e) => ({ ...e, [k]: undefined }));

  const save = async () => {
    const e: Record<string, string> = {};
    const d = Number(discount);
    const min = Number(minOrder);
    if (kind === '%' ? !(d >= 1 && d <= 50) : !(d >= 10 && d <= 5000)) {
      e.discount = kind === '%' ? '1–50%.' : '₹10–₹5,000.';
    }
    if (!(min >= 0) || minOrder === '') {
      e.minOrder = 'Enter a minimum order (0 for none).';
    } else if (kind === '₹' && d >= min && min > 0) {
      e.minOrder = 'Must be more than the discount.';
    }
    if (limit && !(Number(limit) >= 1)) {
      e.limit = 'Leave empty for no limit.';
    }
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    setBusy(true);
    try {
      const nextValidTill = clearExpiry
        ? 'No expiry'
        : ends
          ? formatDate(ends, { year: false, pad: false })
          : coupon.validTill;
      await offersApi.updateCoupon(coupon, {
        usedOn,
        off: kind === '%' ? `${d}%` : `₹${d}`,
        minOrder: min,
        limit: limit ? Number(limit) : null,
        validTill: nextValidTill,
        expiresAt: clearExpiry ? null : ends ? `${ends}T23:59:59Z` : undefined,
      });
      toast.success(`${coupon.code} updated.`);
      onClose();
    } catch (err) {
      setErrors({ discount: err instanceof Error ? err.message : 'Could not update coupon.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      heading={`Edit coupon · ${coupon.code}`}
      width={480}
      fillFooter
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={busy} onClick={save}>
            Save coupon
          </Button>
        </>
      }
    >
      <FieldGroup label="Use on">
        <Tabs<UsedOn>
          ariaLabel="Use on"
          value={usedOn}
          onChange={setUsedOn}
          items={[
            { key: 'Store', label: 'Store' },
            { key: 'Pooja', label: 'Pooja' },
            { key: 'Both', label: 'Both' },
          ]}
        />
      </FieldGroup>
      <div className="form-grid">
        <TextField
          label="Discount"
          value={discount}
          onChange={(v) => { setDiscount(v.replace(/\D/g, '')); clear('discount'); }}
          inputMode="numeric"
          suffix={
            <button
              type="button"
              className="t-link"
              onClick={() => setKind(kind === '%' ? '₹' : '%')}
              aria-label={`Discount in ${kind === '%' ? 'percent' : 'rupees'}; switch`}
            >
              {kind}
            </button>
          }
          error={errors.discount}
        />
        <TextField
          label="Min order"
          value={minOrder}
          onChange={(v) => { setMinOrder(v.replace(/\D/g, '')); clear('minOrder'); }}
          inputMode="numeric"
          suffix="₹"
          error={errors.minOrder}
        />
        <TextField
          label="Usage limit"
          value={limit}
          onChange={(v) => { setLimit(v.replace(/\D/g, '')); clear('limit'); }}
          inputMode="numeric"
          placeholder="No limit"
          error={errors.limit}
        />
        <TextField
          label="Valid till"
          type="date"
          value={ends}
          onChange={(v) => { setEnds(v); setClearExpiry(false); }}
          hint={clearExpiry ? 'No expiry' : `Current: ${coupon.validTill}`}
        />
      </div>
      {coupon.validTill !== 'No expiry' && !ends && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <input
            type="checkbox"
            checked={clearExpiry}
            onChange={(e) => setClearExpiry(e.target.checked)}
          />
          Remove expiry date (set to No expiry)
        </label>
      )}
    </Modal>
  );
}
