import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Note, StarScore, Tabs } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { FieldGroup, TextAreaField, TextField } from '../../components/forms/Field';
import { ConfirmDialog } from '../../components/modals/ConfirmDialog';
import { useToast } from '../../hooks/useToast';
import { contentApi } from '../../services/api';
import { db } from '../../services/db';
import type { HoroscopeEntry } from '../../types';
import { cx } from '../../utils/format';
import { useStore } from '../../utils/store';
import { ContentTabs } from './ContentTabs';
import styles from './Horoscope.module.css';

type Period = 'daily' | 'weekly' | 'monthly';
type Day = 'yesterday' | 'today' | 'tomorrow';
type ScoreKey = keyof HoroscopeEntry['scores'];

const SCORE_KEYS: ScoreKey[] = ['Love', 'Career', 'Health', 'Finance'];

const blank = (list: HoroscopeEntry[]): HoroscopeEntry[] =>
  list.map((h) => ({ ...h, done: false, text: '', colour: '', number: '', time: '', scores: { Love: 3, Career: 3, Health: 3, Finance: 3 } }));

/**
 * Figma: A34 Content – Horoscope.
 * Daily · Today is stored in the mock db; the other periods/days are kept in page state (mock only).
 */
export default function HoroscopePage() {
  const toast = useToast();
  const today = useStore(db.horoscope);
  const [period, setPeriod] = useState<Period>('daily');
  const [day, setDay] = useState<Day>('today');
  const [local, setLocal] = useState<Record<string, HoroscopeEntry[]>>(() => ({
    'daily:yesterday': today.map((h) => ({ ...h, done: true, text: h.text || `A calm day for ${h.sign}. Plans made today work out.`, colour: h.colour || 'White', number: h.number || '3', time: h.time || '9:00 – 10:30 AM' })),
  }));
  const [signIndex, setSignIndex] = useState(4);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [published, setPublished] = useState<Record<string, boolean>>({ 'daily:yesterday': true });

  const key = period === 'daily' ? `daily:${day}` : period;
  const entries = key === 'daily:today' ? today : local[key] ?? blank(today);
  const readOnly = key === 'daily:yesterday';
  const entry = entries[signIndex];
  const doneCount = entries.filter((e) => e.done).length;

  const write = async (next: HoroscopeEntry) => {
    if (key === 'daily:today') await contentApi.saveHoroscope(next);
    else setLocal((m) => ({ ...m, [key]: (m[key] ?? blank(today)).map((h) => (h.sign === next.sign ? next : h)) }));
    setPublished((p) => ({ ...p, [key]: false }));
  };

  const copyFromYesterday = async () => {
    const source = local['daily:yesterday'];
    if (!source) return;
    const targets = entries.filter((e) => !e.done);
    if (!targets.length) {
      toast.show('Every sign already has text. Nothing to copy.', 'info');
      return;
    }
    for (const t of targets) {
      const s = source.find((x) => x.sign === t.sign);
      if (s) await write({ ...s, done: false });
    }
    toast.success(`Copied ${targets.length} sign${targets.length > 1 ? 's' : ''} from yesterday as drafts. Review each and save.`);
  };

  const publish = async () => {
    await contentApi.publishHoroscope();
    setPublished((p) => ({ ...p, [key]: true }));
    setConfirmPublish(false);
    toast.success(`${period === 'daily' ? `Daily horoscope for ${day}` : period === 'weekly' ? 'Weekly horoscope (7–13 Dec)' : 'Monthly horoscope (December)'} published to the user app.`);
  };

  return (
    <div className="stack">
      <PageHeader
        title="Content"
        subtitle="Daily, weekly and monthly horoscope shown in the user app for each sign."
        actions={
          <>
            <Button onClick={copyFromYesterday} disabled={readOnly || period !== 'daily'}>
              Copy from yesterday
            </Button>
            <Button
              variant="primary"
              disabled={readOnly}
              onClick={() => {
                if (doneCount < 12) {
                  toast.error(`${12 - doneCount} sign${12 - doneCount > 1 ? 's are' : ' is'} still to do: ${entries.filter((e) => !e.done).map((e) => e.sign).join(', ')}.`);
                  return;
                }
                setConfirmPublish(true);
              }}
            >
              {published[key] ? 'Published ✓' : 'Publish'}
            </Button>
          </>
        }
      />
      <ContentTabs current="/content/horoscope" />

      <Tabs<Period>
        ariaLabel="Horoscope period"
        value={period}
        onChange={setPeriod}
        items={[
          { key: 'daily', label: 'Daily' },
          { key: 'weekly', label: 'Weekly · 7–13 Dec' },
          { key: 'monthly', label: 'Monthly · December' },
        ]}
      />

      <div className="split-reverse" style={{ ['--aside' as string]: '300px' }}>
        <Card title="Sign" actions={<span className="t-small-muted">{doneCount} of 12 done</span>}>
          <ul className={styles.signs}>
            {entries.map((e, i) => (
              <li key={e.sign}>
                <button type="button" className={cx(styles.sign, i === signIndex && styles.signActive)} aria-current={i === signIndex} onClick={() => setSignIndex(i)}>
                  <span>{e.sign}</span>
                  <Pill tone={e.done ? 'success' : 'warning'}>{e.done ? 'Done' : 'To do'}</Pill>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <SignEditor
          key={`${key}:${entry.sign}`}
          entry={entry}
          readOnly={readOnly}
          period={period}
          day={day}
          onDay={setDay}
          onSave={async (next, goNext) => {
            await write(next);
            if (goNext) {
              const nextIndex = entries.findIndex((e, i) => i > signIndex && !e.done);
              const wrap = entries.findIndex((e, i) => i !== signIndex && !e.done);
              const target = nextIndex >= 0 ? nextIndex : wrap;
              toast.success(target >= 0 ? `${next.sign} saved. Next: ${entries[target].sign}.` : `${next.sign} saved. All 12 signs are done — publish when ready.`);
              if (target >= 0) setSignIndex(target);
            } else {
              toast.success(`${next.sign} saved as draft.`);
            }
          }}
        />
      </div>

      <ConfirmDialog
        open={confirmPublish}
        onClose={() => setConfirmPublish(false)}
        icon="✓"
        iconTone="success"
        confirmVariant="primary"
        title="Publish horoscope for all 12 signs?"
        description="Users see the new text in the app right away. You can still edit a sign and publish again."
        confirmLabel="Publish"
        onConfirm={publish}
      />
    </div>
  );
}

function SignEditor({
  entry,
  readOnly,
  period,
  day,
  onDay,
  onSave,
}: {
  entry: HoroscopeEntry;
  readOnly: boolean;
  period: Period;
  day: Day;
  onDay: (d: Day) => void;
  onSave: (next: HoroscopeEntry, goNext: boolean) => Promise<void>;
}) {
  const [text, setText] = useState(entry.text);
  const [colour, setColour] = useState(entry.colour);
  const [number, setNumber] = useState(entry.number);
  const [time, setTime] = useState(entry.time);
  const [scores, setScores] = useState(entry.scores);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState<'draft' | 'next' | null>(null);

  const save = async (goNext: boolean) => {
    if (goNext) {
      const e: Record<string, string> = {};
      if (text.trim().length < 30) e.text = 'Write at least 30 characters.';
      if (!colour.trim()) e.colour = 'Required.';
      if (!/^\d{1,2}$/.test(number.trim())) e.number = '1–99.';
      if (!time.trim()) e.time = 'Required.';
      setErrors(e);
      if (Object.keys(e).length) return;
    }
    setBusy(goNext ? 'next' : 'draft');
    await onSave({ ...entry, text: text.trim(), colour: colour.trim(), number: number.trim(), time: time.trim(), scores, done: goNext ? true : entry.done && text.trim().length >= 30 }, goNext);
    setBusy(null);
  };

  return (
    <Card
      title={entry.sign}
      actions={
        period === 'daily' ? (
          <Tabs<Day>
            ariaLabel="Day"
            value={day}
            onChange={onDay}
            items={[
              { key: 'yesterday', label: 'Yesterday' },
              { key: 'today', label: 'Today · 7 Dec' },
              { key: 'tomorrow', label: 'Tomorrow' },
            ]}
          />
        ) : undefined
      }
    >
      {readOnly && <Note muted>Yesterday’s horoscope is already published and can’t be edited.</Note>}
      <TextAreaField
        label="Horoscope text"
        value={text}
        onChange={(v) => {
          setText(v);
          setErrors((x) => ({ ...x, text: undefined }));
        }}
        rows={4}
        counter={400}
        readOnly={readOnly}
        error={errors.text}
        placeholder={`What should ${entry.sign} know today?`}
      />
      <div className="form-grid" style={{ ['--cols' as string]: 3 }}>
        <TextField label="Lucky colour" value={colour} readOnly={readOnly} onChange={(v) => { setColour(v); setErrors((x) => ({ ...x, colour: undefined })); }} placeholder="Saffron" error={errors.colour} />
        <TextField label="Lucky number" value={number} readOnly={readOnly} inputMode="numeric" onChange={(v) => { setNumber(v.replace(/\D/g, '').slice(0, 2)); setErrors((x) => ({ ...x, number: undefined })); }} placeholder="5" error={errors.number} />
        <TextField label="Lucky time" value={time} readOnly={readOnly} onChange={(v) => { setTime(v); setErrors((x) => ({ ...x, time: undefined })); }} placeholder="10:30 – 11:45 AM" error={errors.time} />
      </div>
      <FieldGroup label="Scores (out of 5)">
        <div className="stack-12">
          {SCORE_KEYS.map((k) => (
            <div key={k} className="row" style={{ gap: 16 }}>
              <span className="t-body" style={{ width: 70 }}>
                {k}
              </span>
              <StarScore label={`${k} score`} value={scores[k]} onChange={(v) => !readOnly && setScores((s) => ({ ...s, [k]: v }))} />
            </div>
          ))}
        </div>
      </FieldGroup>
      {!readOnly && (
        <div className="row" style={{ gap: 10, justifyContent: 'flex-end' }}>
          <Button loading={busy === 'draft'} onClick={() => save(false)}>
            Save draft
          </Button>
          <Button variant="primary" loading={busy === 'next'} onClick={() => save(true)}>
            Save &amp; next sign
          </Button>
        </div>
      )}
    </Card>
  );
}
