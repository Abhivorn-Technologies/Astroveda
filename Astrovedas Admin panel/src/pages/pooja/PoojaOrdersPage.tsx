import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Dropdown, SearchInput, Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { DataTable, RowActions, TwoLine } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { db } from '../../services/db';
import type { PoojaOrder, PoojaStatus } from '../../types';
import { POOJA_TONE } from '../../utils/status';
import { formatINR, includesText } from '../../utils/format';
import { useStore } from '../../utils/store';

type Filter = 'all' | PoojaStatus;

/** Figma: A15 Pooja orders */
export default function PoojaOrdersPage() {
  const toast = useToast();
  const orders = useStore(db.poojaOrders);
  const [period, setPeriod] = useState('week');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const count = (s: PoojaStatus) => orders.filter((o) => o.status === s).length;
  const rows = orders.filter(
    (o) =>
      (filter === 'all' || o.status === filter) &&
      includesText([o.id, o.userName, o.mobile, o.mobile.replace(/\s/g, '')], query),
  );
  const overdue = orders.filter((o) => o.status === 'New' && o.overdue).length;
  const scheduled = orders.filter((o) => o.status === 'Scheduled');

  const action = (o: PoojaOrder) => {
    if (o.status === 'New') return <Button size="sm" variant="primary" onClick={() => navigate(`/pooja-orders/${o.id}`)}>Call user</Button>;
    if (o.status === 'Contacted') return <Button size="sm" variant="primarySoft" onClick={() => navigate(`/pooja-orders/${o.id}`)}>Schedule</Button>;
    if (o.status === 'Scheduled') return <Button size="sm" onClick={() => navigate(`/pooja-orders/${o.id}`)}>Open</Button>;
    if (o.status === 'Completed') return <span className="c-success t-small-muted">{o.commission ? `₹${o.commission} commission released` : 'No commission'}</span>;
    return <span className="t-small-muted">No commission</span>;
  };

  return (
    <div className="stack">
      <PageHeader
        title="Pooja orders"
        subtitle="Poojas booked from Remedies. Call the user, agree on a time, choose online or offline, then complete or refund."
        actions={
          <>
            <Dropdown
              ariaLabel="Period"
              value={period}
              onChange={(k) => {
                setPeriod(k);
                if (k !== 'week') toast.show('Mock data only covers this week. A backend would load this period.', 'info');
              }}
              options={[
                { key: 'week', label: 'This week' },
                { key: 'month', label: 'This month' },
                { key: 'all', label: 'All time' },
              ]}
            />
            {/* Code addition: entry point to A27 Pandits, which Figma links only by its back label. */}
            <Button onClick={() => navigate('/pooja-orders/pandits')}>Pandits</Button>
            <Button onClick={() => navigate('/remedies')}>Poojas in Remedies ↗</Button>
          </>
        }
      />

      <KpiRow cols={4}>
        <KpiCard label="New · to call" value={count('New')} valueTone="primary" hint={`${overdue} waiting over 24 h`} onClick={() => setFilter('New')} />
        <KpiCard label="Scheduled" value={13 + scheduled.length} hint={`Online ${9 + scheduled.filter((o) => o.mode === 'Online').length} · Offline ${4 + scheduled.filter((o) => o.mode === 'Offline').length}`} onClick={() => setFilter('Scheduled')} />
        <KpiCard label="Completed this month" value={63 + count('Completed')} valueTone="success" hint="₹6,400 commission released" />
        <KpiCard label="Refunded this month" value={2 + count('Refunded')} hint="₹4,600 returned to users" />
      </KpiRow>

      <div className="row-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Search by order ID, user name or mobile" width={320} />
        <Tabs<Filter>
          ariaLabel="Order status (click again to show all)"
          value={filter}
          onChange={(k) => setFilter(k === filter ? 'all' : k)}
          items={[
            { key: 'New', label: `New · ${count('New')}` },
            { key: 'Contacted', label: `Contacted · ${count('Contacted')}` },
            { key: 'Scheduled', label: `Scheduled · ${count('Scheduled')}` },
            { key: 'Completed', label: 'Completed' },
            { key: 'Refunded', label: 'Cancelled & refunded' },
          ]}
        />
      </div>

      <Card flush>
        <DataTable
          flush
          rows={rows}
          rowKey={(o) => o.id}
          minWidth={1040}
          onRowClick={(o) => navigate(`/pooja-orders/${o.id}`)}
          rowTone={(o) => (o.status === 'New' && o.overdue ? 'danger' : undefined)}
          empty={{ title: 'No pooja orders found', body: 'Try another status, mode or search.' }}
          footer="Commission goes to the suggesting astrologer only after you mark the pooja completed. Cancelled or refunded orders earn no commission."
          columns={[
            { key: 'o', header: 'Order', width: 130, render: (o) => <TwoLine main={o.id} sub={o.placedLabel} /> },
            { key: 'u', header: 'User', width: 160, render: (o) => <TwoLine main={o.userName} sub={o.mobile} /> },
            { key: 'p', header: 'Pooja', width: 220, render: (o) => <TwoLine main={o.pooja} sub={o.source} /> },
            { key: 'paid', header: 'Paid', width: 80, align: 'right', render: (o) => <span className="t-strong">{formatINR(o.paid)}</span> },
            {
              key: 's',
              header: 'Status',
              width: 140,
              render: (o) => <Pill tone={o.status === 'New' && o.overdue ? 'danger' : POOJA_TONE[o.status]}>{o.statusLabel}</Pill>,
            },
            { key: 'm', header: 'Mode & time', width: 190, render: (o) => <TwoLine main={o.modeLabel} sub={o.timeLabel} /> },
            { key: 'a', header: 'Actions', srHeader: true, align: 'right', render: (o) => <RowActions>{action(o)}</RowActions> },
          ]}
        />
      </Card>
    </div>
  );
}
