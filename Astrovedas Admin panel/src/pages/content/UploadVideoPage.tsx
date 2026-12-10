import { useEffect, useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Note, RadioCards, Tabs } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { FieldGroup, SelectField, TextAreaField, TextField } from '../../components/forms/Field';
import { FilePicker, useRevokeOnChange, type PickedFile } from '../../components/forms/FilePicker';
import { useToast } from '../../hooks/useToast';
import { navigate, useLocation, useParams } from '../../routes/router';
import { contentApi } from '../../services/api';
import { db } from '../../services/db';
import type { Video } from '../../types';
import { cx } from '../../utils/format';
import { useStore } from '../../utils/store';
import NotFoundPage from '../NotFoundPage';
import { VideoThumb } from './VideoThumb';

type App = 'User' | 'Partner';
type Access = 'Premium' | 'Free';

const USER_TOPICS = ['Planets', 'Basics', 'Remedies', 'Panchang', 'Festivals', 'Vastu'];
const PARTNER_TOPICS = ['Getting started', 'Sessions', 'Earnings', 'Remedies', 'Policies'];

function formatLength(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Figma: A40 Upload video (partner app) and A40a Upload video – User app.
 * Edit mode (/content/videos/:id/edit) reuses the same layout.
 */
export default function UploadVideoPage() {
  const { id } = useParams<{ id?: string }>();
  const { search } = useLocation();
  const toast = useToast();
  const videos = useStore(db.videos);
  const existing = id ? videos.find((v) => v.id === id) : undefined;

  const [app, setApp] = useState<App>(existing?.app ?? (search.get('app') === 'partner' ? 'Partner' : 'User'));
  const [file, setFile] = useState<(PickedFile & { length?: string; resolution?: string }) | null>(null);
  const [thumb, setThumb] = useState<0 | 1 | 2>(0);
  const [customThumb, setCustomThumb] = useState<PickedFile | null>(null);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const topics = app === 'User' ? USER_TOPICS : PARTNER_TOPICS;
  const [topic, setTopic] = useState(existing?.topic ?? topics[0]);
  const sameApp = videos.filter((v) => v.app === app && v.id !== existing?.id);
  const [order, setOrder] = useState(String(existing?.order ?? sameApp.length + 1));
  const [access, setAccess] = useState<Access>(existing?.access ?? 'Premium');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState<'draft' | 'publish' | null>(null);
  useRevokeOnChange(file?.url);
  useRevokeOnChange(customThumb?.url);

  // Read duration and resolution from the picked file.
  useEffect(() => {
    if (!file || file.length) return;
    const el = document.createElement('video');
    el.preload = 'metadata';
    el.onloadedmetadata = () => {
      setFile((f) => (f && f.url === file.url ? { ...f, length: formatLength(el.duration), resolution: el.videoHeight ? `${el.videoHeight}p` : undefined } : f));
    };
    el.src = file.url;
  }, [file]);

  if (id && !existing) return <NotFoundPage />;

  const isUser = app === 'User';
  const length = file?.length ?? existing?.length ?? '—';
  const backTo = app === 'User' ? '/content/videos' : '/content/partner-videos';
  const clear = (k: string) => setErrors((e) => ({ ...e, [k]: undefined }));

  const save = async (status: Video['status']) => {
    const e: Record<string, string> = {};
    if (!existing && !file) e.file = 'Choose a video file to upload.';
    if (title.trim().length < 5) e.title = 'Enter a title (5+ characters).';
    if (status === 'Live' && description.trim().length < 10) e.description = 'Write a short description (10+ characters).';
    const o = Number(order);
    if (!(Number.isInteger(o) && o >= 1 && o <= sameApp.length + 1)) e.order = `1 to ${sameApp.length + 1}.`;
    setErrors(e);
    if (Object.keys(e).length) {
      toast.error('Please fix the highlighted fields.');
      return;
    }
    setBusy(status === 'Live' ? 'publish' : 'draft');
    const video: Video = {
      id: existing?.id ?? `V-${Date.now()}`,
      title: title.trim(),
      by: existing?.by ?? (isUser ? 'ASTROVEDAS team' : description.trim().slice(0, 40)),
      topic,
      length,
      views: existing?.views ?? null,
      access: isUser ? access : 'Free',
      status,
      app,
      description: description.trim(),
      added: status === 'Live' ? existing?.added && existing.added !== '—' ? existing.added : '7 Dec' : existing?.added ?? '—',
      order: o,
    };
    // Re-number the other videos of the same app so the order stays unique.
    db.videos.set((list) => {
      const others = list.filter((v) => v.app === app && v.id !== video.id).sort((a, b) => a.order - b.order);
      others.splice(o - 1, 0, video);
      const renumbered = new Map(others.map((v, i) => [v.id, i + 1]));
      return list.map((v) => (renumbered.has(v.id) ? { ...v, order: renumbered.get(v.id) ?? v.order } : v));
    });
    await contentApi.saveVideo({ ...video });
    setBusy(null);
    toast.success(
      status === 'Live'
        ? isUser
          ? 'Published. Users get a “New video” notification.'
          : 'Published. Astrologers get a “New video in Learn” notification.'
        : 'Saved as draft. Only admins can see it.',
    );
    navigate(backTo);
  };

  return (
    <div className="stack">
      <PageHeader
        back={{ label: 'Content', to: backTo }}
        title={existing ? 'Edit video' : 'Upload video'}
        subtitle={isUser ? 'Add a video to the user app. Choose if it is free or Premium.' : 'Add a video to the user app or the partner app.'}
        actions={
          <>
            <Button onClick={() => navigate(backTo)}>Cancel</Button>
            <Button loading={busy === 'draft'} onClick={() => save('Draft')}>
              Save draft
            </Button>
            <Button variant="primary" loading={busy === 'publish'} onClick={() => save('Live')}>
              Publish
            </Button>
          </>
        }
      />

      <div className="split" style={{ ['--aside' as string]: '396px' }}>
        <div className="stack">
          <Card title="Video file">
            <div className="row-wrap" style={{ gap: 12, alignItems: 'center' }}>
              <VideoThumb width={96} height={56} />
              <div className="stack-8" style={{ gap: 2, flex: 1, minWidth: 160 }}>
                <span className="t-strong">{file?.name ?? (existing ? `${existing.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}.mp4` : 'No file chosen')}</span>
                <span className="t-muted">
                  {file ? `${Math.max(1, Math.round(file.size / 1024 / 1024))} MB · ${length}${file.resolution ? ` · ${file.resolution}` : ''}` : existing ? `${length} · 1080p` : 'MP4 or MOV, up to 2 GB'}
                </span>
              </div>
              {(file || existing) && <Pill tone="success">Uploaded</Pill>}
              <FilePicker
                label={file || existing ? 'Replace' : 'Choose video'}
                variant={file || existing ? 'secondary' : 'primary'}
                accept="video/mp4,video/quicktime"
                maxMB={2048}
                onError={toast.error}
                onPick={(f) => {
                  setFile(f);
                  clear('file');
                }}
              />
            </div>
            {errors.file && <span className="c-danger t-small-muted">{errors.file}</span>}
            <FieldGroup label="Thumbnail" hint="Pick one from the video or upload your own (1280 × 720).">
              <div className="row-wrap" style={{ gap: 10 }}>
                {[0, 1].map((i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={thumb === i}
                    aria-label={`Frame ${i + 1}`}
                    onClick={() => setThumb(i as 0 | 1)}
                    className={cx('t-strong')}
                    style={{
                      width: 112,
                      height: 63,
                      borderRadius: 10,
                      border: thumb === i ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                      background: i === 0 ? 'var(--color-sidebar)' : 'var(--color-sidebar-account)',
                      color: '#fff',
                      cursor: 'pointer',
                    }}
                  >
                    {thumb === i ? '✓' : ''}
                  </button>
                ))}
                {customThumb ? (
                  <button
                    type="button"
                    aria-pressed={thumb === 2}
                    aria-label="Your thumbnail"
                    onClick={() => setThumb(2)}
                    style={{ width: 112, height: 63, padding: 0, borderRadius: 10, overflow: 'hidden', border: thumb === 2 ? '2px solid var(--color-primary)' : '1px solid var(--color-border)', cursor: 'pointer' }}
                  >
                    <img src={customThumb.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </button>
                ) : null}
                <FilePicker
                  label="+ Upload"
                  accept="image/png,image/jpeg,image/webp"
                  maxMB={2}
                  onError={toast.error}
                  onPick={(f) => {
                    setCustomThumb(f);
                    setThumb(2);
                  }}
                />
              </div>
            </FieldGroup>
          </Card>

          <Card title="Details">
            <TextField label="Title" value={title} onChange={(v) => { setTitle(v); clear('title'); }} placeholder={isUser ? 'Saturn transit 2027: what changes' : 'Accepting a chat or call request'} maxLength={70} error={errors.title} />
            <TextAreaField label="Short description" value={description} onChange={(v) => { setDescription(v); clear('description'); }} rows={2} counter={160} error={errors.description} />
            <div className="form-grid">
              <SelectField label="Topic" value={topics.includes(topic) ? topic : topics[0]} onChange={setTopic} options={topics} />
              <TextField label="Order in list" value={order} onChange={(v) => { setOrder(v.replace(/\D/g, '')); clear('order'); }} inputMode="numeric" error={errors.order} hint={`1 is shown first · ${sameApp.length + 1} videos`} />
            </div>
          </Card>
        </div>

        <div className="stack">
          <Card title="Show in">
            <Tabs<App>
              ariaLabel="Show in"
              value={app}
              onChange={(a) => {
                setApp(a);
                setTopic((a === 'User' ? USER_TOPICS : PARTNER_TOPICS)[0]);
              }}
              items={[
                { key: 'User', label: 'User app' },
                { key: 'Partner', label: 'Partner app' },
              ]}
            />
            {!isUser && <p className="t-small-muted">All partner app videos are free. They appear in Learn for every astrologer.</p>}
          </Card>

          {isUser && (
            <Card title="Who can watch">
              <RadioCards<Access>
                ariaLabel="Who can watch"
                value={access}
                onChange={setAccess}
                options={[
                  { key: 'Premium', title: '🔒 Premium', hint: 'Only Premium members (₹500 / year) can watch. Others see a lock and a “Get Premium” button.' },
                  { key: 'Free', title: 'Free', hint: 'Anyone with the app can watch, no subscription needed.' },
                ]}
              />
            </Card>
          )}

          <Card title="Preview">
            <div className="stack-8">
              <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', aspectRatio: '16 / 9', background: 'var(--color-sidebar)', display: 'grid', placeItems: 'center', color: '#fff', fontSize: 28 }}>
                {thumb === 2 && customThumb ? <img src={customThumb.url} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
                <span style={{ position: 'relative' }}>▶</span>
                {isUser && access === 'Premium' && (
                  <span style={{ position: 'absolute', top: 10, left: 10 }}>
                    <Pill tone="brand">🔒 Premium</Pill>
                  </span>
                )}
              </div>
              <span className="t-strong">{title || 'Video title'}</span>
              <span className="t-muted">
                {topic} · {length}
                {isUser ? ` · By ${existing?.by ?? 'ASTROVEDAS team'}` : ''}
              </span>
            </div>
          </Card>

          <Card title="Publish">
            <div className="row" style={{ gap: 8 }}>
              <Button variant="primary" loading={busy === 'publish'} onClick={() => save('Live')} style={{ flex: 1 }}>
                Publish now
              </Button>
              <Button loading={busy === 'draft'} onClick={() => save('Draft')} style={{ flex: 1 }}>
                Save as draft
              </Button>
            </div>
            <Note muted>
              {isUser ? 'Users get a “New video” notification. Free users see Premium videos locked.' : 'Astrologers get a “New video in Learn” notification.'}
            </Note>
          </Card>
        </div>
      </div>
    </div>
  );
}
