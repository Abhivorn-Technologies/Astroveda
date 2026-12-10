import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Checkbox, DetailList, Dropdown, Note, SearchInput, Tabs } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { ConfirmDialog } from '../../components/modals/ConfirmDialog';
import { Modal, ModalSummary } from '../../components/modals/Modal';
import { DataTable, RowActions, TwoLine, Who } from '../../components/tables/DataTable';
import { TextField } from '../../components/forms/Field';
import { useToast } from '../../hooks/useToast';
import { navigate, useLocation } from '../../routes/router';
import { approvalsApi } from '../../services/api';
import { db } from '../../services/db';
import type { ApprovalStatus, DeletionRequest } from '../../types';
import { formatINR, includesText } from '../../utils/format';
import { useStore } from '../../utils/store';

type RequestType = 'number' | 'deletion' | 'bank';

const TYPE_LABEL: Record<RequestType, string> = {
  number: 'Number change',
  deletion: 'Account deletion',
  bank: 'Bank change',
};

interface Rejecting {
  type: RequestType;
  id: string;
  name: string;
}

/**
 * Figma: A08 Number change, A08 Request type menu, A08b Account deletion,
 * A08c Confirm deletion modal, A08d Bank change.
 * Reject-reason dialogs are built in code (Figma notes "Reject asks for a reason").
 */
export default function ApprovalsPage() {
  const toast = useToast();
  const { search } = useLocation();
  const typeParam = search.get('type');
  const type: RequestType = typeParam === 'deletion' || typeParam === 'bank' ? typeParam : 'number';

  const numbers = useStore(db.numberChanges);
  const deletions = useStore(db.deletions);
  const banks = useStore(db.bankChanges);

  const [status, setStatus] = useState<ApprovalStatus>('Pending');
  const [query, setQuery] = useState('');
  const [rejecting, setRejecting] = useState<Rejecting | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const pendingCount = {
    number: numbers.filter((r) => r.status === 'Pending').length,
    deletion: deletions.filter((r) => r.status === 'Pending').length,
    bank: banks.filter((r) => r.status === 'Pending').length,
  };
  const currentPending = pendingCount[type];

  const setType = (t: RequestType) => {
    setStatus('Pending');
    setQuery('');
    navigate(t === 'number' ? '/approvals' : `/approvals?type=${t}`, { replace: true });
  };

  const approveNumber = async (id: string, name: string) => {
    setBusyId(id);
    await approvalsApi.approveNumber(id);
    setBusyId(null);
    toast.success(`Number change approved. ${name} now logs in with the new number.`);
  };

  const approveBank = async (id: string, name: string) => {
    setBusyId(id);
    await approvalsApi.approveBank(id);
    setBusyId(null);
    toast.success(`Bank change approved. ${name}'s next settlement goes to the new account.`);
  };

  const statusTabs = (
    <Tabs<ApprovalStatus>
      ariaLabel="Request status"
      value={status}
      onChange={setStatus}
      items={[
        { key: 'Pending', label: `Pending · ${currentPending}` },
        { key: 'Approved', label: 'Approved' },
        { key: 'Rejected', label: 'Rejected' },
      ]}
    />
  );

  const statusCell = (s: ApprovalStatus, reason?: string) =>
    s === 'Approved' ? <Pill tone="success">Approved</Pill> : <TwoLine main={<Pill tone="danger">Rejected</Pill>} sub={reason} />;

  return (
    <div className="stack">
      <PageHeader title="Approvals" />

      <div className="row-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Search by request ID or astrologer" width={320} />
        <Dropdown<RequestType>
          ariaLabel="Request type"
          prefix="Request type:"
          emphasizeValue
          minWidth={260}
          value={type}
          onChange={setType}
          options={(Object.keys(TYPE_LABEL) as RequestType[]).map((k) => ({ key: k, label: TYPE_LABEL[k], count: <Pill tone="brand">{pendingCount[k]}</Pill> }))}
        />
        {statusTabs}
      </div>

      {type === 'number' && (
        <>
          <Card>
            <DataTable
              rows={numbers.filter((r) => r.status === status && includesText([r.id, r.astrologerName, r.astrologerId], query))}
              rowKey={(r) => r.id}
              minWidth={960}
              empty={{ title: `No ${status.toLowerCase()} number changes`, body: status === 'Pending' ? 'All caught up.' : undefined }}
              columns={[
                { key: 'id', header: 'Request', width: 100, render: (r) => <span className="t-strong">{r.id}</span> },
                { key: 'a', header: 'Astrologer', width: 200, render: (r) => <Who name={r.astrologerName} sub={`ID ${r.astrologerId}`} /> },
                { key: 'c', header: 'Current number', width: 150, render: (r) => r.currentNumber },
                { key: 'n', header: 'New number', width: 150, render: (r) => <span className="t-strong">{r.newNumber}</span> },
                { key: 'r', header: 'Reason', width: 120, render: (r) => r.reason },
                { key: 'q', header: 'Requested', width: 110, render: (r) => r.requested },
                {
                  key: 'act',
                  header: status === 'Pending' ? 'Actions' : 'Status',
                  srHeader: status === 'Pending',
                  align: status === 'Pending' ? 'right' : 'left',
                  render: (r) =>
                    r.status === 'Pending' ? (
                      <RowActions>
                        <Button size="sm" variant="successSoft" loading={busyId === r.id} onClick={() => approveNumber(r.id, r.astrologerName)}>
                          Approve
                        </Button>
                        <Button size="sm" variant="dangerSoft" onClick={() => setRejecting({ type: 'number', id: r.id, name: r.astrologerName })}>
                          Reject
                        </Button>
                      </RowActions>
                    ) : (
                      statusCell(r.status, r.rejectReason)
                    ),
                },
              ]}
            />
          </Card>
          <Note>
            Verify Aadhaar in person before approving. The old number keeps working until you approve; then the new number becomes the login
            number. Reject asks for a reason, which is sent to the astrologer.
          </Note>
        </>
      )}

      {type === 'bank' && (
        <>
          <Card>
            <DataTable
              rows={banks.filter((r) => r.status === status && includesText([r.id, r.astrologerName, r.astrologerId], query))}
              rowKey={(r) => r.id}
              minWidth={960}
              empty={{ title: `No ${status.toLowerCase()} bank changes`, body: status === 'Pending' ? 'All caught up.' : undefined }}
              columns={[
                { key: 'id', header: 'Request', width: 96, render: (r) => <span className="t-strong">{r.id}</span> },
                { key: 'a', header: 'Astrologer', width: 170, render: (r) => <TwoLine main={r.astrologerName} sub={`ID ${r.astrologerId}`} /> },
                { key: 'c', header: 'Current bank', width: 130, render: (r) => r.currentBank },
                { key: 'n', header: 'New bank', width: 180, render: (r) => <TwoLine main={r.newBank} sub={r.newBankDetail} /> },
                {
                  key: 'name',
                  header: 'Name check',
                  width: 130,
                  render: (r) => (r.nameMatches ? <Pill tone="success">Name matches ✓</Pill> : <Pill tone="danger">Name differs</Pill>),
                },
                { key: 'q', header: 'Requested', width: 100, render: (r) => r.requested },
                {
                  key: 'act',
                  header: status === 'Pending' ? 'Actions' : 'Status',
                  srHeader: status === 'Pending',
                  align: status === 'Pending' ? 'right' : 'left',
                  render: (r) =>
                    r.status === 'Pending' ? (
                      <RowActions>
                        <Button
                          size="sm"
                          variant="successSoft"
                          loading={busyId === r.id}
                          disabled={!r.nameMatches}
                          title={r.nameMatches ? undefined : 'The account name does not match PAN. Reject and ask for a matching account.'}
                          onClick={() => approveBank(r.id, r.astrologerName)}
                        >
                          Approve
                        </Button>
                        <Button size="sm" variant="dangerSoft" onClick={() => setRejecting({ type: 'bank', id: r.id, name: r.astrologerName })}>
                          Reject
                        </Button>
                      </RowActions>
                    ) : (
                      statusCell(r.status, r.rejectReason)
                    ),
                },
              ]}
            />
          </Card>
          <Note>
            Check that the new account is in the astrologer's name, as on PAN. The old account keeps getting settlements until you approve; then
            the new one is used from the next settlement. Reject asks for a reason, which is sent to the astrologer.
          </Note>
        </>
      )}

      {type === 'deletion' && (
        <DeletionView
          rows={deletions.filter((r) => r.status === status && includesText([r.id, r.astrologerName, r.astrologerId], query))}
          status={status}
          onReject={(d) => setRejecting({ type: 'deletion', id: d.id, name: d.astrologerName })}
        />
      )}

      <ConfirmDialog
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title={rejecting ? `Reject ${TYPE_LABEL[rejecting.type].toLowerCase()} for ${rejecting.name}?` : ''}
        description={
          rejecting?.type === 'deletion'
            ? 'The account stays active. The astrologer sees your reason in Notices.'
            : 'Nothing changes on the account. Your reason is sent to the astrologer.'
        }
        reasonLabel="Reason (sent to the astrologer)"
        reasonPlaceholder="e.g. Aadhaar could not be verified in person"
        confirmLabel="Reject request"
        onConfirm={async (reason) => {
          if (!rejecting) return;
          if (rejecting.type === 'number') await approvalsApi.rejectNumber(rejecting.id, reason);
          if (rejecting.type === 'bank') await approvalsApi.rejectBank(rejecting.id, reason);
          if (rejecting.type === 'deletion') await approvalsApi.rejectDeletion(rejecting.id, reason);
          toast.success(`Request ${rejecting.id} rejected. ${rejecting.name} has been told why.`);
          setRejecting(null);
        }}
      />
    </div>
  );
}

function DeletionView({ rows, status, onReject }: { rows: DeletionRequest[]; status: ApprovalStatus; onReject: (d: DeletionRequest) => void }) {
  const [viewingId, setViewingId] = useState<string | null>(null);
  const all = useStore(db.deletions);
  const viewing = all.find((r) => r.id === viewingId) ?? null;

  return (
    <>
      <Card>
        <DataTable
          rows={rows}
          rowKey={(r) => r.id}
          minWidth={760}
          onRowClick={(r) => setViewingId(r.id)}
          empty={{ title: `No ${status.toLowerCase()} deletion requests` }}
          columns={[
            { key: 'id', header: 'Request', width: 90, render: (r) => <span className="t-strong">{r.id}</span> },
            { key: 'a', header: 'Astrologer', width: 200, render: (r) => <Who name={r.astrologerName} sub={`ID ${r.astrologerId}`} /> },
            { key: 'q', header: 'Requested', width: 110, render: (r) => r.requested },
            { key: 'r', header: 'Reason', width: 150, render: (r) => r.reason },
            { key: 'c', header: 'Closes on', width: 110, render: (r) => r.closesOn },
            { key: 'u', header: 'Unsettled', width: 100, align: 'right', render: (r) => <span className={r.unsettled > 0 ? 't-strong c-danger' : 't-strong'}>{formatINR(r.unsettled)}</span> },
            {
              key: 's',
              header: 'Status',
              width: 120,
              render: (r) =>
                r.status !== 'Pending' ? (
                  <Pill tone={r.status === 'Approved' ? 'success' : 'danger'}>{r.status}</Pill>
                ) : r.unsettled === 0 ? (
                  <Pill tone="success">Ready</Pill>
                ) : (
                  <Pill tone="warning">Settle first</Pill>
                ),
            },
            {
              key: 'v',
              header: 'Actions',
              srHeader: true,
              align: 'right',
              render: (r) => (
                <RowActions>
                  <Button size="sm" onClick={() => setViewingId(r.id)}>
                    View
                  </Button>
                </RowActions>
              ),
            },
          ]}
        />
      </Card>

      <Note>
        Astrologers request deletion from Settings in the Partner app. Any unsettled earnings must be paid before the deletion can be approved; you can settle
        them from the request. Users keep their past chats, but the astrologer no longer appears in listings.
      </Note>

      {viewing && (
        <DeletionDialog
          key={viewing.id}
          request={viewing}
          onClose={() => setViewingId(null)}
          onReject={() => {
            setViewingId(null);
            onReject(viewing);
          }}
        />
      )}
    </>
  );
}

type DeletionStep = 'view' | 'settle' | 'approve';

/** Code-built: the request details (from the former A08c panel) with Reject / Settle / Approve inside one dialog. */
function DeletionDialog({ request, onClose, onReject }: { request: DeletionRequest; onClose: () => void; onReject: () => void }) {
  const toast = useToast();
  const [step, setStep] = useState<DeletionStep>('view');
  const [utr, setUtr] = useState('');
  const [utrError, setUtrError] = useState<string>();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = request.status === 'Pending';
  const ready = request.unsettled === 0;

  const settle = async () => {
    const v = utr.trim().toUpperCase();
    if (!/^[A-Z0-9]{8,22}$/.test(v)) {
      setUtrError('Enter the 8–22 character UTR / bank reference.');
      return;
    }
    setBusy(true);
    await approvalsApi.settleDeletion(request.id, v);
    setBusy(false);
    toast.success(`${formatINR(request.unsettled)} settled to ${request.astrologerName}. The request is ready to approve.`);
    setUtr('');
    setStep('view');
  };

  const approve = async () => {
    setBusy(true);
    await approvalsApi.approveDeletion(request.id);
    setBusy(false);
    toast.success(`Deletion approved. ${request.astrologerName} is logged out and the account closes on ${request.closesOn}.`);
    onClose();
  };

  if (step === 'settle') {
    return (
      <Modal
        open
        onClose={() => setStep('view')}
        icon="₹"
        iconTone="primary"
        title={`Settle ${formatINR(request.unsettled)} to ${request.astrologerName}?`}
        description="Pay the amount from the bank first, then enter the UTR here. The request becomes ready to approve."
        width={480}
        fillFooter
        footer={
          <>
            <Button onClick={() => setStep('view')}>Back</Button>
            <Button variant="primary" loading={busy} onClick={settle}>
              Mark settled
            </Button>
          </>
        }
      >
        <ModalSummary
          rows={[
            { label: 'Astrologer', value: `${request.astrologerName} · ID ${request.astrologerId}` },
            { label: 'Unsettled earnings', value: formatINR(request.unsettled) },
            { label: 'Last settlement', value: request.lastSettlement },
          ]}
        />
        <TextField
          label="UTR / bank reference"
          value={utr}
          onChange={(v) => {
            setUtr(v.toUpperCase().replace(/\s/g, ''));
            setUtrError(undefined);
          }}
          placeholder="HDFCN52026120712345"
          maxLength={22}
          error={utrError}
        />
      </Modal>
    );
  }

  if (step === 'approve') {
    return (
      <Modal
        open
        onClose={() => setStep('view')}
        icon="!"
        iconTone="danger"
        title="Approve account deletion?"
        description={`${request.astrologerName} (ID ${request.astrologerId}) will be logged out and hidden from the User app now. The account closes for good on ${request.closesOn}.`}
        width={520}
        fillFooter
        footer={
          <>
            <Button onClick={() => setStep('view')}>Back</Button>
            <Button variant="danger" disabled={!checked} loading={busy} onClick={approve}>
              Approve deletion
            </Button>
          </>
        }
      >
        <ModalSummary
          rows={[
            { label: 'Unsettled earnings', value: formatINR(request.unsettled) },
            { label: 'Last settlement', value: request.lastSettlement },
            { label: 'Upcoming bookings', value: 'None' },
          ]}
        />
        <Checkbox checked={checked} onChange={setChecked} label="I have checked that all earnings are settled" />
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      heading={`${request.id} · ${request.astrologerName}`}
      width={560}
      footer={
        pending ? (
          <>
            <Button variant="dangerSoft" onClick={onReject}>
              Reject
            </Button>
            <span className="spacer" />
            {ready ? (
              <Button variant="danger" onClick={() => setStep('approve')}>
                Approve deletion
              </Button>
            ) : (
              <Button variant="primary" onClick={() => setStep('settle')}>
                Settle {formatINR(request.unsettled)}
              </Button>
            )}
          </>
        ) : (
          <Button onClick={onClose}>Close</Button>
        )
      }
    >
      <div className="row" style={{ gap: 8 }}>
        {pending ? (
          ready ? <Pill tone="success">Ready to approve</Pill> : <Pill tone="warning">Settle {formatINR(request.unsettled)} first</Pill>
        ) : (
          <Pill tone={request.status === 'Approved' ? 'success' : 'danger'}>{request.status}</Pill>
        )}
      </div>
      <DetailList
        variant="plain"
        items={[
          { label: 'Partner ID', value: request.astrologerId },
          { label: 'Mobile', value: request.mobile },
          { label: 'Joined', value: request.joined },
          { label: 'Sessions · rating', value: `${request.sessions} · ${request.rating} ★` },
          { label: 'Requested', value: request.requested },
          { label: 'Reason', value: request.reason },
          { label: 'Closes on', value: request.closesOn },
        ]}
      />
      <div className="stack-8">
        <span className="t-section">Checks before approval</span>
        <span className="c-success t-body">✓ No live or queued sessions</span>
        <span className="c-success t-body">✓ Last settlement: {request.lastSettlement}</span>
        {ready ? (
          <span className="c-success t-body">✓ No unsettled earnings (₹0)</span>
        ) : (
          <span className="c-danger t-body">✕ {formatINR(request.unsettled)} unsettled — settle it before approving</span>
        )}
        <span className="c-success t-body">✓ No open support issues</span>
      </div>
      {pending && (
        <div className="stack-8">
          <span className="t-section">When you approve</span>
          <span className="t-secondary">• Login is blocked and the profile is hidden from the User app now</span>
          <span className="t-secondary">• The account closes on {request.closesOn}</span>
          <span className="t-secondary">• Session and earning records are kept for tax</span>
          <span className="t-secondary">• The astrologer gets an SMS and a notice</span>
        </div>
      )}
      {request.rejectReason && <Note muted>Rejected: {request.rejectReason}</Note>}
    </Modal>
  );
}
