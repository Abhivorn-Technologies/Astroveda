import { useState } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Checkbox, DetailList, Dropdown, Note, Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { TextAreaField, TextField } from '../../components/forms/Field';
import { Modal } from '../../components/modals/Modal';
import { DataTable, RowActions, TwoLine, Who } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { settlementsApi } from '../../services/api';
import { db } from '../../services/db';
import type { Settlement, SettlementStatus } from '../../types';
import { downloadCSV } from '../../utils/csv';
import { formatDate, formatINR } from '../../utils/format';
import { useStore } from '../../utils/store';

const total = (s: Settlement) => s.consultations + s.remedy + s.referral;

/** Figma: A09 Settlements + A10 Mark as settled modal */
export default function SettlementsPage() {
  const toast = useToast();
  const settlements = useStore(db.settlements);
  const [status, setStatus] = useState<SettlementStatus>('Pending');
  const [bank, setBank] = useState('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [settling, setSettling] = useState<Settlement[] | null>(null);
  const [reminding, setReminding] = useState<string | null>(null);

  const count = (s: SettlementStatus) => settlements.filter((x) => x.status === s).length;
  const banks = Array.from(new Set(settlements.map((s) => (s.bank ? s.bank.split(' ')[0] : 'No bank'))));
  const rows = settlements.filter(
    (s) => s.status === status && (bank === 'all' || (s.bank ? s.bank.split(' ')[0] : 'No bank') === bank),
  );
  const payable = rows.filter((s) => s.status === 'Pending' && s.bank);
  const allSelected = payable.length > 0 && payable.every((s) => selected.includes(s.id));

  // Figma totals cover all 128 astrologers; the mock holds a few of them, so the rest is a fixed base.
  const settledSum = 382960 - 29430 + settlements.filter((s) => s.status === 'Settled').reduce((sum, s) => sum + total(s), 0);
  const pendingSum = settlements.filter((s) => s.status !== 'Settled').reduce((sum, s) => sum + total(s), 0);
  const earned = settledSum + pendingSum;

  const toggle = (id: string, on: boolean) => setSelected((list) => (on ? [...list, id] : list.filter((x) => x !== id)));

  const downloadBankFile = () => {
    const pay = settlements.filter((s) => s.status === 'Pending' && s.bank);
    if (!pay.length) {
      toast.error('Nothing to pay. All payable settlements are done.');
      return;
    }
    downloadCSV(
      'bank-file-november-2026.csv',
      ['Reference', 'Partner ID', 'Beneficiary', 'Account', 'Amount', 'Narration'],
      pay.map((s) => [s.id, s.astrologerId, s.bankHolder, s.bank ?? '', total(s), 'Astrovedas Nov 2026 settlement']),
    );
    toast.success(`Bank file with ${pay.length} payments downloaded.`);
  };

  const markSelected = () => {
    const list = settlements.filter((s) => selected.includes(s.id) && s.status === 'Pending' && s.bank);
    if (!list.length) {
      toast.error('Select at least one pending settlement with a verified bank.');
      return;
    }
    setSettling(list);
  };

  return (
    <div className="stack">
      <PageHeader
        title="Settlements"
        actions={
          <>
            <Button onClick={() => navigate('/settlements/history')}>History</Button>
            <Dropdown
              ariaLabel="Settlement month"
              value="2026-11"
              onChange={(k) => k !== '2026-11' && navigate('/settlements/history')}
              options={[
                { key: '2026-11', label: 'November 2026' },
                { key: 'older', label: 'Older months → History' },
              ]}
            />
            <Button onClick={downloadBankFile}>Download bank file</Button>
            <Button variant="primary" onClick={markSelected} disabled={selected.length === 0}>
              Mark selected settled{selected.length ? ` · ${selected.length}` : ''}
            </Button>
          </>
        }
      />

      <KpiRow cols={4}>
        <KpiCard label="Astrologers" value="128" hint="With earnings in November" />
        <KpiCard label="Total earned" value={formatINR(earned)} hint="Consultations + commissions" />
        <KpiCard label="Settled" value={formatINR(settledSum)} valueTone="success" hint="Between 1 and 3 Dec" />
        <KpiCard label="Pending" value={formatINR(pendingSum)} valueTone="warning" hint="Window closes 5 Dec" />
      </KpiRow>

      <div className="row-wrap">
        <Tabs<SettlementStatus>
          ariaLabel="Settlement status"
          value={status}
          onChange={(s) => {
            setStatus(s);
            setSelected([]);
          }}
          items={[
            { key: 'Pending', label: `Pending · ${count('Pending')}` },
            { key: 'Settled', label: `Settled · ${122 + count('Settled')}` },
            { key: 'On hold', label: `On hold · ${count('On hold')}` },
          ]}
        />
        <span className="spacer" />
        <Dropdown
          ariaLabel="Bank"
          prefix="Bank: "
          value={bank}
          onChange={setBank}
          align="right"
          options={[{ key: 'all', label: 'All' }, ...banks.map((b) => ({ key: b, label: b }))]}
        />
      </div>

      <Card>
        <DataTable
          rows={rows}
          rowKey={(s) => s.id}
          minWidth={1040}
          isSelected={(s) => selected.includes(s.id)}
          empty={{ title: `No ${status.toLowerCase()} settlements`, body: status === 'Pending' ? 'Every astrologer with a bank account has been paid.' : undefined }}
          columns={[
            {
              key: 'sel',
              width: 40,
              header: (
                <Checkbox
                  ariaLabel="Select all payable"
                  checked={allSelected}
                  disabled={payable.length === 0}
                  onChange={(on) => setSelected(on ? payable.map((s) => s.id) : [])}
                />
              ),
              render: (s) =>
                s.status === 'Settled' ? (
                  <span className="c-success t-strong" aria-label="Settled">
                    ✓
                  </span>
                ) : (
                  <Checkbox
                    ariaLabel={`Select ${s.astrologerName}`}
                    checked={selected.includes(s.id)}
                    disabled={!s.bank}
                    onChange={(on) => toggle(s.id, on)}
                  />
                ),
            },
            { key: 'a', header: 'Astrologer', width: 190, render: (s) => <Who name={s.astrologerName} sub={`ID ${s.astrologerId}`} /> },
            {
              key: 'b',
              header: 'Settlement bank',
              width: 140,
              render: (s) =>
                s.bank ? <TwoLine main={s.bank} sub={<span className="c-success">Verified</span>} /> : <TwoLine main={<span className="c-danger">No bank account</span>} sub="Ask to add in app" />,
            },
            { key: 'm', header: 'Minutes', width: 76, align: 'right', render: (s) => s.minutes.toLocaleString('en-IN') },
            { key: 'c', header: 'Consultations', width: 110, align: 'right', render: (s) => formatINR(s.consultations) },
            { key: 'r', header: 'Remedy', width: 76, align: 'right', render: (s) => formatINR(s.remedy) },
            { key: 'rf', header: 'Referral', width: 80, align: 'right', render: (s) => formatINR(s.referral) },
            { key: 't', header: 'Total', width: 90, align: 'right', render: (s) => <span className="t-extra">{formatINR(total(s))}</span> },
            {
              key: 'st',
              header: 'Status',
              width: 90,
              render: (s) => <Pill tone={s.status === 'Settled' ? 'success' : s.status === 'On hold' ? 'danger' : 'warning'}>{s.status}</Pill>,
            },
            {
              key: 'act',
              header: 'Actions',
              srHeader: true,
              align: 'right',
              render: (s) => (
                <RowActions>
                  {s.status === 'Pending' && s.bank && (
                    <Button size="sm" variant="primarySoft" onClick={() => setSettling([s])}>
                      Mark settled
                    </Button>
                  )}
                  {!s.bank && s.status !== 'Settled' && (
                    <Button
                      size="sm"
                      loading={reminding === s.id}
                      onClick={async () => {
                        setReminding(s.id);
                        await settlementsApi.sendReminder(s.id);
                        setReminding(null);
                        toast.success(`Reminder sent to ${s.astrologerName} to add a bank account.`);
                      }}
                    >
                      Send reminder
                    </Button>
                  )}
                  {s.status === 'Settled' && <TwoLine main={s.settledOn} sub={`UTR ${s.utr}`} />}
                </RowActions>
              ),
            },
          ]}
        />
      </Card>

      <Note>
        Total earned = what clients paid for the astrologer’s minutes after any discount, plus remedy and Premium referral commission. The partner
        app shows “earned” and “settled by admin” only, with no fee or TDS lines.
      </Note>

      <Card title="Next cycle" subtitle="December · runs 1–5 Jan">
        <div className="grid-kpi" style={{ ['--kpi-cols' as string]: 4 }}>
          <TwoLine main={<span className="t-extra c-primary" style={{ fontSize: 20 }}>₹4,82,300</span>} sub="earned so far" />
          <TwoLine main={<span className="t-extra" style={{ fontSize: 20 }}>128</span>} sub="astrologers with earnings" />
          <TwoLine main={<span className="t-extra" style={{ fontSize: 20 }}>₹6,840</span>} sub="referral commission" />
          <TwoLine main={<span className="t-extra" style={{ fontSize: 20 }}>₹4,350</span>} sub="remedy commission" />
        </div>
      </Card>

      {settling && (
        <MarkSettledModal
          list={settling}
          onClose={() => setSettling(null)}
          onDone={(n) => {
            setSettling(null);
            setSelected([]);
            toast.success(n === 1 ? 'Settlement confirmed. The astrologer has been notified.' : `${n} settlements confirmed. Astrologers have been notified.`);
          }}
        />
      )}
    </div>
  );
}

function MarkSettledModal({ list, onClose, onDone }: { list: Settlement[]; onClose: () => void; onDone: (n: number) => void }) {
  const [utr, setUtr] = useState('');
  const [date, setDate] = useState('2026-12-07');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ utr?: string; date?: string }>({});
  const [busy, setBusy] = useState(false);
  const single = list.length === 1 ? list[0] : null;
  const sum = list.reduce((s, x) => s + total(x), 0);

  const confirm = async () => {
    const e: typeof errors = {};
    if (!/^[A-Za-z0-9 ]{8,22}$/.test(utr.trim())) e.utr = 'Enter the UTR or bank reference (8–22 letters or digits).';
    if (!date) e.date = 'Pick the date the money was sent.';
    else if (date > '2026-12-07') e.date = 'The date cannot be in the future.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    await settlementsApi.markSettled(
      list.map((s) => s.id),
      { utr: utr.trim().toUpperCase(), date: formatDate(date), note: note.trim() },
    );
    setBusy(false);
    onDone(list.length);
  };

  return (
    <Modal
      open
      onClose={onClose}
      heading="Mark as settled"
      width={520}
      fillFooter
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={busy} onClick={confirm}>
            Confirm settlement
          </Button>
        </>
      }
    >
      {single ? (
        <>
          <div className="row" style={{ gap: 12 }}>
            <Avatar name={single.astrologerName} size={40} />
            <TwoLine main={`${single.astrologerName} · ID ${single.astrologerId}`} sub="November 2026 earnings" />
          </div>
          <DetailList
            items={[
              { label: `Consultations (${single.minutes} min)`, value: formatINR(single.consultations) },
              { label: 'Remedy commission', value: formatINR(single.remedy) },
              { label: 'Referral commission', value: formatINR(single.referral) },
              { label: 'Amount to settle', value: <span className="t-extra c-primary">{formatINR(total(single))}</span> },
              { label: 'To account', value: `${single.bank} · ${single.bankHolder}` },
            ]}
          />
        </>
      ) : (
        <DetailList
          items={[
            ...list.map((s) => ({ label: `${s.astrologerName} · ${s.bank}`, value: formatINR(total(s)) })),
            { label: `Total for ${list.length} astrologers`, value: <span className="t-extra c-primary">{formatINR(sum)}</span> },
          ]}
        />
      )}
      <div className="form-grid">
        <TextField label="UTR / reference number" value={utr} onChange={(v) => { setUtr(v); setErrors((x) => ({ ...x, utr: undefined })); }} placeholder="SBIN52260071842" error={errors.utr} />
        <TextField label="Settled on" type="date" value={date} max="2026-12-07" onChange={(v) => { setDate(v); setErrors((x) => ({ ...x, date: undefined })); }} error={errors.date} />
      </div>
      <TextAreaField label="Note to astrologer (optional)" value={note} onChange={setNote} placeholder="Paid via NEFT" rows={2} maxLength={140} />
      <p className="t-small-muted">
        The astrologer gets a “settled by admin” notification with the amount, bank and UTR. This cannot be undone; use Support to fix mistakes.
      </p>
    </Modal>
  );
}
