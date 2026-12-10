import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ChipGroup, DetailList, Note, RadioCards, Steps, Tabs } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { FieldGroup, SelectField, TextAreaField, TextField } from '../../components/forms/Field';
import { ConfirmDialog } from '../../components/modals/ConfirmDialog';
import { Modal } from '../../components/modals/Modal';
import { useToast } from '../../hooks/useToast';
import { useParams } from '../../routes/router';
import { poojaApi } from '../../services/api';
import { db } from '../../services/db';
import type { PoojaOrder } from '../../types';
import { formatINR, timeSlots, upcomingDays } from '../../utils/format';
import { POOJA_TONE } from '../../utils/status';
import { useStore } from '../../utils/store';
import NotFoundPage from '../NotFoundPage';

type QuickResult = 'No answer' | 'Call back later' | 'User declined';
type Mode = 'Online' | 'Offline';

const REASONS = [
  'User declined – not available this month',
  'User not reachable – no answer after 3 calls',
  'No pandit available – on the requested date',
  'Duplicate booking – paid twice',
  'Other – see call log',
];

const DAYS = upcomingDays(21);
const TIMES = timeSlots();

/**
 * Figma: A15a Pooja order detail, A15b Cancel & refund dialog, Card / Call log.
 * The "Mark completed" confirmation is built in code.
 */
export default function PoojaOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const orders = useStore(db.poojaOrders);
  const order = orders.find((o) => o.id === id);
  const [completing, setCompleting] = useState(false);
  const [refunding, setRefunding] = useState(false);

  if (!order) return <NotFoundPage />;

  const closed = order.status === 'Completed' || order.status === 'Refunded';
  const done = { New: 1, Contacted: 2, Scheduled: 3, Completed: 4, Refunded: order.calls.length ? 2 : 1 }[order.status];
  const headerState =
    order.status === 'New'
      ? 'New · call the user'
      : order.status === 'Contacted'
        ? 'Contacted · waiting to schedule'
        : order.status === 'Scheduled'
          ? `Scheduled · ${order.scheduleDate}`
          : order.statusLabel;
  const astroId = db.astrologers.get().find((a) => a.name === order.suggestedBy)?.id;

  return (
    <div className="stack">
      <PageHeader
        back={{ label: 'Pooja orders', to: '/pooja-orders' }}
        title={`${order.id} · ${order.pooja}`}
        subtitle={`Placed ${order.placedAt.replace(/^Today/, 'today')} · Paid ${formatINR(order.paid)} by ${order.payment.split(' ')[0]}${order.suggestedBy ? ` · Suggested by ${order.suggestedBy}` : ''}`}
        actions={<Pill tone={POOJA_TONE[order.status]}>{headerState}</Pill>}
      />

      <div className="split-reverse" style={{ ['--aside' as string]: '420px' }}>
        <div className="stack">
          <Card title="User & contact" actions={<Pill tone="success">Verified</Pill>}>
            <DetailList
              items={[
                { label: 'Name', value: order.userName },
                { label: 'Mobile', value: order.mobile },
                { label: 'City', value: order.city },
                { label: 'Address', value: order.address },
                { label: 'Gotra', value: order.gotra },
                { label: 'Note from user', value: order.note },
              ]}
            />
            <div className="row" style={{ gap: 8 }}>
              <Button size="md" variant="primary" style={{ flex: 1 }} onClick={() => (window.location.href = `tel:${order.mobile.replace(/\s/g, '')}`)}>
                Call {order.mobile}
              </Button>
              <Button
                size="md"
                variant="whatsapp"
                onClick={() => window.open(`https://wa.me/${order.mobile.replace(/\D/g, '')}`, '_blank', 'noopener,noreferrer')}
              >
                WhatsApp
              </Button>
            </div>
          </Card>

          <Card title="Order">
            <DetailList
              variant="plain"
              items={[
                { label: 'Pooja', value: order.pooja },
                { label: 'Amount paid', value: formatINR(order.paid) },
                { label: 'Payment', value: order.status === 'Refunded' ? `Refunded to ${order.refundTo ?? 'original payment'}` : order.payment },
                { label: 'Suggested by', value: order.suggestedBy ? `${order.suggestedBy}${astroId ? ` · ${astroId}` : ''}` : 'Booked by user' },
                { label: 'Suggested in', value: order.suggestedIn },
                {
                  label: 'Astrologer commission',
                  value: !order.commission
                    ? 'None'
                    : order.status === 'Completed'
                      ? <span className="c-success">₹{order.commission} · released</span>
                      : order.status === 'Refunded'
                        ? 'No commission (refunded)'
                        : `₹${order.commission} · pending until completed`,
                },
              ]}
            />
          </Card>

          <Card title="After the pooja">
            {order.status === 'Completed' ? (
              <Note>Completed. {order.commission ? `₹${order.commission} commission was added to this month’s settlement.` : 'No commission on this order.'}</Note>
            ) : order.status === 'Refunded' ? (
              <Note muted>Cancelled and refunded {formatINR(order.paid)} to {order.refundTo ?? 'the original payment'}.</Note>
            ) : (
              <>
                <p className="t-secondary">
                  Mark completed once the pooja is done.
                  {order.commission ? ` This releases the astrologer’s ₹${order.commission} commission to this month’s settlement.` : ''}
                </p>
                <Button
                  variant="primary"
                  block
                  disabled={order.status !== 'Scheduled'}
                  title={order.status !== 'Scheduled' ? 'Schedule the pooja first.' : undefined}
                  onClick={() => setCompleting(true)}
                >
                  Mark completed
                </Button>
                <p className="t-small-muted">User declined or not reachable after 3 calls?</p>
                <Button variant="dangerSoft" block onClick={() => setRefunding(true)}>
                  Cancel &amp; refund {formatINR(order.paid)}
                </Button>
              </>
            )}
          </Card>
        </div>

        <div className="stack" style={{ minWidth: 0 }}>
          <Card title="Progress">
            <Steps
              done={done}
              current={closed ? undefined : done}
              steps={[
                { title: 'Booked & paid', hint: order.placedAt },
                { title: 'Team contacted', hint: order.calls.length ? `${order.calls.length} call${order.calls.length > 1 ? 's' : ''} · ${order.calls[order.calls.length - 1].time.replace(/^Today, /, '')}` : 'Not called yet' },
                { title: 'Scheduled', hint: order.scheduleDate ? `${order.mode} · ${order.scheduleDate.replace(/ \d{4}$/, '')}` : 'Online or offline' },
                { title: order.status === 'Refunded' ? 'Refunded' : 'Completed', hint: order.status === 'Refunded' ? 'No commission' : 'Commission released' },
              ]}
            />
          </Card>

          {!closed && <ScheduleCard order={order} />}
          <CallLogCard order={order} disabled={closed} />
        </div>
      </div>

      <ConfirmDialog
        open={completing}
        onClose={() => setCompleting(false)}
        icon="✓"
        iconTone="success"
        confirmVariant="primary"
        title={`Mark ${order.pooja} completed?`}
        description={
          order.commission
            ? `${order.suggestedBy} gets ₹${order.commission} commission in this month’s settlement. ${order.userName} is asked to rate the pooja.`
            : `${order.userName} is asked to rate the pooja. There is no astrologer commission on this order.`
        }
        confirmLabel="Mark completed"
        onConfirm={async () => {
          await poojaApi.complete(order.id);
          setCompleting(false);
          toast.success(`${order.id} marked completed.`);
        }}
      />

      {refunding && <RefundDialog order={order} onClose={() => setRefunding(false)} />}
    </div>
  );
}

function ScheduleCard({ order }: { order: PoojaOrder }) {
  const toast = useToast();
  const pandits = useStore(db.pandits);
  const [mode, setMode] = useState<Mode>(order.mode ?? 'Offline');
  const [date, setDate] = useState(order.scheduleDate ?? 'Sun, 14 Dec 2026');
  const [time, setTime] = useState(order.scheduleTime ?? '7:00 AM');
  const available = pandits.filter((p) => p.active && (p.modes === 'Both' || p.modes === mode));
  const [pandit, setPandit] = useState(order.pandit ?? '');
  const [address, setAddress] = useState(order.address);
  const [errors, setErrors] = useState<{ pandit?: string; address?: string }>({});
  const [busy, setBusy] = useState(false);

  const panditOptions = available.map((p) => `${p.name} · ${p.city}`);
  const panditValue = panditOptions.includes(pandit) ? pandit : '';

  const save = async () => {
    const e: typeof errors = {};
    if (!panditValue) e.pandit = mode === 'Offline' ? 'Pick a pandit who visits homes.' : 'Pick a pandit for the live video.';
    if (mode === 'Offline' && address.trim().length < 10) e.address = 'Enter the full address for the visit.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    await poojaApi.schedule(order.id, { mode, date, time, pandit: panditValue, address: address.trim() });
    setBusy(false);
    toast.success(`Scheduled for ${date}, ${time}. ${order.userName} was notified by SMS and app${mode === 'Online' ? '; a join link was created' : ''}.`);
  };

  return (
    <Card title={order.status === 'Scheduled' ? 'Reschedule the pooja' : 'Schedule the pooja'} actions={<span className="t-small-muted">You decide after talking to the user</span>}>
      <FieldGroup label="Mode">
        <Tabs<Mode>
          ariaLabel="Pooja mode"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setErrors({});
          }}
          items={[
            { key: 'Online', label: 'Online · live video' },
            { key: 'Offline', label: 'Offline · pandit visits' },
          ]}
        />
      </FieldGroup>
      <div className="form-grid" style={{ ['--cols' as string]: 3 }}>
        <SelectField label="Date" value={date} onChange={setDate} options={DAYS.includes(date) ? DAYS : [date, ...DAYS]} />
        <SelectField label="Time" value={time} onChange={setTime} options={TIMES} />
        <SelectField
          label="Pandit"
          value={panditValue}
          onChange={(v) => {
            setPandit(v);
            setErrors((x) => ({ ...x, pandit: undefined }));
          }}
          error={errors.pandit}
          options={[{ value: '', label: available.length ? 'Choose a pandit' : 'No active pandit for this mode' }, ...panditOptions]}
        />
      </div>
      {mode === 'Offline' ? (
        <TextField
          label="Pooja address"
          value={address}
          onChange={(v) => {
            setAddress(v);
            setErrors((x) => ({ ...x, address: undefined }));
          }}
          error={errors.address}
        />
      ) : (
        <TextField label="Join link" value="Created when you save" readOnly />
      )}
      <div className="row" style={{ gap: 12 }}>
        <span className="t-small-muted" style={{ flex: 1 }}>
          The user gets an SMS and app notification with the date, time and pandit. For online poojas a join link is created.
        </span>
        <Button variant="primary" size="md" loading={busy} onClick={save}>
          Save &amp; notify user
        </Button>
      </div>
    </Card>
  );
}

function CallLogCard({ order, disabled }: { order: PoojaOrder; disabled: boolean }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [result, setResult] = useState<QuickResult[]>([]);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!result.length && note.trim().length < 5) {
      setError('Write what the user said, or pick a quick result.');
      return;
    }
    setBusy(true);
    const r = result[0] ?? 'Talked to user';
    await poojaApi.addCall(order.id, {
      time: `Today, ${new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).replace('am', 'AM').replace('pm', 'PM')}`,
      result: r,
      note: note.trim() || '—',
    });
    setBusy(false);
    setNote('');
    setResult([]);
    toast.success(r === 'User declined' ? 'Call saved. You can now cancel and refund the order.' : 'Call note saved.');
  };

  return (
    <Card title="Call log" actions={<span className="t-small-muted">{order.calls.length} attempt{order.calls.length === 1 ? '' : 's'}</span>}>
      {order.calls.length === 0 && <p className="t-muted">No calls yet. Call the user and note what they said.</p>}
      {order.calls.map((c, i) => (
        <div key={i} className="row" style={{ gap: 16, alignItems: 'flex-start', paddingBottom: 10, borderBottom: '1px solid var(--color-border)' }}>
          <span className="t-small-muted nowrap" style={{ width: 110, flex: '0 0 auto' }}>
            {c.time}
          </span>
          <div className="stack-8" style={{ gap: 2 }}>
            <span className={c.result === 'Talked to user' ? 't-strong c-success' : c.result === 'User declined' ? 't-strong c-danger' : 't-strong'}>{c.result}</span>
            {c.note !== '—' && <span className="t-secondary">{c.note}</span>}
          </div>
        </div>
      ))}
      {!disabled && (
        <>
          <TextAreaField
            label="Add a call note"
            value={note}
            onChange={(v) => {
              setNote(v);
              setError(undefined);
            }}
            placeholder="What did the user say? Availability, address, special requests…"
            rows={3}
            error={error}
          />
          <div className="row-wrap" style={{ gap: 8 }}>
            <ChipGroup<QuickResult>
              ariaLabel="Quick result"
              options={[
                { key: 'No answer', label: 'No answer' },
                { key: 'Call back later', label: 'Call back later' },
                { key: 'User declined', label: 'User declined' },
              ]}
              value={result}
              onChange={(v) => {
                setResult(v[0] === result[0] ? [] : v);
                setError(undefined);
              }}
            />
            <span className="spacer" />
            <Button size="md" variant="primary" loading={busy} onClick={save}>
              Save note
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

function RefundDialog({ order, onClose }: { order: PoojaOrder; onClose: () => void }) {
  const toast = useToast();
  const [reason, setReason] = useState(REASONS[0]);
  const [amount, setAmount] = useState(String(order.paid));
  const [to, setTo] = useState<'Original payment' | 'Wallet'>('Original payment');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const amountNum = Number(amount) || 0;
  const method = order.payment.split(' ')[0];

  const confirm = async () => {
    if (!(amountNum >= 1 && amountNum <= order.paid)) {
      setError(`Enter ₹1 to ${formatINR(order.paid)}.`);
      return;
    }
    setBusy(true);
    await poojaApi.refund(order.id, { reason, amount: amountNum, to });
    setBusy(false);
    onClose();
    toast.success(`${formatINR(amountNum)} refunded to ${to === 'Wallet' ? 'the ASTROVEDAS wallet' : `the original ${method} payment`}. ${order.userName} was notified.`);
  };

  return (
    <Modal
      open
      onClose={onClose}
      icon="₹"
      iconTone="danger"
      title={`Cancel & refund ${order.id}`}
      description={`${order.pooja} · ${order.userName} · paid ${formatINR(order.paid)} by ${method} on ${order.placedAt.replace(/^Today,.*/, '9 Dec').replace(/,.*$/, '')}`}
      width={520}
      fillFooter
      footer={
        <>
          <Button onClick={onClose}>Keep order</Button>
          <Button variant="danger" loading={busy} onClick={confirm}>
            Confirm refund {formatINR(amountNum)}
          </Button>
        </>
      }
    >
      <SelectField label="Reason" value={reason} onChange={setReason} options={REASONS} />
      <TextField
        label="Refund amount"
        value={amount}
        onChange={(v) => {
          setAmount(v.replace(/\D/g, ''));
          setError(undefined);
        }}
        inputMode="numeric"
        suffix={amountNum === order.paid ? 'Full amount' : 'Partial'}
        error={error}
      />
      <FieldGroup label="Refund to">
        <RadioCards
          ariaLabel="Refund to"
          value={to}
          onChange={setTo}
          options={[
            { key: 'Original payment', title: `Original payment · ${method}`, hint: 'Reaches the user in 5–7 working days' },
            { key: 'Wallet', title: 'ASTROVEDAS wallet', hint: 'Added instantly; user can use it for consultations' },
          ]}
        />
      </FieldGroup>
      <Note>
        The order moves to Cancelled &amp; refunded. {order.suggestedBy ? `${order.suggestedBy} gets no commission, and t` : 'T'}he user gets an SMS and app notification with
        the refund details.
      </Note>
    </Modal>
  );
}
