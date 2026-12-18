import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Dropdown, Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { DataTable, RowActions, TwoLine, Who } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { db } from '../../services/db';
import type { RemedySuggestion, SuggestionStatus } from '../../types';
import { downloadCSV } from '../../utils/csv';
import { formatINR } from '../../utils/format';
import { useStore } from '../../utils/store';
import { RemediesTabs } from './RemediesTabs';

type StatusFilter = 'all' | 'New' | 'Ordered' | 'Declined' | 'Expired';

const TONE: Record<SuggestionStatus, 'info' | 'success' | 'muted' | 'danger'> = {
  New: 'info',
  Ordered: 'success',
  Accepted: 'success',
  Declined: 'danger',
  Expired: 'muted',
};

/** Figma: A42 Suggested remedies (tab "Suggested by astrologers") */
export default function SuggestedRemediesPage() {
  const toast = useToast();
  const suggestions = useStore(db.remedySuggestions);
  const remedies = useStore(db.remedies);
  const orders = useStore(db.remedyOrders);
  const [period, setPeriod] = useState('month');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [astro, setAstro] = useState('all');

  const orderedCount = suggestions.filter((s) => s.status === 'Ordered' || s.status === 'Accepted').length;
  const waitingCount = suggestions.filter((s) => s.status === 'New').length;
  const declinedOrExpiredCount = suggestions.filter((s) => s.status === 'Declined' || s.status === 'Expired').length;
  const orderPct = suggestions.length ? Math.round((orderedCount / suggestions.length) * 100) : 0;

  const topAstrologers = Object.values(
    suggestions.reduce<Record<string, { id: string; name: string; suggested: number; ordered: number; commissionNum: number }>>((acc, s) => {
      const entry = (acc[s.astrologerId] ??= {
        id: s.astrologerId,
        name: s.astrologerName,
        suggested: 0,
        ordered: 0,
        commissionNum: 0,
      });
      entry.suggested += 1;
      if (s.status === 'Ordered' || s.status === 'Accepted') entry.ordered += 1;
      const numericCommission = Number(String(s.commission).replace(/[^\d.]/g, '')) || 0;
      entry.commissionNum += numericCommission;
      return acc;
    }, {}),
  )
    .sort((a, b) => b.ordered - a.ordered || b.suggested - a.suggested)
    .slice(0, 5)
    .map((t) => ({ ...t, commission: formatINR(t.commissionNum) }));

  const astrologers = Array.from(new Set(suggestions.map((s) => s.astrologerName)));
  const rows = suggestions.filter(
    (s) =>
      (status === 'all' || s.status === status || (status === 'Ordered' && s.status === 'Accepted')) &&
      (astro === 'all' || s.astrologerName === astro),
  );

  const openOrder = (s: RemedySuggestion) => {
    const order = orders.find((o) => o.userId === s.clientId);
    if (order) navigate(`/pooja-orders/${order.linkedOrder}`);
    else navigate('/remedies/orders');
  };

  const exportCSV = () => {
    downloadCSV(
      'suggested-remedies.csv',
      ['ID', 'Suggested', 'Astrologer', 'Astrologer ID', 'Client', 'Client ID', 'Pooja', 'Price', 'Status', 'Commission'],
      rows.map((s) => [s.id, s.suggested, s.astrologerName, s.astrologerId, s.clientName, s.clientId, s.remedy, s.price, s.status, s.commission]),
    );
    toast.success(`${rows.length} suggestions exported.`);
  };

  return (
    <div className="stack">
      <PageHeader
        title="Remedies"
        subtitle="Every remedy pooja astrologers suggested to clients, and what happened next."
        actions={
          <>
            <Dropdown
              ariaLabel="Period"
              value={period}
              onChange={(k) => {
                setPeriod(k);
                if (k !== 'month') toast.show('Mock data only covers this month. A backend would load this period.', 'info');
              }}
              align="right"
              options={[
                { key: 'month', label: 'This month' },
                { key: 'last', label: 'Last month' },
                { key: '90', label: 'Last 90 days' },
              ]}
            />
            <Button onClick={exportCSV}>Export</Button>
          </>
        }
      />
      <RemediesTabs current="/remedies/suggested" count={remedies.length} />

      <KpiRow cols={4}>
        <KpiCard label="Suggested" value={suggestions.length} hint="This month" />
        <KpiCard label="Ordered" value={orderedCount} valueTone="success" hint={`${orderPct}% of suggestions`} onClick={() => setStatus('Ordered')} />
        <KpiCard label="Waiting for user" value={waitingCount} valueTone="warning" hint="Shown in “Suggested for you”" onClick={() => setStatus('New')} />
        <KpiCard label="Declined or expired" value={declinedOrExpiredCount} hint="Expire after 7 days" />
      </KpiRow>

      <div className="row-wrap">
        <Tabs<StatusFilter>
          ariaLabel="Suggestion status"
          value={status}
          onChange={setStatus}
          items={[
            { key: 'all', label: 'All' },
            { key: 'New', label: 'New' },
            { key: 'Ordered', label: 'Ordered' },
            { key: 'Declined', label: 'Declined' },
            { key: 'Expired', label: 'Expired' },
          ]}
        />
        <span className="spacer" />
        <Dropdown ariaLabel="Astrologer" prefix="Astrologer: " value={astro} onChange={setAstro} align="right" options={[{ key: 'all', label: 'All' }, ...astrologers.map((a) => ({ key: a, label: a }))]} />
      </div>

      <Card>
        <DataTable
          rows={rows}
          rowKey={(s) => s.id}
          minWidth={1000}
          empty={{ title: 'No suggestions found', body: 'Try another status or filter.' }}
          columns={[
            { key: 'd', header: 'Suggested', width: 120, render: (s) => s.suggested },
            { key: 'a', header: 'Astrologer', width: 190, render: (s) => <Who name={s.astrologerName} sub={`ID ${s.astrologerId}`} /> },
            { key: 'c', header: 'Client', width: 100, render: (s) => <TwoLine main={s.clientName} sub={s.clientId} /> },
            { key: 'r', header: 'Remedy', width: 200, render: (s) => <TwoLine main={s.remedy} sub="Pooja" /> },
            { key: 'p', header: 'Price', width: 80, align: 'right', render: (s) => s.price },
            { key: 's', header: 'Status', width: 96, render: (s) => <Pill tone={TONE[s.status]}>{s.status}</Pill> },
            { key: 'cm', header: 'Commission', width: 96, align: 'right', render: (s) => (s.commission !== '—' ? <span className="c-success t-strong">{s.commission}</span> : '—') },
            {
              key: 'o',
              header: 'Actions',
              srHeader: true,
              align: 'right',
              render: (s) =>
                s.status === 'Ordered' ? (
                  <RowActions>
                    <Button size="sm" onClick={() => openOrder(s)}>
                      Order
                    </Button>
                  </RowActions>
                ) : null,
            },
          ]}
        />
      </Card>

      <Card title="Top astrologers by remedy orders">
        <DataTable
          rows={topAstrologers}
          rowKey={(t) => t.id}
          minWidth={640}
          empty={{ title: 'No astrologer remedy orders yet', body: 'Top astrologers appear here once suggestions are recorded.' }}
          onRowClick={(t) => navigate(`/astrologers/${t.id}`)}
          columns={[
            { key: 'a', header: 'Astrologer', width: 320, render: (t) => <Who name={t.name} sub={`ID ${t.id}`} /> },
            { key: 's', header: 'Suggested', width: 140, align: 'right', render: (t) => t.suggested },
            { key: 'o', header: 'Ordered', width: 140, align: 'right', render: (t) => t.ordered },
            { key: 'r', header: 'Order rate', width: 140, align: 'right', render: (t) => `${t.suggested ? Math.round((t.ordered / t.suggested) * 100) : 0}%` },
            { key: 'c', header: 'Commission', align: 'right', render: (t) => <span className="t-strong">{t.commission}</span> },
          ]}
        />
      </Card>
    </div>
  );
}
