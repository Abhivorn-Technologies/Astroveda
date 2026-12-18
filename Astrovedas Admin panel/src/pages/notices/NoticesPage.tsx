import { useEffect, useState, type FormEvent } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { SettingRow, Tabs } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill, type PillTone } from '../../components/common/Pill';
import { FieldGroup, SelectField, TextAreaField, TextField } from '../../components/forms/Field';
import { Modal } from '../../components/modals/Modal';
import { DataTable, RowActions, TwoLine } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { navigate, useLocation } from '../../routes/router';
import { noticesApi } from '../../services/api';
import { db } from '../../services/db';
import type { Notice, NoticeAck, NoticeType } from '../../types';
import { formatDate } from '../../utils/format';
import { useStore } from '../../utils/store';

type Filter = 'all' | NoticeType;
const TYPE_TONE: Record<NoticeType, PillTone> = { 'Action required': 'danger', 'Terms update': 'info', Warning: 'warning' };

/** Figma: A18 Notices. Notice preview dialog is code-built. */
export default function NoticesPage() {
  const toast = useToast();
  const notices = useStore(db.notices);
  const acks = useStore(db.noticeAcks);
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState(notices[0]?.id);
  const selected = notices.find((n) => n.id === selectedId) ?? notices[0];
  const rows = notices.filter((n) => filter === 'all' || n.type === filter);
  const [ackRows, setAckRows] = useState<NoticeAck[]>([]);
  const [acksLoading, setAcksLoading] = useState(false);

  useEffect(() => {
    if (!selected) {
      setAckRows([]);
      return;
    }
    if (selected.recipients && selected.recipients.length > 0) {
      setAckRows(selected.recipients);
      return;
    }
    let cancelled = false;
    setAcksLoading(true);
    noticesApi
      .getAcknowledgements(selected.id)
      .then((list) => {
        if (!cancelled) {
          setAckRows(list.length > 0 ? list : selected.id === 'N-41' ? acks : []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAckRows(selected.id === 'N-41' ? acks : []);
        }
      })
      .finally(() => {
        if (!cancelled) setAcksLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected?.id, selected?.recipients, acks]);

  const showAcks = ackRows.length > 0;

  return (
    <div className="stack">
      <PageHeader
        title="Notices"
        subtitle="Send read-only notices to astrologers. They appear in the partner app under Me → Notices."
        actions={
          <>
            <Button onClick={() => navigate('/notices/push')}>Push to users</Button>
            <Button variant="primary" onClick={() => document.getElementById('notice-subject')?.focus()}>
              + New notice
            </Button>
          </>
        }
      />

      <div className="split" style={{ ['--aside' as string]: '456px' }}>
        <div className="stack">
          <Card
            title="Sent notices"
            actions={
              <Tabs<Filter>
                ariaLabel="Notice type"
                value={filter}
                onChange={setFilter}
                items={[
                  { key: 'all', label: 'All' },
                  { key: 'Action required', label: 'Action required' },
                  { key: 'Terms update', label: 'Terms' },
                  { key: 'Warning', label: 'Warnings' },
                ]}
              />
            }
          >
            <DataTable
              rows={rows}
              rowKey={(n) => n.id}
              minWidth={560}
              onRowClick={(n) => setSelectedId(n.id)}
              isSelected={(n) => n.id === selected?.id}
              empty={{ title: 'No notices of this type' }}
              columns={[
                { key: 'n', header: 'Notice', width: 250, render: (n) => <TwoLine main={n.subject} sub={n.sentLabel} /> },
                { key: 't', header: 'Type', width: 130, render: (n) => <Pill tone={TYPE_TONE[n.type]}>{n.type}</Pill> },
                { key: 's', header: 'Sent to', width: 110, render: (n) => n.sentTo },
                { key: 'r', header: 'Read', align: 'right', render: (n) => <span className={n.read < n.total ? undefined : 'c-success'}>{n.read} / {n.total}</span> },
              ]}
            />
          </Card>

          {selected && (
            <Card title={`Acknowledgements · ${selected.subject}`} actions={<span className="t-small-muted">{selected.total - selected.read} have not read</span>}>
              {acksLoading ? (
                <p className="t-secondary">Loading acknowledgements…</p>
              ) : showAcks ? (
                <DataTable
                  rows={ackRows}
                  rowKey={(a) => a.astrologerId}
                  minWidth={520}
                  columns={[
                    {
                      key: 'a',
                      header: 'Astrologer',
                      width: 240,
                      render: (a) => (
                        <div className="row" style={{ gap: 10 }}>
                          <Avatar name={a.astrologerName} size={32} />
                          <TwoLine main={a.astrologerName} sub={`ID ${a.astrologerId}`} />
                        </div>
                      ),
                    },
                    { key: 'r', header: 'Read', width: 100, render: (a) => <Pill tone={a.read ? 'success' : 'muted'}>{a.read ? 'Read' : 'Not read'}</Pill> },
                    {
                      key: 'k',
                      header: 'Acknowledged',
                      render: (a) =>
                        a.acknowledged ? (
                          a.acknowledged
                        ) : a.read ? (
                          <span className="t-muted">Not yet</span>
                        ) : (
                          <RowActions>
                            <Button
                              size="sm"
                              onClick={async () => {
                                await noticesApi.remind(a.astrologerId, selected.id);
                                toast.success(`Reminder sent to ${a.astrologerName}.`);
                              }}
                            >
                              Send reminder
                            </Button>
                          </RowActions>
                        ),
                    },
                  ]}
                />
              ) : (
                <p className="t-secondary">
                  {selected.read} of {selected.total} have read this notice.
                </p>
              )}
            </Card>
          )}
        </div>
        <NewNoticeCard />
      </div>
    </div>
  );
}

function NewNoticeCard() {
  const toast = useToast();
  const { search } = useLocation();
  const astrologers = useStore(db.astrologers);
  const preTo = search.get('to');
  const [type, setType] = useState<NoticeType>('Action required');
  const [to, setTo] = useState(preTo && astrologers.some((a) => a.id === preTo) ? preTo : 'all');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [due, setDue] = useState('');
  const [ack, setAck] = useState(true);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);

  const totalAstrologers = astrologers.length;
  const onlineAstrologers = astrologers.filter((a) => a.status === 'Online').length;
  const todayIso = new Date().toISOString().slice(0, 10);

  const toOptions = [
    { value: 'all', label: `All astrologers (${totalAstrologers})` },
    { value: 'online', label: `Online now (${onlineAstrologers})` },
    ...astrologers.map((a) => ({ value: a.id, label: `${a.name} · ${a.id}` })),
  ];

  const validate = () => {
    const e: Record<string, string> = {};
    if (subject.trim().length < 5) e.subject = 'Enter a subject (5+ characters).';
    if (message.trim().length < 15) e.message = 'Write the message (15+ characters).';
    if (due && due < todayIso) e.due = 'Due date can’t be in the past.';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!validate()) return;
    setBusy(true);
    const single = astrologers.find((a) => a.id === to);
    const notice: Omit<Notice, 'id' | 'read' | 'sentLabel'> = {
      subject: subject.trim(),
      message: message.trim(),
      type,
      sentTo: single ? '1 astrologer' : to === 'online' ? `Online · ${onlineAstrologers}` : `All · ${totalAstrologers}`,
      total: single ? 1 : to === 'online' ? onlineAstrologers : totalAstrologers,
      dueDate: due ? formatDate(due) : undefined,
      acknowledge: ack,
      target: single ? 'single' : to,
      targetAstrologerId: single?.id,
    };
    const created = await noticesApi.send(notice);
    setBusy(false);
    setPreview(false);
    toast.success(`Notice sent to ${single ? single.name : created?.sentTo ?? notice.sentTo}.`);
    setSubject('');
    setMessage('');
    setDue('');
  };

  return (
    <Card title="New notice">
      <form className="stack-16" onSubmit={send} noValidate>
        <FieldGroup label="Type">
          <Tabs<NoticeType>
            ariaLabel="Notice type"
            value={type}
            onChange={setType}
            items={[
              { key: 'Action required', label: 'Action required' },
              { key: 'Terms update', label: 'Terms update' },
              { key: 'Warning', label: 'Warning' },
            ]}
          />
        </FieldGroup>
        <SelectField label="Send to" value={to} onChange={setTo} options={toOptions} />
        <TextField id="notice-subject" label="Subject" value={subject} onChange={(v) => { setSubject(v); setErrors((x) => ({ ...x, subject: undefined })); }} placeholder="Update your bank details" maxLength={60} error={errors.subject} />
        <TextAreaField label="Message" value={message} onChange={(v) => { setMessage(v); setErrors((x) => ({ ...x, message: undefined })); }} rows={4} counter={500} error={errors.message} />
        <TextField label="Due date (optional)" type="date" min={todayIso} value={due} onChange={(v) => { setDue(v); setErrors((x) => ({ ...x, due: undefined })); }} error={errors.due} />
        <SettingRow title="Ask to acknowledge" hint="Astrologer taps “I have read this”" checked={ack} onChange={setAck} />
        <div className="row" style={{ gap: 10 }}>
          <Button onClick={() => validate() && setPreview(true)} style={{ flex: 1 }}>
            Preview
          </Button>
          <Button variant="primary" type="submit" loading={busy} style={{ flex: 1 }}>
            Send notice
          </Button>
        </div>
      </form>

      <Modal
        open={preview}
        onClose={() => setPreview(false)}
        heading="Preview · Partner app → Me → Notices"
        width={420}
        fillFooter
        footer={
          <>
            <Button onClick={() => setPreview(false)}>Edit</Button>
            <Button variant="primary" loading={busy} onClick={() => send()}>
              Send notice
            </Button>
          </>
        }
      >
        <div className="stack-8" style={{ border: '1px solid var(--color-border)', borderRadius: 14, padding: 16 }}>
          <Pill tone={TYPE_TONE[type]}>{type}</Pill>
          <span className="t-strong">{subject}</span>
          <p className="t-secondary" style={{ margin: 0 }}>{message}</p>
          {due && <span className="t-small-muted">Due {formatDate(due)}</span>}
          {ack && (
            <Button size="sm" variant="primarySoft" disabled>
              I have read this
            </Button>
          )}
        </div>
      </Modal>
    </Card>
  );
}
