import { useState, type FormEvent } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ChipGroup, Tabs } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { FieldGroup, SelectField, TextAreaField, TextField } from '../../components/forms/Field';
import { ConfirmDialog } from '../../components/modals/ConfirmDialog';
import { DataTable, RowActions, TwoLine } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { noticesApi } from '../../services/api';
import { db } from '../../services/db';
import type { PushNotification } from '../../types';
import { formatDate, timeSlots } from '../../utils/format';
import { useStore } from '../../utils/store';

const AUDIENCES = ['All users · 48,210', 'No recharge yet · 6,840', 'Low balance · 3,112', 'Premium members · 2,140', 'Inactive 30 days · 9,505'];
const OPENS = ['Free chat', 'Recharge', 'Satyanarayan pooja', 'Premium – what you get', 'Store · Rudraksha', 'Horoscope', 'Home'];
type When = 'now' | 'schedule';

/** Figma: A37 Push to users. Edit/cancel flows and the test-send toast are code-built. */
export default function PushPage() {
  const toast = useToast();
  const pushes = useStore(db.pushes);
  const [editing, setEditing] = useState<PushNotification | null>(null);
  const [cancelling, setCancelling] = useState<PushNotification | null>(null);

  return (
    <div className="stack">
      <PageHeader title="Notices & push" subtitle="Push notifications to users of the user app." />
      <Tabs
        ariaLabel="Notices section"
        value="push"
        onChange={(k) => k === 'notices' && navigate('/notices')}
        items={[
          { key: 'notices', label: 'Notices to astrologers' },
          { key: 'push', label: 'Push to users' },
        ]}
      />

      <PushForm key={editing?.id ?? 'new'} editing={editing} onDone={() => setEditing(null)} />

      <Card title="Sent & scheduled">
        <DataTable
          rows={pushes}
          rowKey={(p) => p.id}
          minWidth={860}
          columns={[
            { key: 'p', header: 'Push', width: 320, render: (p) => <TwoLine main={p.title} sub={`Opens ${p.opens}`} /> },
            { key: 'a', header: 'Sent to', width: 200, render: (p) => p.audience },
            { key: 'w', header: 'When', width: 140, render: (p) => p.when },
            { key: 'o', header: 'Opened', width: 80, align: 'right', render: (p) => p.opened },
            { key: 's', header: 'Status', width: 100, render: (p) => <Pill tone={p.status === 'Sent' ? 'success' : p.status === 'Scheduled' ? 'brand' : 'muted'}>{p.status}</Pill> },
            {
              key: 'x',
              header: 'Actions',
              srHeader: true,
              align: 'right',
              render: (p) =>
                p.status === 'Scheduled' ? (
                  <RowActions>
                    <Button
                      size="sm"
                      onClick={() => {
                        setEditing(p);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      Edit
                    </Button>
                    <Button size="sm" variant="dangerSoft" onClick={() => setCancelling(p)}>
                      Cancel
                    </Button>
                  </RowActions>
                ) : null,
            },
          ]}
        />
      </Card>

      <ConfirmDialog
        open={!!cancelling}
        onClose={() => setCancelling(null)}
        title="Cancel this scheduled push?"
        description={cancelling ? `“${cancelling.title}” will not be sent to ${cancelling.audience}.` : ''}
        confirmLabel="Cancel push"
        onConfirm={async () => {
          if (!cancelling) return;
          await noticesApi.cancelPush(cancelling.id);
          toast.success('Scheduled push cancelled.');
          if (editing?.id === cancelling.id) setEditing(null);
          setCancelling(null);
        }}
      />
    </div>
  );
}

function PushForm({ editing, onDone }: { editing: PushNotification | null; onDone: () => void }) {
  const toast = useToast();
  const [title, setTitle] = useState(editing?.title ?? '');
  const [message, setMessage] = useState(editing?.message ?? '');
  const [audience, setAudience] = useState(editing?.audience ?? AUDIENCES[1]);
  const [opens, setOpens] = useState(editing?.opens ?? OPENS[0]);
  const [when, setWhen] = useState<When>('schedule');
  const [date, setDate] = useState('2026-12-08');
  const [time, setTime] = useState('7:00 PM');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const e: Record<string, string> = {};
    if (title.trim().length < 5) e.title = 'Enter a title (5+ characters).';
    if (message.trim().length < 10) e.message = 'Write the message (10+ characters).';
    if (when === 'schedule' && (!date || date < '2026-12-07')) e.date = 'Pick today or a later date.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const whenLabel = when === 'now' ? '7 Dec, now' : `${formatDate(date, { year: false, pad: false })}, ${time}`;
    if (editing) {
      await noticesApi.updatePush(editing.id, { title: title.trim(), message: message.trim(), audience, opens, when: whenLabel, status: when === 'now' ? 'Sent' : 'Scheduled' });
      toast.success('Push updated.');
      onDone();
    } else {
      await noticesApi.schedulePush({ title: title.trim(), message: message.trim(), audience, opens, when: whenLabel, status: when === 'now' ? 'Sent' : 'Scheduled' });
      toast.success(when === 'now' ? `Push sent to ${audience}.` : `Push scheduled for ${whenLabel}.`);
      setTitle('');
      setMessage('');
    }
    setBusy(false);
  };

  return (
    <div className="split" style={{ ['--aside' as string]: '396px' }}>
      <Card title={editing ? 'Edit scheduled push' : 'New push'} actions={editing ? <Button size="sm" onClick={onDone}>Cancel edit</Button> : undefined}>
        <form className="stack-16" onSubmit={submit} noValidate>
          <TextField label="Title" value={title} maxLength={50} onChange={(v) => { setTitle(v); setErrors((x) => ({ ...x, title: undefined })); }} placeholder="Your free 2-minute chat is waiting" suffix={<span className="t-small-muted">{title.length} / 50</span>} error={errors.title} />
          <TextAreaField label="Message" value={message} onChange={(v) => { setMessage(v); setErrors((x) => ({ ...x, message: undefined })); }} rows={3} counter={150} error={errors.message} />
          <FieldGroup label="Send to">
            <ChipGroup<string> ariaLabel="Audience" options={AUDIENCES.map((a) => ({ key: a, label: a }))} value={[audience]} onChange={(v) => v[0] && setAudience(v[v.length - 1])} />
          </FieldGroup>
          <div className="form-grid">
            <SelectField label="Opens" value={opens} onChange={setOpens} options={OPENS} />
            <FieldGroup label="When">
              <Tabs<When> ariaLabel="When" value={when} onChange={setWhen} items={[{ key: 'now', label: 'Send now' }, { key: 'schedule', label: 'Schedule' }]} />
            </FieldGroup>
            {when === 'schedule' && (
              <>
                <TextField label="Date" type="date" min="2026-12-07" value={date} onChange={(v) => { setDate(v); setErrors((x) => ({ ...x, date: undefined })); }} error={errors.date} />
                <SelectField label="Time" value={time} onChange={setTime} options={timeSlots(6, 22)} />
              </>
            )}
          </div>
          <div className="row" style={{ gap: 10, justifyContent: 'flex-end' }}>
            <Button onClick={() => toast.success('Test push sent to your phone (mock).')}>Send test to me</Button>
            <Button variant="primary" type="submit" loading={busy}>
              {when === 'now' ? 'Send push' : editing ? 'Save push' : 'Schedule push'}
            </Button>
          </div>
        </form>
      </Card>

      <Card title="Preview">
        <div style={{ background: 'var(--color-sidebar)', borderRadius: 20, padding: '20px 14px 60px', color: '#fff' }}>
          <div style={{ textAlign: 'center', fontSize: 30, fontWeight: 300, marginBottom: 16 }}>{when === 'now' ? '9:41' : time.replace(/ (AM|PM)/, '')}</div>
          <div style={{ background: 'rgba(255,255,255,0.92)', color: 'var(--color-text)', borderRadius: 14, padding: 12, display: 'flex', gap: 10 }}>
            <span style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--color-primary)', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, flex: '0 0 auto' }}>A</span>
            <div className="stack-8" style={{ gap: 2, minWidth: 0 }}>
              <span className="t-small-muted">ASTROVEDAS · now</span>
              <span className="t-strong">{title || 'Push title'}</span>
              <span className="t-secondary" style={{ fontSize: 13 }}>{message || 'Push message'}</span>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
