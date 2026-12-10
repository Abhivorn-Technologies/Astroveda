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
import { downloadCSV } from '../../utils/csv';
import { formatINR, includesText } from '../../utils/format';
import { useStore } from '../../utils/store';

type StatusFilter = 'all' | 'Paid' | 'Hold';

/** Figma: A31 Settlement history (back link "← Settlements") */
export default function SettlementHistoryPage() {
  const toast = useToast();
  const history = useStore(db.settlementHistory);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [month, setMonth] = useState('all');
  const [astro, setAstro] = useState('all');

  const months = Array.from(new Set(history.map((h) => h.month)));
  const astrologers = Array.from(new Set(history.map((h) => h.astrologerName)));
  const rows = history.filter(
    (h) =>
      includesText([h.ref, h.astrologerName, h.astrologerId, h.utr ?? ''], query) &&
      (status === 'all' || h.status === status) &&
      (month === 'all' || h.month === month) &&
      (astro === 'all' || h.astrologerName === astro),
  );
  const pager = usePagination(rows, 8, `${query}${status}${month}${astro}`);
  const onHold = history.filter((h) => h.status === 'Hold').length;

  const exportCSV = () => {
    downloadCSV(
      'settlement-history.csv',
      ['Reference', 'Astrologer', 'Partner ID', 'Month', 'Earned', 'Settled', 'Settled on', 'Bank', 'UTR', 'Status'],
      rows.map((h) => [h.ref, h.astrologerName, h.astrologerId, h.month, h.earned, h.settled ?? '', h.settledOn ?? '', h.bank ?? '', h.utr ?? '', h.status]),
    );
    toast.success(`${rows.length} settlements exported.`);
  };

  return (
    <div className="stack">
      <PageHeader
        back={{ label: 'Settlements', to: '/settlements' }}
        title="Settlement history"
        subtitle="Every settlement paid to astrologers, with the bank reference."
        actions={<Button onClick={exportCSV}>Export CSV</Button>}
      />

      <KpiRow cols={4}>
        <KpiCard label="Paid in 2026" value="₹38,40,600" hint="11 months" />
        <KpiCard label="Last run" value="Nov 2026" hint="₹3,82,960 · 125 astrologers" />
        <KpiCard label="On hold" value={onHold} valueTone={onHold ? 'danger' : 'default'} hint="No bank account" onClick={() => setStatus('Hold')} />
        <KpiCard label="Average per astrologer" value="₹3,064" hint="November" />
      </KpiRow>

      <div className="row-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Search by reference, astrologer or UTR" width={320} />
        <Tabs<StatusFilter>
          ariaLabel="Status"
          value={status}
          onChange={setStatus}
          items={[
            { key: 'all', label: 'All' },
            { key: 'Paid', label: 'Settled' },
            { key: 'Hold', label: 'On hold' },
          ]}
        />
        <span className="spacer" />
        <Dropdown ariaLabel="Month" prefix="Month: " value={month} onChange={setMonth} options={[{ key: 'all', label: 'All' }, ...months.map((m) => ({ key: m, label: m }))]} />
        <Dropdown
          ariaLabel="Astrologer"
          prefix="Astrologer: "
          value={astro}
          onChange={setAstro}
          align="right"
          options={[{ key: 'all', label: 'All' }, ...astrologers.map((a) => ({ key: a, label: a }))]}
        />
      </div>

      <Card>
        <DataTable
          rows={pager.pageRows}
          rowKey={(h) => h.ref}
          minWidth={1000}
          onRowClick={(h) => navigate(`/astrologers/${h.astrologerId}`)}
          empty={{ title: 'No settlements found', body: 'Try another reference, astrologer or month.' }}
          columns={[
            { key: 'ref', header: 'Reference', width: 110, render: (h) => <span className="t-strong">{h.ref}</span> },
            { key: 'a', header: 'Astrologer', width: 180, render: (h) => <Who name={h.astrologerName} sub={`ID ${h.astrologerId}`} /> },
            { key: 'm', header: 'Month', width: 90, render: (h) => h.month },
            { key: 'e', header: 'Earned', width: 90, align: 'right', render: (h) => formatINR(h.earned) },
            { key: 's', header: 'Settled', width: 90, align: 'right', render: (h) => (h.settled === null ? '—' : <span className="t-strong">{formatINR(h.settled)}</span>) },
            { key: 'on', header: 'Settled on', width: 90, render: (h) => h.settledOn ?? '—' },
            { key: 'b', header: 'Bank', width: 120, render: (h) => h.bank ?? <span className="c-danger">No account</span> },
            { key: 'u', header: 'UTR', width: 140, render: (h) => h.utr ?? '—' },
            { key: 'st', header: 'Status', render: (h) => <Pill tone={h.status === 'Paid' ? 'success' : 'danger'}>{h.status}</Pill> },
          ]}
          footer={<Pagination page={pager.page} pageSize={pager.pageSize} total={pager.total} noun="settlements" onPage={pager.setPage} />}
        />
      </Card>
    </div>
  );
}
