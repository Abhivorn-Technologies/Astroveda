import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Dropdown, Pagination, SearchInput, Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { DataTable, Who } from '../../components/tables/DataTable';
import { usePagination } from '../../hooks/usePagination';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { db } from '../../services/db';
import type { TxnStatus, TxnType } from '../../types';
import { downloadCSV } from '../../utils/csv';
import { includesText } from '../../utils/format';
import { useStore } from '../../utils/store';

type TypeFilter = 'all' | TxnType;

const STATUS_TONE: Record<TxnStatus, 'success' | 'neutral' | 'danger' | 'brand'> = {
  Successful: 'success',
  Completed: 'neutral',
  Failed: 'danger',
  'Premium 5% off': 'brand',
};

/** Figma: A11 Wallet & payments */
export default function WalletPaymentsPage() {
  const toast = useToast();
  const txns = useStore(db.transactions);
  const users = useStore(db.users);
  const [range, setRange] = useState('today');
  const [query, setQuery] = useState('');
  const [type, setType] = useState<TypeFilter>('all');
  const [status, setStatus] = useState('all');

  const rows = txns.filter(
    (t) =>
      includesText([t.id, t.userName, t.userId, users.find((u) => u.id === t.userId)?.mobile.replace(/\s/g, '')], query.replace(/\s/g, '')) &&
      (type === 'all' || t.type === type) &&
      (status === 'all' || t.status === status),
  );
  const pager = usePagination(rows, 6, `${query}${type}${status}`);

  const exportCSV = () => {
    downloadCSV(
      'transactions.csv',
      ['Transaction', 'User', 'User ID', 'Type', 'Description', 'Method', 'Amount', 'Wallet after', 'Time', 'Status'],
      rows.map((t) => [t.id, t.userName, t.userId, t.type, t.description, t.method, t.amount, t.walletAfter, t.time, t.status]),
    );
    toast.success(`${rows.length} transactions exported.`);
  };

  return (
    <div className="stack">
      <PageHeader
        title="Wallet & payments"
        actions={
          <>
            <Dropdown
              ariaLabel="Date range"
              value={range}
              onChange={(k) => {
                setRange(k);
                if (k !== 'today') toast.show('Mock data only covers today. A backend would load this range.', 'info');
              }}
              align="right"
              options={[
                { key: 'today', label: 'Today' },
                { key: 'yesterday', label: 'Yesterday' },
                { key: 'week', label: 'Last 7 days' },
                { key: 'month', label: 'This month' },
              ]}
            />
            <Button onClick={exportCSV}>Export</Button>
          </>
        }
      />

      <div style={{ maxWidth: 824 }}>
        <KpiRow cols={3}>
          <KpiCard label="Recharges today" value="₹1,24,500" valueTone="success" hint="412 payments" onClick={() => setType('Recharges')} />
          <KpiCard label="Spent on consultations" value="₹96,300" hint="Per-minute + category" onClick={() => setType('Consultations')} />
          <KpiCard label="Failed payments" value={9} valueTone="danger" hint="No money debited" onClick={() => setStatus('Failed')} />
        </KpiRow>
      </div>

      <div className="row-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Search by transaction ID, user or mobile" width={320} />
        <Tabs<TypeFilter>
          ariaLabel="Transaction type"
          value={type}
          onChange={setType}
          items={[
            { key: 'all', label: 'All' },
            { key: 'Recharges', label: 'Recharges' },
            { key: 'Consultations', label: 'Consultations' },
            { key: 'Orders & pooja', label: 'Orders & pooja' },
            { key: 'Premium', label: 'Premium' },
          ]}
        />
        <span className="spacer" />
        <Dropdown
          ariaLabel="Status"
          prefix="Status: "
          value={status}
          onChange={setStatus}
          align="right"
          options={[{ key: 'all', label: 'All' }, ...(Object.keys(STATUS_TONE) as TxnStatus[]).map((s) => ({ key: s, label: s }))]}
        />
      </div>

      <Card>
        <DataTable
          rows={pager.pageRows}
          rowKey={(t) => t.id}
          minWidth={980}
          onRowClick={(t) => navigate(`/users/${t.userId}`)}
          empty={{ title: 'No transactions found', body: 'Try another ID, user or filter.' }}
          columns={[
            { key: 'id', header: 'Transaction', width: 130, render: (t) => <span className="t-strong">{t.id}</span> },
            { key: 'u', header: 'User', width: 150, render: (t) => <Who name={t.userName} sub={t.userId} /> },
            { key: 't', header: 'Type', width: 170, render: (t) => t.description },
            { key: 'm', header: 'Method', width: 110, render: (t) => t.method },
            {
              key: 'a',
              header: 'Amount',
              width: 90,
              align: 'right',
              render: (t) => <span className={t.amount.startsWith('+') ? 'c-success t-strong' : t.amount.startsWith('−') ? 'c-danger t-strong' : 't-strong'}>{t.amount}</span>,
            },
            { key: 'w', header: 'Wallet after', width: 100, align: 'right', render: (t) => t.walletAfter },
            { key: 'time', header: 'Time', width: 90, render: (t) => t.time },
            { key: 's', header: 'Status', render: (t) => <Pill tone={STATUS_TONE[t.status]}>{t.status}</Pill> },
          ]}
          footer={<Pagination page={pager.page} pageSize={pager.pageSize} total={pager.total} noun="transactions" onPage={pager.setPage} />}
        />
      </Card>
    </div>
  );
}
