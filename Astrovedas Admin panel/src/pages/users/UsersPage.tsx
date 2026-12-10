import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Dropdown, Pagination, SearchInput, Tabs } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { DataTable, RowActions, TwoLine, Who } from '../../components/tables/DataTable';
import { usePagination } from '../../hooks/usePagination';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { db } from '../../services/db';
import type { AppUser } from '../../types';
import { downloadCSV } from '../../utils/csv';
import { formatDate, formatINR, includesText } from '../../utils/format';
import { useStore } from '../../utils/store';

type Segment = 'all' | 'premium' | 'new' | 'blocked';
type Joined = 'any' | 'week' | 'month' | 'quarter';

const JOINED_FROM: Record<Joined, string> = {
  any: '0000-00-00',
  week: '2026-12-01',
  month: '2026-11-07',
  quarter: '2026-09-07',
};

const STATUS_TONE = { Active: 'success', New: 'info', Blocked: 'danger' } as const;

/** Figma: A03 Users */
export default function UsersPage() {
  const toast = useToast();
  const users = useStore(db.users);
  const [query, setQuery] = useState('');
  const [segment, setSegment] = useState<Segment>('all');
  const [joined, setJoined] = useState<Joined>('any');

  const inSegment = (u: AppUser, s: Segment) =>
    s === 'all' ||
    (s === 'premium' && u.premium !== 'Free') ||
    (s === 'new' && u.joined >= '2026-12-01') ||
    (s === 'blocked' && u.status === 'Blocked');

  const count = (s: Segment) => users.filter((u) => inSegment(u, s)).length;

  const rows = users.filter(
    (u) =>
      inSegment(u, segment) &&
      u.joined >= JOINED_FROM[joined] &&
      includesText([u.name, u.mobile, u.mobile.replace(/\s/g, ''), u.id], query),
  );
  const pager = usePagination(rows, 7, `${query}${segment}${joined}`);

  const exportCSV = () => {
    downloadCSV(
      'users.csv',
      ['User ID', 'Name', 'Mobile', 'Gender', 'DOB', 'City', 'State', 'Joined', 'Wallet', 'Sessions', 'Premium', 'Status'],
      rows.map((u) => [u.id, u.name, u.mobile, u.gender, u.dob, u.city, u.state, u.joined, u.wallet, u.sessions, u.premium, u.status]),
    );
    toast.success(`${rows.length} users exported.`);
  };

  return (
    <div className="stack">
      <PageHeader title="Users" />

      <div className="row-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Search users by name, mobile or ID" width={340} />
        <Tabs<Segment>
          ariaLabel="User segment"
          value={segment}
          onChange={setSegment}
          items={[
            { key: 'all', label: 'All' },
            { key: 'premium', label: `Premium · ${count('premium')}` },
            { key: 'new', label: `New this week · ${count('new')}` },
            { key: 'blocked', label: `Blocked · ${count('blocked')}` },
          ]}
        />
        <span className="spacer" />
        <Dropdown<Joined>
          ariaLabel="Joined"
          prefix="Joined: "
          value={joined}
          onChange={setJoined}
          align="right"
          options={[
            { key: 'any', label: 'Any time' },
            { key: 'week', label: 'This week' },
            { key: 'month', label: 'Last 30 days' },
            { key: 'quarter', label: 'Last 3 months' },
          ]}
        />
        <Button onClick={exportCSV}>Export CSV</Button>
      </div>

      <Card flush>
        <DataTable
          flush
          rows={pager.pageRows}
          rowKey={(u) => u.id}
          minWidth={1040}
          onRowClick={(u) => navigate(`/users/${u.id}`)}
          empty={{ title: 'No users found', body: 'Try another name, mobile number or filter.' }}
          columns={[
            { key: 'u', header: 'User', width: 210, render: (u) => <Who name={u.name} sub={u.mobile} /> },
            { key: 'g', header: 'Gender · DOB', width: 120, render: (u) => <TwoLine main={u.gender} sub={formatDate(u.dob)} /> },
            { key: 'p', header: 'Place of birth', width: 140, render: (u) => <TwoLine main={u.city} sub={u.state} /> },
            { key: 'j', header: 'Joined', width: 110, render: (u) => formatDate(u.joined) },
            { key: 'w', header: 'Wallet', width: 90, align: 'right', render: (u) => <span className="t-strong">{formatINR(u.wallet)}</span> },
            { key: 's', header: 'Sessions', width: 90, align: 'right', render: (u) => u.sessions },
            { key: 'pr', header: 'Premium', width: 90, render: (u) => (u.premium === 'Free' ? <span className="t-muted">Free</span> : <Pill tone="brand">{u.premium}</Pill>) },
            { key: 'st', header: 'Status', width: 90, render: (u) => <Pill tone={STATUS_TONE[u.status]}>{u.status}</Pill> },
            {
              key: 'v',
              header: 'Actions',
              srHeader: true,
              align: 'right',
              render: (u) => (
                <RowActions>
                  <Button size="sm" onClick={() => navigate(`/users/${u.id}`)}>
                    View
                  </Button>
                </RowActions>
              ),
            },
          ]}
          footer={<Pagination page={pager.page} pageSize={pager.pageSize} total={pager.total} noun="users" onPage={pager.setPage} />}
        />
      </Card>
    </div>
  );
}
