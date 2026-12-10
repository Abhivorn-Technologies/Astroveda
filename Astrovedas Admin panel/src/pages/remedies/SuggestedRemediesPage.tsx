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

const TOP = [
  { name: 'Acharya Ramesh', id: '10001', suggested: 64, ordered: 28, commission: '₹2,340' },
  { name: 'Guruji Anand', id: '10004', suggested: 58, ordered: 21, commission: '₹1,610' },
  { name: 'Sri Lakshmi', id: '10018', suggested: 41, ordered: 9, commission: '₹620' },
];

/** Figma: A42 Suggested remedies (tab "Suggested by astrologers") */
export default function SuggestedRemediesPage() {
  const toast = useToast();
  const suggestions = useStore(db.remedySuggestions);
  const remedies = useStore(db.remedies);
  const orders = useStore(db.remedyOrders);
  const [period, setPeriod] = useState('month');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [astro, setAstro] = useState('all');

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
        <KpiCard label="Suggested" value="612" hint="This month" />
        <KpiCard label="Ordered" value="188" valueTone="success" hint="31% of suggestions" onClick={() => setStatus('Ordered')} />
        <KpiCard label="Waiting for user" value="246" valueTone="warning" hint="Shown in “Suggested for you”" onClick={() => setStatus('New')} />
        <KpiCard label="Declined or expired" value="178" hint="Expire after 7 days" />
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
          rows={TOP}
          rowKey={(t) => t.id}
          minWidth={640}
          onRowClick={(t) => navigate(`/astrologers/${t.id}`)}
          columns={[
            { key: 'a', header: 'Astrologer', width: 320, render: (t) => <Who name={t.name} sub={`ID ${t.id}`} /> },
            { key: 's', header: 'Suggested', width: 140, align: 'right', render: (t) => t.suggested },
            { key: 'o', header: 'Ordered', width: 140, align: 'right', render: (t) => t.ordered },
            { key: 'r', header: 'Order rate', width: 140, align: 'right', render: (t) => `${Math.round((t.ordered / t.suggested) * 100)}%` },
            { key: 'c', header: 'Commission', align: 'right', render: (t) => <span className="t-strong">{t.commission}</span> },
          ]}
        />
      </Card>
    </div>
  );
}
