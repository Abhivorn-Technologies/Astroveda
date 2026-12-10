import { useState } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Dropdown, Note, Pagination, SearchInput, Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { SelectField, TextAreaField } from '../../components/forms/Field';
import { Modal, ModalSummary } from '../../components/modals/Modal';
import { DataTable, RowActions, TwoLine } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { usePagination } from '../../hooks/usePagination';
import { navigate } from '../../routes/router';
import { supportApi } from '../../services/api';
import { db } from '../../services/db';
import type { SupportIssue } from '../../types';
import { includesText } from '../../utils/format';
import { useStore } from '../../utils/store';

type From = 'user' | 'partner';
type Status = 'open' | 'Resolved' | 'all';
const QUICK = ['Refunded to wallet', 'Fixed in the app', 'Explained to the customer', 'Passed to the astrologer', 'Duplicate issue'];

/** Figma: A20 Support (incl. "From users / From partners" menu). Resolve dialog is code-built. */
export default function SupportPage() {
  const toast = useToast();
  const issues = useStore(db.support);
  const [from, setFrom] = useState<From>('user');
  const [status, setStatus] = useState<Status>('open');
  const [query, setQuery] = useState('');
  const [range, setRange] = useState('30');
  const [resolving, setResolving] = useState<SupportIssue | null>(null);

  const open = (i: SupportIssue) => i.status !== 'Resolved';
  const ofKind = issues.filter((i) => i.fromKind === from);
  const rows = ofKind.filter(
    (i) => (status === 'all' || (status === 'open' ? open(i) : i.status === 'Resolved')) && includesText([i.id, i.fromName, i.fromId, i.problem, i.context], query),
  );
  const { pageRows, page, setPage, total, pageSize } = usePagination(rows, 6, `${from}${status}${query}`);
  const openUsers = issues.filter((i) => i.fromKind === 'user' && open(i)).length;
  const openPartners = issues.filter((i) => i.fromKind === 'partner' && open(i)).length;

  const openFrom = (i: SupportIssue) => navigate(i.fromKind === 'user' ? `/users/${i.fromId}` : `/astrologers/${i.fromId}`);

  return (
    <div className="stack">
      <PageHeader title="Support" />
      <KpiRow cols={4}>
        <KpiCard label="Open issues" value={openUsers + openPartners} hint={`${openUsers} from users · ${openPartners} from partners`} />
        <KpiCard label="Resolved this week" value={26 + issues.filter((i) => i.status === 'Resolved').length} valueTone="success" hint="Avg. 4 h to resolve" />
        <KpiCard label="Waiting over 24 h" value="2" valueTone="danger" hint="Reply to these first" />
        <KpiCard label="Avg. first reply" value="35 min" hint="On business WhatsApp" />
      </KpiRow>

      <div className="row-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Search issues by ID, name or mobile" width={300} />
        <Dropdown<From>
          ariaLabel="Issues from"
          value={from}
          onChange={setFrom}
          emphasizeValue
          showCheck
          options={[
            { key: 'user', label: 'From users', count: 12 + issues.filter((i) => i.fromKind === 'user').length },
            { key: 'partner', label: 'From partners', count: 3 + issues.filter((i) => i.fromKind === 'partner').length },
          ]}
        />
        <Tabs<Status>
          ariaLabel="Issue status"
          value={status}
          onChange={setStatus}
          items={[
            { key: 'open', label: `Open · ${ofKind.filter(open).length}` },
            { key: 'Resolved', label: 'Resolved' },
            { key: 'all', label: 'All' },
          ]}
        />
        <span className="spacer" />
        <Dropdown
          ariaLabel="Date range"
          value={range}
          onChange={(v) => {
            setRange(v);
            if (v !== '30') toast.show('The mock data only covers the last 30 days.', 'info');
          }}
          align="right"
          options={[
            { key: '7', label: 'Last 7 days' },
            { key: '30', label: 'Last 30 days' },
            { key: '90', label: 'Last 90 days' },
          ]}
        />
      </div>

      <Card flush>
        <DataTable
          rows={pageRows}
          rowKey={(i) => i.id}
          minWidth={980}
          empty={{ title: status === 'open' ? 'No open issues 🎉' : 'No issues match', body: query ? 'Try another search.' : undefined }}
          columns={[
            { key: 'id', header: 'Issue', width: 90, render: (i) => <span className="t-strong">{i.id}</span> },
            {
              key: 'f',
              header: 'From',
              width: 190,
              render: (i) => (
                <button type="button" className="row" style={{ gap: 10, border: 0, background: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', font: 'inherit' }} onClick={() => openFrom(i)}>
                  <Avatar name={i.fromName} size={32} />
                  <TwoLine main={i.fromName} sub={`${i.fromId} · ${i.fromKind}`} />
                </button>
              ),
            },
            { key: 'p', header: 'Problem', width: 270, render: (i) => <TwoLine main={i.problem} sub={i.resolution ? `✓ ${i.resolution}` : i.context} /> },
            { key: 'v', header: 'Via', width: 90, render: (i) => i.via },
            { key: 'r', header: 'Received', width: 100, render: (i) => i.received },
            { key: 's', header: 'Status', width: 100, render: (i) => <Pill tone={i.status === 'Open' ? 'danger' : i.status === 'In progress' ? 'warning' : 'success'}>{i.status}</Pill> },
            {
              key: 'a',
              header: 'Actions',
              srHeader: true,
              align: 'right',
              render: (i) => (
                <RowActions>
                  {i.status !== 'Resolved' && (
                    <Button size="sm" variant="successSoft" onClick={() => setResolving(i)}>
                      Resolve
                    </Button>
                  )}
                </RowActions>
              ),
            },
          ]}
          footer={<Pagination page={page} pageSize={pageSize} total={total} noun="issues" onPage={setPage} />}
        />
      </Card>

      <Note>Support in both apps is business WhatsApp only: +91 98480 00000 (Mon–Sat, 10 AM – 6 PM). There is no support email and no in-app chat.</Note>

      {resolving && <ResolveDialog issue={resolving} onClose={() => setResolving(null)} />}
    </div>
  );
}

function ResolveDialog({ issue, onClose }: { issue: SupportIssue; onClose: () => void }) {
  const toast = useToast();
  const [quick, setQuick] = useState(QUICK[0]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      open
      onClose={onClose}
      icon="✓"
      iconTone="success"
      title={`Resolve ${issue.id}?`}
      description="The customer is told on WhatsApp that the issue is closed."
      width={460}
      fillFooter
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              await supportApi.resolve(issue.id, note.trim() ? `${quick} · ${note.trim()}` : quick);
              setBusy(false);
              toast.success(`${issue.id} resolved.`);
              onClose();
            }}
          >
            Mark resolved
          </Button>
        </>
      }
    >
      <ModalSummary
        rows={[
          { label: 'From', value: `${issue.fromName} · ${issue.fromId}` },
          { label: 'Problem', value: issue.problem },
          { label: 'Context', value: issue.context },
        ]}
      />
      <SelectField label="What was done" value={quick} onChange={setQuick} options={QUICK} />
      <TextAreaField label="Note (optional)" value={note} onChange={setNote} rows={2} counter={200} />
    </Modal>
  );
}
