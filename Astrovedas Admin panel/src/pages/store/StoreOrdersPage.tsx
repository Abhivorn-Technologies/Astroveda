import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Dropdown, Note, Pagination, SearchInput, Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { ConfirmDialog } from '../../components/modals/ConfirmDialog';
import { DataTable, RowActions, TwoLine, Who } from '../../components/tables/DataTable';
import { usePagination } from '../../hooks/usePagination';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { storeApi } from '../../services/api';
import { db } from '../../services/db';
import type { StoreOrder, StoreOrderStatus } from '../../types';
import { downloadCSV } from '../../utils/csv';
import { formatINR, includesText } from '../../utils/format';
import { STORE_TONE } from '../../utils/status';
import { useStore } from '../../utils/store';

/** Figma: A16 Store orders */
export default function StoreOrdersPage() {
  const toast = useToast();
  const orders = useStore(db.storeOrders);
  const [period, setPeriod] = useState('30');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StoreOrderStatus>('To ship');
  const [source, setSource] = useState('all');
  const [sending, setSending] = useState<StoreOrder | null>(null);

  const periodLabel = period === '30' ? 'Last 30 days' : period === '90' ? 'Last 90 days' : 'This year';
  const periodOrders = orders.filter((o) => {
    if (!o.createdAt) return true;
    const d = new Date(o.createdAt);
    if (Number.isNaN(d.getTime())) return true;
    const now = new Date();
    if (period === 'year') return d.getFullYear() === now.getFullYear();
    const days = period === '30' ? 30 : 90;
    return now.getTime() - d.getTime() <= days * 86_400_000;
  });

  const count = (s: StoreOrderStatus) => periodOrders.filter((o) => o.status === s).length;
  const salesTotal = periodOrders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.amount, 0);
  const rows = periodOrders.filter(
    (o) =>
      o.status === status &&
      (source === 'all' || (source === 'suggested' ? !!o.suggestedBy : !o.suggestedBy)) &&
      includesText([o.id, o.userName, o.userId, o.tracking ?? ''], query),
  );
  const pager = usePagination(rows, 5, `${period}${status}${source}${query}`);

  const exportCSV = () => {
    downloadCSV(
      'store-orders.csv',
      ['Order', 'User', 'User ID', 'Item', 'Suggested by', 'Commission', 'Amount', 'Paid on', 'Status', 'Courier', 'Tracking'],
      rows.map((o) => [o.id, o.userName, o.userId, o.item, o.suggestedBy ?? 'Store', o.commission ?? '', o.amount, o.paidOn, o.status, o.courier ?? '', o.tracking ?? '']),
    );
    toast.success(`${rows.length} orders exported.`);
  };

  return (
    <div className="stack">
      <PageHeader
        title="Store orders"
        subtitle="Remedies and store products ordered by users. Pack, ship and track every order."
        actions={
          <>
            <Button onClick={() => navigate('/store/products')}>Products</Button>
            <Dropdown
              ariaLabel="Period"
              value={period}
              onChange={setPeriod}
              options={[
                { key: '30', label: 'Last 30 days' },
                { key: '90', label: 'Last 90 days' },
                { key: 'year', label: 'This year' },
              ]}
            />
            <Button onClick={exportCSV}>Export</Button>
          </>
        }
      />

      <KpiRow cols={4}>
        <KpiCard label="Orders" value={periodOrders.length} hint={periodLabel} />
        <KpiCard label="To ship" value={count('To ship')} valueTone="warning" hint="Pack and add tracking" onClick={() => setStatus('To ship')} />
        <KpiCard label="In transit" value={count('Shipped')} hint="With courier" onClick={() => setStatus('Shipped')} />
        <KpiCard label="Sales" value={formatINR(salesTotal)} valueTone="primary" hint="From remedies & store" />
      </KpiRow>

      <div className="row-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Search orders by order ID, user or AWB" width={320} />
        <Tabs<StoreOrderStatus>
          ariaLabel="Order status"
          value={status}
          onChange={setStatus}
          items={[
            { key: 'To ship', label: `To ship · ${count('To ship')}` },
            { key: 'Shipped', label: `Shipped · ${count('Shipped')}` },
            { key: 'Delivered', label: 'Delivered' },
            { key: 'Cancelled', label: 'Cancelled' },
          ]}
        />
        <span className="spacer" />
        <Dropdown
          ariaLabel="Source"
          prefix="Source: "
          value={source}
          onChange={setSource}
          align="right"
          options={[
            { key: 'all', label: 'All' },
            { key: 'suggested', label: 'Suggested remedy' },
            { key: 'store', label: 'Store' },
          ]}
        />
      </div>

      <Card>
        <DataTable
          rows={pager.pageRows}
          rowKey={(o) => o.id}
          minWidth={980}
          onRowClick={(o) => navigate(`/store/orders/${o.id}`)}
          empty={{ title: `No ${status.toLowerCase()} orders`, body: status === 'To ship' ? 'Everything is packed and shipped.' : 'Try another search or filter.' }}
          columns={[
            { key: 'id', header: 'Order', width: 100, render: (o) => <span className="t-strong">{o.id}</span> },
            { key: 'u', header: 'User', width: 160, render: (o) => <Who name={o.userName} sub={o.userId} /> },
            { key: 'i', header: 'Item', width: 240, render: (o) => <TwoLine main={o.item} sub={o.itemSub} /> },
            {
              key: 's',
              header: 'Suggested by',
              width: 160,
              render: (o) => (o.suggestedBy ? <TwoLine main={o.suggestedBy} sub={<span className="c-success">Commission ₹{o.commission}</span>} /> : <span className="t-muted">— (store)</span>),
            },
            { key: 'a', header: 'Amount', width: 90, align: 'right', render: (o) => <span className="t-strong">{formatINR(o.amount)}</span> },
            { key: 'p', header: 'Paid on', width: 80, render: (o) => o.paidOn },
            {
              key: 'act',
              header: 'Actions',
              srHeader: true,
              align: 'right',
              render: (o) => (
                <RowActions>
                  {o.status === 'To ship' && o.digital && (
                    <Button size="sm" variant="primary" onClick={() => setSending(o)}>
                      Send
                    </Button>
                  )}
                  {o.status === 'To ship' && !o.digital && (
                    <Button size="sm" variant="primary" onClick={() => navigate(`/store/orders/${o.id}`)}>
                      Ship order
                    </Button>
                  )}
                  {o.status !== 'To ship' && <Pill tone={STORE_TONE[o.status]}>{o.status}</Pill>}
                </RowActions>
              ),
            },
          ]}
          footer={<Pagination page={pager.page} pageSize={pager.pageSize} total={pager.total} noun="orders" onPage={pager.setPage} />}
        />
      </Card>
      <Note>Store orders cannot be returned. Cancelling before shipping refunds the user to the original payment method.</Note>

      <ConfirmDialog
        open={!!sending}
        onClose={() => setSending(null)}
        icon="↗"
        iconTone="primary"
        confirmVariant="primary"
        title={`Send ${sending?.item ?? ''} to ${sending?.userName ?? ''}?`}
        description="The digital item appears in the user's My orders right away and they get an app notification. The order is marked delivered."
        confirmLabel="Send now"
        onConfirm={async () => {
          if (!sending) return;
          await storeApi.sendDigital(sending.id);
          toast.success(`${sending.id} sent and marked delivered.`);
          setSending(null);
        }}
      />
    </div>
  );
}
