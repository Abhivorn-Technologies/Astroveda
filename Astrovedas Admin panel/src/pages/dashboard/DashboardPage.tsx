import { useMemo, useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { CountBadge, Pill } from '../../components/common/Pill';
import { DataTable, Who } from '../../components/tables/DataTable';
import { useNavCounts } from '../../hooks/useNavCounts';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { db } from '../../services/db';
import { downloadCSV } from '../../utils/csv';
import { useStore } from '../../utils/store';
import { cx } from '../../utils/format';
import { rateLabel } from '../../utils/sessions';
import styles from './Dashboard.module.css';

type Range = '14' | '30' | '12m';
type Rank = 'earned' | 'minutes' | 'rating';

/** Bar heights (px) as drawn in Figma for the 14-day view. */
const REVENUE: Record<Range, Array<{ label: string; h: number }>> = {
  '14': [
    ['24', 123], ['25', 139], ['26', 115], ['27', 161], ['28', 153], ['29', 179], ['30', 190],
    ['1', 143], ['2', 169], ['3', 175], ['4', 186], ['5', 200], ['6', 192], ['7', 218],
  ].map(([label, h]) => ({ label: String(label), h: Number(h) })),
  '30': Array.from({ length: 30 }, (_, i) => ({
    label: String(((i + 7) % 30) + 1),
    h: 110 + Math.round(60 * Math.abs(Math.sin(i * 0.7))) + i * 2,
  })),
  '12m': ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((label, i) => ({
    label,
    h: 90 + i * 11,
  })),
};

const SUMMARY: Record<Range, string> = {
  '14': 'This week ₹11.9L',
  '30': 'This month ₹48.2L',
  '12m': 'This year ₹4.6Cr',
};

const TOP = [
  { name: 'Guruji Anand', skills: 'Love · Career', sessions: 412, minutes: 3980, rating: 4.9, repeat: '41%', earned: 79600 },
  { name: 'Acharya Ramesh', skills: 'Vedic · Vastu', sessions: 388, minutes: 3412, rating: 4.9, repeat: '38%', earned: 37532 },
  { name: 'Dr. Kavita Sharma', skills: 'Numerology · Tarot', sessions: 301, minutes: 2705, rating: 4.8, repeat: '33%', earned: 40575 },
];

/** Figma: A01 Dashboard */
export default function DashboardPage() {
  const toast = useToast();
  const counts = useNavCounts();
  const live = useStore(db.liveSessions);
  const [range, setRange] = useState<Range>('14');
  const [rank, setRank] = useState<Rank>('earned');
  const bars = REVENUE[range];

  const top = useMemo(() => {
    if (rank === 'earned') return TOP;
    if (rank === 'minutes') return [...TOP].sort((a, b) => b.minutes - a.minutes);
    return [...TOP].sort((a, b) => b.rating - a.rating || b.sessions - a.sessions);
  }, [rank]);

  const chat = live.filter((s) => s.mode === 'Chat').length;

  const downloadReport = () => {
    downloadCSV(
      'astrovedas-daily-report.csv',
      ['Metric', 'Value'],
      [
        ['Users', '12,480'],
        ['Astrologers online', '46 / 128'],
        ['Consultations today', '1,284'],
        ['Revenue today', '₹1,82,400'],
        ['Premium members', '2,140'],
        ['Pending approvals', counts.approvals],
        ['Live sessions', live.length],
      ],
    );
    toast.success('Report downloaded.');
  };

  return (
    <div className="stack">
      <PageHeader
        title="Good morning, Admin"
        subtitle="Here is what needs you today."
        actions={
          <>
            <Button onClick={downloadReport}>Download report</Button>
            <Button variant="primary" onClick={() => navigate('/notices?new=1')}>
              Send notice
            </Button>
          </>
        }
      />

      <KpiRow cols={6}>
        <KpiCard label="Users" value="12,480" hint="+320 this week" onClick={() => navigate('/users')} />
        <KpiCard label="Astrologers online" value="46 / 128" valueTone="success" hint={`${live.length} in a session now`} onClick={() => navigate('/astrologers')} />
        <KpiCard label="Consultations today" value="1,284" hint="Chat 902 · Call 382" onClick={() => navigate('/live-sessions/history')} />
        <KpiCard label="Revenue today" value="₹1,82,400" valueTone="primary" hint="Recharges, orders, Premium" onClick={() => navigate('/payments')} />
        <KpiCard label="Premium members" value="2,140" hint="+58 this week · 31 referred" onClick={() => navigate('/premium')} />
        <KpiCard label="Pending approvals" value={counts.approvals} valueTone="danger" hint="Number, bank and deletion requests" onClick={() => navigate('/approvals')} />
      </KpiRow>

      <div className="split">
        <Card
          className={styles.revenueCard}
          title={range === '12m' ? 'Revenue, last 12 months' : `Revenue, last ${range} days`}
          actions={
            <Tabs<Range>
              ariaLabel="Revenue range"
              value={range}
              onChange={setRange}
              items={[
                { key: '14', label: '14 days' },
                { key: '30', label: '30 days' },
                { key: '12m', label: '12 months' },
              ]}
            />
          }
        >
          <div className={styles.chart} role="img" aria-label={`Revenue bar chart, ${SUMMARY[range]}`}>
            {bars.map((b, i) => (
              <div className={styles.bar} key={`${range}-${i}`}>
                <div className={cx(styles.barRect, i === bars.length - 1 && styles.barLast)} style={{ height: b.h }} />
                <span className={styles.barLabel}>{b.label}</span>
              </div>
            ))}
          </div>
          <div className={styles.legend}>
            <strong>{SUMMARY[range]}</strong>
            <span>Consultations 68%</span>
            <span>Store 14%</span>
            <span>Pooja 11%</span>
            <span>Premium 7%</span>
          </div>
        </Card>

        <div className={styles.rightCol}>
          <Card title="Orders" tight>
            <button type="button" className={styles.actionRow} onClick={() => navigate('/store/orders')}>
              <CountBadge>{counts.store}</CountBadge>
              <span className="stack-8" style={{ gap: 1 }}>
                <span className="t-strong">Store orders</span>
                <span className="t-muted">{counts.store} to pack · 3 out for delivery</span>
              </span>
              <span className={styles.actionLink}>Open ›</span>
            </button>
            <button type="button" className={styles.actionRow} onClick={() => navigate('/pooja-orders')}>
              <CountBadge>{counts.pooja}</CountBadge>
              <span className="stack-8" style={{ gap: 1 }}>
                <span className="t-strong">Pooja orders</span>
                <span className="t-muted">{counts.pooja} to call · 18 scheduled this week</span>
              </span>
              <span className={styles.actionLink}>Open ›</span>
            </button>
          </Card>
          <Card title="Needs your action" tight>
            <button type="button" className={styles.actionRow} onClick={() => navigate('/approvals')}>
              <CountBadge>{counts.approvals}</CountBadge>
              <span className="stack-8" style={{ gap: 1 }}>
                <span className="t-strong">Number, bank &amp; deletions</span>
                <span className="t-muted">Approvals</span>
              </span>
              <span className={styles.actionLink}>Review ›</span>
            </button>
            <button type="button" className={styles.actionRow} onClick={() => navigate('/support')}>
              <CountBadge>{counts.support}</CountBadge>
              <span className="stack-8" style={{ gap: 1 }}>
                <span className="t-strong">Open support issues</span>
                <span className="t-muted">Support</span>
              </span>
              <span className={styles.actionLink}>Review ›</span>
            </button>
          </Card>
        </div>
      </div>

      <div className="split">
        <Card
          title="Live now"
          subtitle={`${live.length} sessions`}
          actions={
            <button type="button" className="t-link" onClick={() => navigate('/live-sessions')}>
              View all ›
            </button>
          }
        >
          <DataTable
            rows={live.slice(0, 3)}
            rowKey={(r) => r.id}
            minWidth={560}
            onRowClick={() => navigate('/live-sessions')}
            empty={{ title: 'No live sessions', body: 'Sessions appear here as soon as they start.' }}
            columns={[
              { key: 'a', header: 'Astrologer', width: 210, render: (r) => <Who name={r.astrologerName} sub={`ID ${r.astrologerId}`} /> },
              { key: 'c', header: 'Client', width: 140, render: (r) => r.clientName },
              { key: 't', header: 'Type', width: 90, render: (r) => <Pill tone={r.mode === 'Call' ? 'success' : 'neutral'}>{r.mode}</Pill> },
              { key: 'r', header: 'Running', width: 100, render: (r) => r.running },
              { key: 'rate', header: 'Rate', width: 120, align: 'right', render: (r) => rateLabel(r) },
            ]}
          />
          <span className="visually-hidden">{chat} chat sessions</span>
        </Card>

        <Card title="December settlement" actions={<Pill tone="warning">Runs 1–5 Jan</Pill>} style={{ gap: 17 }}>
          <span className={styles.bigNumber}>₹4,82,300</span>
          <p className="t-secondary">Earned so far by 128 astrologers: consultations, remedy and referral commission.</p>
          <div className={styles.progress} role="progressbar" aria-valuenow={7} aria-valuemin={0} aria-valuemax={31} aria-label="Day 7 of 31">
            <span style={{ width: `${(7 / 31) * 100}%` }} />
          </div>
          <span className="t-small-muted">Day 7 of 31 · November settled on 3 Dec (₹3,94,120)</span>
          <div>
            <Button onClick={() => navigate('/settlements')}>Open settlements</Button>
          </div>
        </Card>
      </div>

      <Card
        title="Top astrologers this month"
        actions={
          <Tabs<Rank>
            ariaLabel="Rank astrologers by"
            value={rank}
            onChange={setRank}
            items={[
              { key: 'earned', label: 'Earned' },
              { key: 'minutes', label: 'Minutes' },
              { key: 'rating', label: 'Rating' },
            ]}
          />
        }
      >
        <DataTable
          rows={top}
          rowKey={(r) => r.name}
          minWidth={760}
          onRowClick={(r) => {
            const a = db.astrologers.get().find((x) => x.name === r.name);
            if (a) navigate(`/astrologers/${a.id}`);
          }}
          columns={[
            { key: 'a', header: 'Astrologer', width: 300, render: (r) => <Who name={r.name} sub={r.skills} /> },
            { key: 's', header: 'Sessions', width: 140, align: 'right', render: (r) => r.sessions },
            { key: 'm', header: 'Minutes', width: 140, align: 'right', render: (r) => r.minutes.toLocaleString('en-IN') },
            { key: 'r', header: 'Rating', width: 120, align: 'right', render: (r) => r.rating },
            { key: 'p', header: 'Repeat', width: 120, align: 'right', render: (r) => r.repeat },
            { key: 'e', header: 'Earned', align: 'right', render: (r) => <span className="t-strong">₹{r.earned.toLocaleString('en-IN')}</span> },
          ]}
        />
      </Card>
    </div>
  );
}
