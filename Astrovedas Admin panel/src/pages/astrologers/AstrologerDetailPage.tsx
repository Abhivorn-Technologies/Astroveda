import { useMemo, useState } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { DetailList, EmptyState, Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { ConfirmDialog } from '../../components/modals/ConfirmDialog';
import { DataTable, TwoLine } from '../../components/tables/DataTable';
import { DAILY_TARGET_MIN } from '../../constants/catalogue';
import { useToast } from '../../hooks/useToast';
import { navigate, useParams } from '../../routes/router';
import { astrologersApi } from '../../services/api';
import { db } from '../../services/db';
import type { Astrologer, PremiumSubscription, RemedySuggestion, SessionRecord, Settlement, SettlementHistoryRow } from '../../types';
import { ASTRO_STATUS_TONE, formatHours } from '../../utils/astrologers';
import { cx, formatDate, formatINR, formatPartnerId } from '../../utils/format';
import { useStore } from '../../utils/store';
import NotFoundPage from '../NotFoundPage';
import styles from './Astrologers.module.css';

type Tab = 'earnings' | 'sessions' | 'remedies' | 'referrals' | 'reviews' | 'notices';

interface EarningRow {
  key: string;
  month: string;
  minutes: number;
  consultations: number;
  remedy: number;
  referral: number;
  settled: string;
  utr?: string;
}

interface DayBucket {
  iso: string;
  label: string;
}

function getLast7Days(): DayBucket[] {
  const now = new Date();
  const out: DayBucket[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - offset);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    out.push({
      iso: `${yyyy}-${mm}-${dd}`,
      label: offset === 0 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short' }),
    });
  }
  return out;
}

function parseAmount(value?: string | number | null): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (!value) return 0;
  const num = Number(String(value).replace(/[^\d.-]/g, ''));
  return Number.isFinite(num) ? num : 0;
}

function monthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function buildEarnings(
  a: Astrologer,
  sessions: SessionRecord[],
  remedies: RemedySuggestion[],
  referrals: PremiumSubscription[],
  pendingSettlements: Settlement[],
  settledHistory: SettlementHistoryRow[],
): EarningRow[] {
  const curKey = currentMonthKey();
  const buckets = new Map<string, { minutes: number; consultations: number; remedy: number; referral: number }>();
  const ensure = (key: string) => {
    let b = buckets.get(key);
    if (!b) {
      b = { minutes: 0, consultations: 0, remedy: 0, referral: 0 };
      buckets.set(key, b);
    }
    return b;
  };

  ensure(curKey);

  for (const s of sessions) {
    const key = s.date ? s.date.slice(0, 7) : curKey;
    const b = ensure(key);
    b.minutes += s.minutes;
    b.consultations += s.amount;
  }

  for (const r of remedies) {
    if (r.status === 'Accepted' || r.status === 'Ordered') {
      ensure(curKey).remedy += parseAmount(r.commission);
    }
  }

  for (const ref of referrals) {
    ensure(curKey).referral += ref.commission || 0;
  }

  const pending = pendingSettlements.find((s) => s.astrologerId === a.id || s.astrologerName === a.name);
  const histMatch = settledHistory.find((h) => h.astrologerId === a.id || h.astrologerName === a.name);

  return [...buckets.entries()]
    .sort(([k1], [k2]) => k2.localeCompare(k1))
    .map(([key, b]) => {
      const total = b.consultations + b.remedy + b.referral;
      if (key === curKey) {
        const pendingTotal = pending ? pending.consultations + pending.remedy + pending.referral : 0;
        return {
          key,
          month: monthLabel(key),
          ...b,
          settled: pending ? `${pending.status} · ${formatINR(pendingTotal)}` : total > 0 ? 'Not settled yet' : 'No earnings yet',
        };
      }
      return {
        key,
        month: monthLabel(key),
        ...b,
        settled: histMatch?.settled != null ? `${formatINR(histMatch.settled)}${histMatch.settledOn ? ` · ${histMatch.settledOn}` : ''}` : total > 0 ? 'Settled' : '—',
        utr: histMatch?.utr ?? undefined,
      };
    });
}

/** Figma: A07 Astrologer detail */
export default function AstrologerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const astrologers = useStore(db.astrologers);
  const history = useStore(db.sessionHistory);
  const suggestions = useStore(db.remedySuggestions);
  const premium = useStore(db.premium);
  const settlements = useStore(db.settlements);
  const settlementHistory = useStore(db.settlementHistory);
  const notices = useStore(db.notices);
  const [tab, setTab] = useState<Tab>('earnings');
  const [confirmPause, setConfirmPause] = useState(false);

  const a = astrologers.find((x) => x.id === id);

  const days = useMemo(() => getLast7Days(), []);
  const sessions = useMemo(() => (a ? history.filter((h) => h.astrologerId === a.id) : []), [history, a]);
  const remedies = useMemo(() => (a ? suggestions.filter((s) => s.astrologerId === a.id) : []), [suggestions, a]);
  const referrals = useMemo(
    () => (a && a.referralId && a.referralId !== '—' ? premium.filter((p) => p.referralId === a.referralId) : []),
    [premium, a],
  );
  const astroNotices = useMemo(
    () =>
      a
        ? notices.filter(
            (n) =>
              n.sentTo === 'All astrologers' ||
              n.sentTo === 'Everyone' ||
              n.sentTo.includes(a.name) ||
              n.sentTo.includes(a.id),
          )
        : [],
    [notices, a],
  );

  const hours = useMemo(() => {
    if (!a) return days.map(() => 0);
    return days.map((d, idx) => {
      if (idx === days.length - 1 && a.hoursToday > 0) {
        return Math.round((a.hoursToday / 60) * 10) / 10;
      }
      const mins = sessions.filter((s) => s.date === d.iso).reduce((sum, s) => sum + s.minutes, 0);
      return Math.round((mins / 60) * 10) / 10;
    });
  }, [a, days, sessions]);

  const earnings = useMemo(
    () => (a ? buildEarnings(a, sessions, remedies, referrals, settlements, settlementHistory) : []),
    [a, sessions, remedies, referrals, settlements, settlementHistory],
  );

  if (!a) return <NotFoundPage />;

  const paused = a.status === 'Paused';
  const curKey = currentMonthKey();
  const curMonthShort = new Date().toLocaleDateString('en-IN', { month: 'short' });
  const curSessions = sessions.filter((s) => !s.date || s.date.startsWith(curKey));
  const curChatCount = curSessions.filter((s) => s.mode === 'Chat').length;
  const curCallCount = curSessions.filter((s) => s.mode === 'Call').length;

  const curEarning = earnings[0] ?? {
    key: curKey,
    month: monthLabel(curKey),
    minutes: 0,
    consultations: 0,
    remedy: 0,
    referral: 0,
    settled: 'Not settled yet',
  };
  const curTotal = curEarning.consultations + curEarning.remedy + curEarning.referral;

  const belowDays = hours.filter((h) => h * 60 < DAILY_TARGET_MIN).length;
  const totalWeekMins = Math.round(hours.reduce((s, h) => s + h, 0) * 60);
  const missedCount = sessions.filter((s) => s.endReason === 'Missed').length;
  const acceptanceRate = sessions.length > 0 ? `${Math.round(((sessions.length - missedCount) / sessions.length) * 100)}%` : '—';

  const userSessionCounts = new Map<string, number>();
  for (const s of sessions) {
    userSessionCounts.set(s.userId, (userSessionCounts.get(s.userId) ?? 0) + 1);
  }
  const uniqueUsers = userSessionCounts.size;
  const repeatUsers = [...userSessionCounts.values()].filter((c) => c > 1).length;
  const repeatRate = uniqueUsers > 0 ? `${Math.round((repeatUsers / uniqueUsers) * 100)}%` : '—';

  const acceptedRemedies = remedies.filter((r) => r.status === 'Accepted' || r.status === 'Ordered').length;
  const isLive = a.status === 'Online' || a.status === 'In session';

  return (
    <div className="stack">
      <PageHeader
        back={{ label: 'Astrologers', to: '/astrologers' }}
        title={a.name}
        subtitle={`Partner ID ${formatPartnerId(a.id)} · joined ${formatDate(a.joined)}`}
        actions={
          <>
            <Button onClick={() => navigate(`/notices?new=1&to=${a.id}`)}>Send notice</Button>
            <Button variant={paused ? 'successSoft' : 'dangerSoft'} onClick={() => setConfirmPause(true)}>
              {paused ? 'Resume account' : 'Pause account'}
            </Button>
            <Button variant="primary" onClick={() => navigate(`/astrologers/${a.id}/edit`)}>
              Edit
            </Button>
          </>
        }
      />

      <div className="split-reverse">
        <div className="stack">
          <Card>
            <div className="row" style={{ gap: 12 }}>
              <Avatar name={a.name} size={48} />
              <TwoLine main={<span className="t-extra">{a.name}</span>} sub={a.skills.length ? a.skills.join(' · ') : 'No skills listed'} />
            </div>
            <div>
              <Pill tone={ASTRO_STATUS_TONE[a.status]} dot>
                {a.status === 'Online' ? 'Online · Chat and Call on' : a.status}
              </Pill>
            </div>
            <DetailList
              variant="plain"
              items={[
                { label: 'Mobile', value: a.mobile },
                { label: 'Rate (chat & call)', value: `₹${a.rate}/min` },
                {
                  label: 'Remedy commission',
                  value: a.remedyCommission !== undefined ? `${a.remedyCommission}%` : 'Set per remedy',
                },
                { label: 'Referral ID', value: a.referralId },
                { label: 'Daily target', value: '4 h minimum' },
                {
                  label: 'Settlement bank',
                  value: a.bank && a.bank !== '—' ? <span className="c-success">{a.bank} ✓</span> : 'Not added',
                },
                { label: 'Rating', value: a.reviews ? `${a.rating} · ${a.reviews.toLocaleString('en-IN')} reviews` : 'No reviews yet' },
              ]}
            />
          </Card>
          <Card title="This week">
            <DetailList
              variant="plain"
              items={[
                { label: 'Online hours', value: `${formatHours(totalWeekMins)} · target 28h` },
                { label: 'Accepted requests', value: acceptanceRate },
                { label: 'Missed requests', value: missedCount > 0 ? <span className="c-warning">{missedCount}</span> : '0' },
                { label: 'Repeat clients', value: repeatRate },
              ]}
            />
          </Card>
        </div>

        <div className="stack" style={{ minWidth: 0 }}>
          <KpiRow cols={4}>
            <KpiCard label={`${curMonthShort} earned so far`} value={formatINR(curTotal)} valueTone="primary" hint={curEarning.settled} />
            <KpiCard label="Sessions this month" value={curSessions.length} hint={`Chat ${curChatCount} · Call ${curCallCount}`} />
            <KpiCard label="Remedies accepted" value={`${acceptedRemedies} of ${remedies.length}`} hint={`${formatINR(curEarning.remedy)} commission`} />
            <KpiCard label="Premium referrals" value={referrals.length} hint={`${formatINR(curEarning.referral)} commission`} />
          </KpiRow>

          <Card
            title="Working hours · last 7 days"
            subtitle="Time online with Chat or Call on. Target 4 h a day."
            stackedTitle
            actions={
              <div className="stack-8" style={{ gap: 4, alignItems: 'flex-end' }}>
                <span className="t-strong">
                  Today {formatHours(a.hoursToday)}
                  {isLive ? ' · online now' : ' · not online'}
                </span>
                <Pill tone={belowDays ? 'warning' : 'success'}>
                  {belowDays ? `${belowDays} day${belowDays > 1 ? 's' : ''} below 4 h` : 'On target every day'}
                </Pill>
              </div>
            }
          >
            <HoursChart hours={hours} days={days} />
            <p className="t-small-muted">
              A red warning appears on the Astrologers list if this astrologer stays below 4 h for 3 days in a row, or is inactive for 3 days.
            </p>
          </Card>

          <Card
            title={
              <Tabs<Tab>
                ariaLabel="Astrologer records"
                value={tab}
                onChange={setTab}
                items={[
                  { key: 'earnings', label: 'Earnings & settlements' },
                  { key: 'sessions', label: 'Sessions' },
                  { key: 'remedies', label: 'Remedies' },
                  { key: 'referrals', label: 'Referrals' },
                  { key: 'reviews', label: 'Reviews' },
                  { key: 'notices', label: 'Notices' },
                ]}
              />
            }
          >
            {tab === 'earnings' && (
              <DataTable
                rows={earnings}
                rowKey={(r) => r.key}
                minWidth={660}
                columns={[
                  { key: 'm', header: 'Month', width: 90, render: (r) => <span className="t-strong">{r.month}</span> },
                  { key: 'min', header: 'Minutes', width: 80, align: 'right', render: (r) => r.minutes.toLocaleString('en-IN') },
                  { key: 'c', header: 'Consultations', width: 110, align: 'right', render: (r) => formatINR(r.consultations) },
                  { key: 'r', header: 'Remedy', width: 80, align: 'right', render: (r) => formatINR(r.remedy) },
                  { key: 'rf', header: 'Referral', width: 80, align: 'right', render: (r) => formatINR(r.referral) },
                  { key: 't', header: 'Total', width: 90, align: 'right', render: (r) => <span className="t-strong">{formatINR(r.consultations + r.remedy + r.referral)}</span> },
                  {
                    key: 's',
                    header: 'Settled',
                    render: (r) =>
                      r.utr ? (
                        <TwoLine main={<span className="c-success">{r.settled}</span>} sub={r.utr} />
                      ) : (
                        <Pill tone={r.settled.startsWith('No ') || r.settled === '—' ? 'muted' : 'warning'}>{r.settled}</Pill>
                      ),
                  },
                ]}
              />
            )}
            {tab === 'sessions' && (
              <DataTable
                rows={sessions}
                rowKey={(s) => s.id}
                minWidth={600}
                empty={{ title: 'No sessions in this period' }}
                columns={[
                  { key: 'id', header: 'Session', width: 100, render: (s) => <span className="t-strong">{s.id}</span> },
                  { key: 'u', header: 'User', width: 120, render: (s) => s.userName },
                  { key: 'm', header: 'Mode', width: 80, render: (s) => s.mode },
                  { key: 'min', header: 'Minutes', width: 80, align: 'right', render: (s) => s.minutes },
                  { key: 'a', header: 'Amount', width: 90, align: 'right', render: (s) => formatINR(s.amount) },
                  { key: 'r', header: 'End reason', render: (s) => s.endReason },
                ]}
              />
            )}
            {tab === 'remedies' && (
              <DataTable
                rows={remedies}
                rowKey={(r) => r.id}
                minWidth={600}
                empty={{ title: 'No remedies suggested' }}
                columns={[
                  { key: 'r', header: 'Remedy', width: 200, render: (r) => <TwoLine main={r.remedy} sub="Pooja" /> },
                  { key: 'c', header: 'Client', width: 110, render: (r) => r.clientName },
                  { key: 'p', header: 'Price', width: 90, align: 'right', render: (r) => r.price },
                  { key: 's', header: 'Status', width: 100, render: (r) => <Pill tone="muted">{r.status}</Pill> },
                  { key: 'cm', header: 'Commission', align: 'right', render: (r) => r.commission },
                ]}
              />
            )}
            {tab === 'referrals' && (
              <DataTable
                rows={referrals}
                rowKey={(r) => r.userId}
                minWidth={560}
                empty={{ title: 'No Premium referrals yet' }}
                columns={[
                  { key: 'u', header: 'User', width: 160, render: (r) => <TwoLine main={r.userName} sub={r.userId} /> },
                  { key: 'p', header: 'Plan', width: 100, render: (r) => `${r.plan} · ₹${r.amount}` },
                  { key: 'd', header: 'Date', width: 90, render: (r) => r.date },
                  { key: 'c', header: 'Commission', align: 'right', render: (r) => (r.commission ? formatINR(r.commission) : '—') },
                ]}
              />
            )}
            {tab === 'reviews' && (
              <EmptyState
                title={a.reviews ? 'Reviews are read-only' : 'No reviews yet'}
                body={
                  a.reviews
                    ? `${a.reviews.toLocaleString('en-IN')} reviews · average ${a.rating}. Review moderation is not part of this admin design.`
                    : 'Reviews from completed consultations will appear here.'
                }
              />
            )}
            {tab === 'notices' && (
              <DataTable
                rows={astroNotices}
                rowKey={(n) => n.id}
                minWidth={560}
                empty={{ title: 'No notices sent' }}
                columns={[
                  { key: 's', header: 'Subject', width: 260, render: (n) => <TwoLine main={n.subject} sub={n.sentLabel} /> },
                  {
                    key: 't',
                    header: 'Type',
                    width: 140,
                    render: (n) => <Pill tone={n.type === 'Warning' ? 'danger' : n.type === 'Action required' ? 'warning' : 'info'}>{n.type}</Pill>,
                  },
                  { key: 'r', header: 'Status', render: (n) => <span className="t-muted">{n.read} / {n.total} read</span> },
                ]}
              />
            )}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmPause}
        onClose={() => setConfirmPause(false)}
        title={paused ? `Resume ${a.name}?` : `Pause ${a.name}?`}
        description={
          paused
            ? 'The account goes back to Offline. The astrologer can turn Chat and Call on again from the Partner app.'
            : 'Chat and Call are switched off and the profile is hidden from users until you resume it. Earnings so far are still settled.'
        }
        confirmLabel={paused ? 'Resume account' : 'Pause account'}
        confirmVariant={paused ? 'primary' : 'danger'}
        iconTone={paused ? 'success' : 'danger'}
        onConfirm={async () => {
          await astrologersApi.setPaused(a.id, !paused);
          toast.success(paused ? `${a.name} is active again.` : `${a.name} is paused.`);
          setConfirmPause(false);
        }}
      />
    </div>
  );
}

function HoursChart({ hours, days }: { hours: number[]; days: DayBucket[] }) {
  const max = 8;
  return (
    <div className={styles.chart} role="img" aria-label={`Online hours for the last 7 days: ${hours.map((h, i) => `${days[i].label} ${h.toFixed(1)} hours`).join(', ')}`}>
      <div className={styles.yAxis} aria-hidden>
        {[0, 2, 4, 6, 8].map((v) => (
          <span key={v}>{v}h</span>
        ))}
      </div>
      <div className={styles.plot}>
        <div className={styles.target} style={{ bottom: `calc(20px + (100% - 20px) * ${4 / max})` }} aria-hidden>
          <span className={styles.targetLabel}>4 h target</span>
        </div>
        {hours.map((h, i) => {
          const today = i === hours.length - 1;
          return (
            <div className={styles.col} key={days[i].iso}>
              <span className={styles.colValue}>{h.toFixed(1)}h</span>
              <span
                className={cx(styles.colBar, !today && h < 4 && styles.colBelow, today && styles.colToday)}
                style={{ height: `${(Math.min(h, max) / max) * 100}%`, maxHeight: 'calc(100% - 22px)' }}
              />
              <span className={styles.colLabel}>{days[i].label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
