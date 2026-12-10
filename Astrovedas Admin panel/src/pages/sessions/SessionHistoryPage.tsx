import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Dropdown, Pagination, SearchInput, Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { ConfirmDialog } from '../../components/modals/ConfirmDialog';
import { DataTable, RowActions, TwoLine, Who } from '../../components/tables/DataTable';
import { usePagination } from '../../hooks/usePagination';
import { useToast } from '../../hooks/useToast';
import { sessionsApi } from '../../services/api';
import { db } from '../../services/db';
import type { EndReason, SessionRecord, SessionType } from '../../types';
import { downloadCSV } from '../../utils/csv';
import { formatINR, includesText } from '../../utils/format';
import { useStore } from '../../utils/store';

type TypeFilter = 'all' | SessionType;
type Range = 'week' | 'today' | 'month';

const RANGES: Record<Range, { label: string; from: string }> = {
  week: { label: '1 – 7 Dec 2026', from: '2026-12-01' },
  today: { label: 'Today, 7 Dec 2026', from: '2026-12-07' },
  month: { label: 'Nov – Dec 2026', from: '2026-11-01' },
};

const REASONS: EndReason[] = ['Balance over', 'Time up', 'Ended by user', 'Call dropped', 'Missed', 'Ended by admin'];

/** Figma: A28 Session history (back link "← Live sessions") */
export default function SessionHistoryPage() {
  const toast = useToast();
  const history = useStore(db.sessionHistory);
  const [range, setRange] = useState<Range>('week');
  const [query, setQuery] = useState('');
  const [type, setType] = useState<TypeFilter>('all');
  const [mode, setMode] = useState('all');
  const [astro, setAstro] = useState('all');
  const [reason, setReason] = useState('all');
  const [refunding, setRefunding] = useState<SessionRecord | null>(null);

  const astrologers = Array.from(new Set(history.map((h) => h.astrologerName)));

  const rows = history.filter(
    (h) =>
      h.date >= RANGES[range].from &&
      includesText([h.id, h.userName, h.userId, h.astrologerName, h.astrologerId], query) &&
      (type === 'all' || h.type === type) &&
      (mode === 'all' || h.mode === mode) &&
      (astro === 'all' || h.astrologerName === astro) &&
      (reason === 'all' || h.endReason === reason),
  );
  const pager = usePagination(rows, 8, `${range}${query}${type}${mode}${astro}${reason}`);

  const exportCSV = () => {
    downloadCSV(
      'session-history.csv',
      ['Session', 'User', 'User ID', 'Astrologer', 'Astrologer ID', 'Mode', 'Type', 'Minutes', 'Amount', 'End reason', 'Date'],
      rows.map((h) => [h.id, h.userName, h.userId, h.astrologerName, h.astrologerId, h.mode, h.type, h.minutes, h.amount, h.endReason, h.date]),
    );
    toast.success(`${rows.length} sessions exported.`);
  };

  return (
    <div className="stack">
      <PageHeader
        back={{ label: 'Live sessions', to: '/live-sessions' }}
        title="Session history"
        subtitle="Every chat and call: free, category and per-minute."
        actions={
          <>
            <Dropdown<Range>
              ariaLabel="Date range"
              value={range}
              onChange={setRange}
              align="right"
              options={(Object.keys(RANGES) as Range[]).map((k) => ({ key: k, label: RANGES[k].label }))}
            />
            <Button onClick={exportCSV}>Export CSV</Button>
          </>
        }
      />

      <KpiRow cols={4}>
        <KpiCard label="Sessions" value="3,912" hint="1–7 Dec" />
        <KpiCard label="Minutes" value="28,410" hint="Chat 64% · Call 36%" />
        <KpiCard label="Missed / declined" value="212" valueTone="danger" hint="5.4% of requests" />
        <KpiCard label="Refunded" value="₹1,240" hint="18 sessions" />
      </KpiRow>

      <div className="row-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Search by session ID, user or astrologer" width={320} />
        <Tabs<TypeFilter>
          ariaLabel="Session type"
          value={type}
          onChange={setType}
          items={[
            { key: 'all', label: 'All' },
            { key: 'Free chat', label: 'Free chat' },
            { key: 'Category', label: 'Category' },
            { key: 'Per-minute', label: 'Per-minute' },
          ]}
        />
        <Dropdown
          ariaLabel="Mode"
          prefix="Mode: "
          value={mode}
          onChange={setMode}
          options={[{ key: 'all', label: 'All' }, { key: 'Chat', label: 'Chat' }, { key: 'Call', label: 'Call' }]}
        />
        <Dropdown
          ariaLabel="Astrologer"
          prefix="Astrologer: "
          value={astro}
          onChange={setAstro}
          options={[{ key: 'all', label: 'All' }, ...astrologers.map((a) => ({ key: a, label: a }))]}
        />
        <Dropdown
          ariaLabel="End reason"
          prefix="End reason: "
          value={reason}
          onChange={setReason}
          align="right"
          options={[{ key: 'all', label: 'All' }, ...REASONS.map((r) => ({ key: r, label: r }))]}
        />
      </div>

      <Card>
        <DataTable
          rows={pager.pageRows}
          rowKey={(r) => r.id}
          minWidth={980}
          empty={{ title: 'No sessions found', body: 'Try another date range, search or filter.' }}
          columns={[
            { key: 'id', header: 'Session', width: 96, render: (r) => <span className="t-strong">{r.id}</span> },
            { key: 'u', header: 'User', width: 120, render: (r) => <TwoLine main={r.userName} sub={r.userId} /> },
            { key: 'a', header: 'Astrologer', width: 190, render: (r) => <Who name={r.astrologerName} sub={`ID ${r.astrologerId}`} /> },
            { key: 'm', header: 'Mode', width: 76, render: (r) => <Pill tone={r.mode === 'Call' ? 'info' : 'neutral'}>{r.mode}</Pill> },
            { key: 't', header: 'Type', width: 100, render: (r) => r.type },
            { key: 'min', header: 'Minutes', width: 80, align: 'right', render: (r) => r.minutes },
            { key: 'amt', header: 'Amount', width: 84, align: 'right', render: (r) => <span className="t-strong">{formatINR(r.amount)}</span> },
            {
              key: 'r',
              header: 'End reason',
              width: 130,
              render: (r) => (
                <Pill tone={r.endReason === 'Missed' || r.endReason === 'Call dropped' ? 'danger' : r.endReason === 'Ended by admin' ? 'warning' : 'muted'}>
                  {r.endReason}
                </Pill>
              ),
            },
            {
              key: 'act',
              header: 'Actions',
              srHeader: true,
              align: 'right',
              render: (r) => (
                <RowActions>
                  {r.refundable && (
                    <Button size="sm" variant="primarySoft" onClick={() => setRefunding(r)}>
                      Refund
                    </Button>
                  )}
                  {r.refunded && <Pill tone="success">Refunded</Pill>}
                </RowActions>
              ),
            },
          ]}
          footer={<Pagination page={pager.page} pageSize={pager.pageSize} total={pager.total} noun="sessions" onPage={pager.setPage} />}
        />
      </Card>

      <ConfirmDialog
        open={!!refunding}
        onClose={() => setRefunding(null)}
        icon="₹"
        iconTone="primary"
        confirmVariant="primary"
        title={`Refund ${refunding ? formatINR(refunding.amount) : ''} to ${refunding?.userName ?? ''}?`}
        description="The call dropped within the first minute. The amount goes back to the user's wallet and is taken out of the astrologer's earnings for this month."
        confirmLabel="Refund to wallet"
        onConfirm={async () => {
          if (!refunding) return;
          await sessionsApi.refund(refunding.id);
          toast.success(`${formatINR(refunding.amount)} refunded to ${refunding.userName}'s wallet.`);
          setRefunding(null);
        }}
      />
    </div>
  );
}
