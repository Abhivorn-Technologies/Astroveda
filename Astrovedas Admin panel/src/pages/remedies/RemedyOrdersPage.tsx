import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { DetailList, Dropdown, EmptyState, Note, SearchInput, Steps, Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { DataTable, TwoLine } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { db } from '../../services/db';
import type { RemedyOrder } from '../../types';
import { formatINR, includesText } from '../../utils/format';
import { useStore } from '../../utils/store';
import { RemediesTabs } from './RemediesTabs';

type Filter = 'all' | 'Pending' | 'Credited' | 'Cancelled';

const orderLink = (o: RemedyOrder) => `/pooja-orders/${o.linkedOrder}`;
const orderLabel = (o: RemedyOrder) => `Pooja ${o.linkedOrder}`;

/** Figma: A43 Remedy orders */
export default function RemedyOrdersPage() {
  const toast = useToast();
  const orders = useStore(db.remedyOrders);
  const remedies = useStore(db.remedies);
  const [period, setPeriod] = useState('30');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedRef, setSelectedRef] = useState<string | null>(null);

  const match = (o: RemedyOrder, f: Filter) =>
    f === 'all' || (f === 'Cancelled' ? o.commissionStatus === 'Refunded' : o.commissionStatus === f);
  const count = (f: Filter) => orders.filter((o) => match(o, f)).length;
  const rows = orders.filter(
    (o) => match(o, filter) && includesText([o.ref, o.user, o.userId, o.linkedOrder, o.remedy], query),
  );
  const selected = rows.find((o) => o.ref === selectedRef) ?? rows[0];

  const steps = (o: RemedyOrder) => [
    { title: 'Suggested in chat' },
    { title: 'Booked by user' },
    { title: 'Date & pandit fixed' },
    { title: 'Pooja completed' },
    { title: `Commission credited · ${formatINR(o.commission)} to astrologer` },
  ];

  return (
    <div className="stack">
      <PageHeader
        title="Remedies"
        subtitle="Remedy poojas users booked after an astrologer suggested them. Scheduling is done in Pooja orders; this page tracks the astrologer's commission."
        actions={
          <Dropdown
            ariaLabel="Period"
            value={period}
            onChange={(k) => {
              setPeriod(k);
              if (k !== '30') toast.show('Mock data only covers the last 30 days. A backend would load this period.', 'info');
            }}
            align="right"
            options={[
              { key: '30', label: 'Last 30 days' },
              { key: '90', label: 'Last 90 days' },
              { key: 'year', label: 'This year' },
            ]}
          />
        }
      />
      <RemediesTabs current="/remedies/orders" count={remedies.length} />

      <KpiRow cols={4}>
        <KpiCard label="Remedy poojas booked" value={orders.length} hint="Last 30 days" />
        <KpiCard label="Completed" value={count('Credited')} hint="Pooja done by our pandits" />
        <KpiCard label="Waiting to schedule" value={count('Pending')} hint="Open in Pooja orders" onClick={() => navigate('/pooja-orders')} />
        <KpiCard
          label="Commission credited"
          value={formatINR(orders.filter((o) => o.commissionStatus === 'Credited').reduce((sum, o) => sum + o.commission, 0))}
          valueTone="success"
          hint="After the pooja is completed"
        />
      </KpiRow>

      <div className="row-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Search by ref, user or order ID" width={280} />
        <Tabs<Filter>
          ariaLabel="Commission status"
          value={filter}
          onChange={setFilter}
          items={[
            { key: 'all', label: `All · ${count('all')}` },
            { key: 'Pending', label: `Commission pending · ${count('Pending')}` },
            { key: 'Credited', label: `Credited · ${count('Credited')}` },
            { key: 'Cancelled', label: `Cancelled · ${count('Cancelled')}` },
          ]}
        />
      </div>

      <div className="split" style={{ ['--aside' as string]: '396px' }}>
        <Card>
          <DataTable
            rows={rows}
            rowKey={(o) => o.ref}
            minWidth={620}
            onRowClick={(o) => setSelectedRef(o.ref)}
            isSelected={(o) => o.ref === selected?.ref}
            empty={{ title: 'No remedy orders found' }}
            columns={[
              { key: 'r', header: 'Ref', width: 80, render: (o) => <span className="t-strong">{o.ref}</span> },
              { key: 'rm', header: 'Remedy', width: 180, render: (o) => <TwoLine main={o.remedy} sub={`By ${o.by}`} /> },
              { key: 'u', header: 'User', width: 90, render: (o) => <TwoLine main={o.user} sub={o.userId} /> },
              {
                key: 'l',
                header: 'Linked order',
                width: 150,
                render: (o) => (
                  <TwoLine
                    main={
                      <a
                        href={orderLink(o)}
                        className="t-link"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          navigate(orderLink(o));
                        }}
                      >
                        {orderLabel(o)} ↗
                      </a>
                    }
                    sub={o.orderStatus}
                  />
                ),
              },
              {
                key: 'c',
                header: 'Commission',
                render: (o) => (
                  <TwoLine
                    main={<span className="t-strong">{formatINR(o.commission)}</span>}
                    sub={<Pill tone={o.commissionStatus === 'Credited' ? 'success' : o.commissionStatus === 'Pending' ? 'warning' : 'muted'}>{o.commissionStatus}</Pill>}
                  />
                ),
              },
            ]}
          />
        </Card>

        {selected ? (
          <Card title={`${selected.ref} · ${selected.remedy}`} actions={<Pill tone="success">Paid {formatINR(selected.paid)}</Pill>}>
            <DetailList
              variant="plain"
              items={[
                { label: 'User', value: `${selected.user} · ${selected.userId}` },
                { label: 'Suggested by', value: `${selected.by} · ${selected.byId}` },
                { label: 'Suggested in', value: selected.suggestedIn },
                { label: 'Ordered', value: selected.ordered },
                {
                  label: 'Pooja order',
                  value: (
                    <button type="button" className="t-link" onClick={() => navigate(orderLink(selected))}>
                      {selected.linkedOrder} ↗
                    </button>
                  ),
                },
                { label: 'Order status', value: selected.orderStatus },
                { label: 'Astrologer earns', value: <span className="c-success">{formatINR(selected.commission)}</span> },
              ]}
            />
            <Steps vertical steps={steps(selected)} done={selected.stepsDone} current={selected.commissionStatus === 'Refunded' ? undefined : selected.stepsDone} />
            {selected.commissionStatus === 'Refunded' && <Note muted>Order cancelled and refunded. No commission is paid.</Note>}
            <Button block onClick={() => navigate(orderLink(selected))}>
              Open pooja order
            </Button>
            <p className="t-small-muted">
              Scheduling, calls and refunds are handled in the Pooja order. This page only shows its status.
            </p>
          </Card>
        ) : (
          <Card>
            <EmptyState title="Nothing selected" body="Pick an order on the left." />
          </Card>
        )}
      </div>

      <Note>
        The astrologer's commission is credited only when the pooja is completed. Cancelled or refunded bookings earn no commission. Credited commission is added to that month's settlement.
      </Note>
    </div>
  );
}
