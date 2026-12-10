import { useState, type FormEvent } from 'react';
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
  const coupons = useStore(db.coupons);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<AstrologerOffer | null>(null);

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
        <KpiCard label="Astrologers using offers" value="64" hint="Of 128" />
        <KpiCard label="Coupons live" value={liveCoupons} valueTone="success" hint="Store & pooja" />
        <KpiCard label="Coupon discount (Nov)" value="₹18,420" hint="On 612 orders" />
      </KpiRow>

      <Card title="Astrologer offers" actions={<span className="t-small-muted">Shown in the Partner app Offers screen</span>}>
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
              width: 70,
              align: 'center',
              render: (o) => (
                <RowActions>
                  <Toggle
                    checked={o.live}
                    label={`${o.name} live`}
                    onChange={async (v) => {
                      await offersApi.setOfferLive(o.id, v);
                      toast.success(v ? `${o.name} is live in the Partner app.` : `${o.name} is turned off.`);
                    }}
                  />
                </RowActions>
              ),
            },
            {
              key: 'e',
              header: 'Actions',
              srHeader: true,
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
                align: 'center',
                render: (c) => (
                  <RowActions>
                    <Toggle
                      checked={c.live}
                      label={`${c.code} live`}
                      disabled={!c.live && c.limit !== null && c.used >= c.limit}
                      onChange={async (v) => {
                        await offersApi.setCouponLive(c.code, v);
                        toast.success(v ? `${c.code} is live.` : `${c.code} is paused.`);
                      }}
                    />
                  </RowActions>
                ),
              },
            ]}
          />
        </Card>
        <NewCouponCard />
      </div>

      {editing && <EditOfferDialog offer={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function NewCouponCard() {
  const toast = useToast();
  const [code, setCode] = useState('');
  const [usedOn, setUsedOn] = useState<UsedOn>('Store');
  const [kind, setKind] = useState<DiscountKind>('%');
  const [discount, setDiscount] = useState('');
  const [minOrder, setMinOrder] = useState('');
  const [limit, setLimit] = useState('');
  const [perUser, setPerUser] = useState('1');
  const [starts, setStarts] = useState('2026-12-08');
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
      await offersApi.createCoupon({
        code,
        usedOn,
        off: kind === '%' ? `${d}%` : `₹${d}`,
        minOrder: min,
        used: 0,
        limit: limit ? Number(limit) : null,
        validTill: ends ? formatDate(ends, { year: false, pad: false }) : 'No end',
        live: starts <= '2026-12-07',
      });
      toast.success(`${code} created${starts > '2026-12-07' ? ` and goes live on ${formatDate(starts)}` : ''}.`);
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
          <TextField label="Starts" type="date" value={starts} min="2026-12-07" onChange={(v) => { setStarts(v); clear('starts'); }} error={errors.starts} />
          <TextField label="Ends" type="date" value={ends} min={starts} onChange={(v) => { setEnds(v); clear('ends'); }} error={errors.ends} />
        </div>
        <Button variant="primary" type="submit" block loading={busy}>
          Create coupon
        </Button>
      </form>
    </Card>
  );
}

function EditOfferDialog({ offer, onClose }: { offer: AstrologerOffer; onClose: () => void }) {
  const toast = useToast();
  const [value, setValue] = useState(offer.value);
  const [dates, setDates] = useState(offer.dates);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      open
      onClose={onClose}
      heading={`Edit offer · ${offer.name}`}
      width={480}
      fillFooter
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={async () => {
              if (!value.trim() || !dates.trim()) {
                setError('Value and dates are both required.');
                return;
              }
              setBusy(true);
              await offersApi.updateOffer(offer.id, { value: value.trim(), dates: dates.trim() });
              setBusy(false);
              toast.success(`${offer.name} updated.`);
              onClose();
            }}
          >
            Save offer
          </Button>
        </>
      }
    >
      <p className="t-secondary">{offer.sub}. Who gets it: {offer.who}.</p>
      <TextField label="Value" value={value} onChange={(v) => { setValue(v); setError(undefined); }} placeholder="20% off" error={error} />
      <TextField label="Dates" value={dates} onChange={(v) => { setDates(v); setError(undefined); }} placeholder="Always, or 13 – 15 Jan 2027" />
    </Modal>
  );
}
