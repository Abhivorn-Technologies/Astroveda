import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { DetailList, SearchInput, Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { TextField } from '../../components/forms/Field';
import { DataTable, TwoLine, Who } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { premiumApi } from '../../services/api';
import { db, topReferrers } from '../../services/db';
import { downloadCSV } from '../../utils/csv';
import { formatINR, includesText } from '../../utils/format';
import { useStore } from '../../utils/store';

type Source = 'all' | 'referred' | 'direct';

/** Figma: A12 Premium & referrals */
export default function PremiumPage() {
  const toast = useToast();
  const subs = useStore(db.premium);
  const plans = useStore(db.premiumPlans);
  const astrologers = useStore(db.astrologers);
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<Source>('all');

  const [yearly, setYearly] = useState(String(plans.yearly));
  const [monthly, setMonthly] = useState(String(plans.monthly));
  const [discount, setDiscount] = useState(String(plans.discount));
  const [planErrors, setPlanErrors] = useState<{ yearly?: string; monthly?: string; discount?: string }>({});
  const [savingPlans, setSavingPlans] = useState(false);

  const [commission, setCommission] = useState(String(plans.commission));
  const [commissionError, setCommissionError] = useState<string>();
  const [savingCommission, setSavingCommission] = useState(false);

  const rows = subs.filter(
    (s) =>
      includesText([s.userName, s.userId, s.referralId ?? '', s.referrer ?? ''], query) &&
      (source === 'all' || (source === 'referred' ? !!s.referralId : !s.referralId)),
  );

  const yearlyNum = Number(yearly) || 0;
  const discountNum = Number(discount) || 0;
  const commissionNum = Number(commission) || 0;

  const savePlans = async () => {
    const e: typeof planErrors = {};
    if (!(yearlyNum >= 1 && yearlyNum <= 100000)) e.yearly = 'Enter a price in rupees.';
    const m = Number(monthly);
    if (!(m >= 1 && m <= 100000)) e.monthly = 'Enter a price in rupees.';
    else if (m * 12 <= yearlyNum) e.monthly = '12 months should cost more than the yearly plan.';
    if (!(discountNum >= 0 && discountNum <= 50)) e.discount = 'Use 0 to 50%.';
    setPlanErrors(e);
    if (Object.keys(e).length) return;
    setSavingPlans(true);
    await premiumApi.savePlans({ yearly: yearlyNum, monthly: m, discount: discountNum });
    setSavingPlans(false);
    toast.success('Plans saved. New prices apply to the next purchase.');
  };

  const saveCommission = async () => {
    if (!(commissionNum >= 0 && commissionNum <= 50)) {
      setCommissionError('Use 0 to 50%.');
      return;
    }
    setSavingCommission(true);
    await premiumApi.saveCommission(commissionNum);
    setSavingCommission(false);
    toast.success(`Referral commission set to ${commissionNum}% for all astrologers.`);
  };

  const exportMembers = () => {
    downloadCSV(
      'premium-members.csv',
      ['User', 'User ID', 'Plan', 'Amount', 'Date', 'Referral ID', 'Referrer', 'Commission', 'Status'],
      rows.map((s) => [s.userName, s.userId, s.plan, s.amount, s.date, s.referralId ?? '', s.referrer ?? '', s.commission ?? '', s.status]),
    );
    toast.success(`${rows.length} members exported.`);
  };

  return (
    <div className="stack">
      <PageHeader
        title="Premium & referrals"
        subtitle="Plans, member benefits and the commission astrologers earn when users subscribe with their referral ID."
        actions={
          <>
            <SearchInput value={query} onChange={setQuery} placeholder="Search by user or referral ID" width={260} />
            <Button onClick={exportMembers}>Export members</Button>
          </>
        }
      />

      <KpiRow cols={4}>
        <KpiCard label="Premium members" value="2,140" hint={`Yearly plan · ₹${plans.yearly}`} />
        <KpiCard label="New this month" value="186" hint="58 this week" />
        <KpiCard label="Through referral" value="31%" valueTone="primary" hint="58 of 186 used an astrologer ID" />
        <KpiCard label="Referral commission" value="₹23,250" hint={`${plans.commission}% of each plan · paid in settlement`} />
      </KpiRow>

      <div className="split" style={{ ['--aside' as string]: '360px' }}>
        <div className="stack">
          <Card
            title="Recent subscriptions"
            actions={
              <Tabs<Source>
                ariaLabel="Subscription source"
                value={source}
                onChange={setSource}
                items={[
                  { key: 'all', label: 'All' },
                  { key: 'referred', label: 'Referred' },
                  { key: 'direct', label: 'Direct' },
                ]}
              />
            }
          >
            <DataTable
              rows={rows}
              rowKey={(s) => s.userId + s.date}
              minWidth={640}
              onRowClick={(s) => navigate(`/users/${s.userId}`)}
              empty={{ title: 'No subscriptions found' }}
              columns={[
                { key: 'u', header: 'User', width: 110, render: (s) => <TwoLine main={s.userName} sub={s.userId} /> },
                { key: 'p', header: 'Plan', width: 70, render: (s) => s.plan },
                { key: 'a', header: 'Amount', width: 70, align: 'right', render: (s) => formatINR(s.amount) },
                { key: 'd', header: 'Date', width: 70, render: (s) => s.date },
                { key: 'r', header: 'Referral ID', width: 140, render: (s) => (s.referralId ? <TwoLine main={s.referralId} sub={s.referrer} /> : '—') },
                { key: 'c', header: 'Commission', width: 90, align: 'right', render: (s) => (s.commission ? <span className="c-success t-strong">{formatINR(s.commission)}</span> : '—') },
                { key: 's', header: 'Status', render: (s) => <Pill tone={s.status === 'Active' ? 'success' : 'muted'}>{s.status}</Pill> },
              ]}
            />
          </Card>

          <Card title="Top referrers this month">
            <DataTable
              rows={topReferrers}
              rowKey={(r) => r.referralId}
              minWidth={560}
              onRowClick={(r) => {
                const a = astrologers.find((x) => x.referralId === r.referralId);
                if (a) navigate(`/astrologers/${a.id}`);
              }}
              columns={[
                { key: 'a', header: 'Astrologer', width: 240, render: (r) => <Who name={r.name} sub={r.referralId} /> },
                { key: 'r', header: 'Users referred', width: 120, align: 'right', render: (r) => r.referred },
                { key: 's', header: 'Subscribed', width: 110, align: 'right', render: (r) => r.subscribed },
                { key: 'c', header: 'Commission', align: 'right', render: (r) => <span className="t-strong">{formatINR(r.commission)}</span> },
              ]}
            />
          </Card>
        </div>

        <div className="stack">
          <Card title="Plans & benefits">
            <div className="form-grid">
              <TextField label="Yearly price" value={yearly} onChange={(v) => { setYearly(v.replace(/\D/g, '')); setPlanErrors((e) => ({ ...e, yearly: undefined })); }} inputMode="numeric" suffix="₹" error={planErrors.yearly} />
              <TextField label="Monthly price" value={monthly} onChange={(v) => { setMonthly(v.replace(/\D/g, '')); setPlanErrors((e) => ({ ...e, monthly: undefined })); }} inputMode="numeric" suffix="₹" error={planErrors.monthly} />
            </div>
            <TextField
              label="Category consultation discount"
              value={discount}
              onChange={(v) => { setDiscount(v.replace(/\D/g, '')); setPlanErrors((e) => ({ ...e, discount: undefined })); }}
              inputMode="numeric"
              suffix="%"
              error={planErrors.discount}
              hint={`₹200 category session becomes ₹${Math.round(200 * (1 - discountNum / 100))} for members.`}
            />
            <DetailList
              variant="plain"
              items={[
                { label: 'Premium videos', value: '124 unlocked for members' },
                { label: 'Plan', value: 'Yearly only' },
              ]}
            />
            <div>
              <Button variant="primary" size="md" loading={savingPlans} onClick={savePlans}>
                Save plans
              </Button>
            </div>
          </Card>

          <Card title="Referral commission" subtitle="25% of the plan price, same for all astrologers" stackedTitle>
            <div className="form-grid">
              <TextField
                label="Commission"
                value={commission}
                onChange={(v) => { setCommission(v.replace(/\D/g, '')); setCommissionError(undefined); }}
                inputMode="numeric"
                suffix="%"
                error={commissionError}
              />
              <TextField label={`On ₹${yearlyNum || plans.yearly} yearly plan`} value={String(Math.round(((yearlyNum || plans.yearly) * commissionNum) / 100))} readOnly suffix="₹" />
            </div>
            <DetailList
              variant="plain"
              items={[
                { label: 'Pay on renewals', value: 'Yes' },
                { label: 'Credit when', value: 'Payment succeeds' },
                { label: 'Paid in', value: 'Next monthly settlement' },
                { label: 'One ID per subscription', value: 'Yes' },
              ]}
            />
            <div>
              <Button variant="primary" size="md" loading={savingCommission} onClick={saveCommission}>
                Save commission
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
