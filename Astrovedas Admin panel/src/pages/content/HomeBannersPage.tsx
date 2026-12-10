import { useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Toggle } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/PageHeader';
import { SelectField, TextField } from '../../components/forms/Field';
import { FilePicker, type PickedFile } from '../../components/forms/FilePicker';
import { ConfirmDialog } from '../../components/modals/ConfirmDialog';
import { DataTable, RowActions, TwoLine } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { contentApi } from '../../services/api';
import { db } from '../../services/db';
import type { Banner } from '../../types';
import { formatDate } from '../../utils/format';
import { useStore } from '../../utils/store';
import { ContentTabs } from './ContentTabs';

const OPENS = ['Premium – what you get', 'Free chat', 'Pooja · Satyanarayan', 'Pooja · Rudrabhishek', 'Store · Rudraksha', 'Store · Gemstones', 'Categories · Career', 'Recharge'];

/** Figma: A32 Content – Home banners. Delete confirmation and edit mode are code-built. */
export default function HomeBannersPage() {
  const toast = useToast();
  const banners = useStore(db.banners);
  const [editing, setEditing] = useState<Banner | null>(null);
  const [deleting, setDeleting] = useState<Banner | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const move = async (id: string, dir: -1 | 1) => {
    await contentApi.moveBanner(id, dir);
  };

  const dropOn = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const from = banners.findIndex((b) => b.id === dragId);
    const to = banners.findIndex((b) => b.id === targetId);
    db.banners.set((list) => {
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
    setDragId(null);
    toast.success('Banner order saved.');
  };

  return (
    <div className="stack">
      <PageHeader
        title="Content"
        subtitle="Everything users and astrologers read or watch in the apps."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setEditing(null);
              formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              formRef.current?.querySelector<HTMLInputElement>('input[type="text"]')?.focus();
            }}
          >
            + Add banner
          </Button>
        }
      />
      <ContentTabs current="/content/banners" />

      <Card title="Home banners" actions={<span className="t-small-muted">User app Home carousel, shown in this order</span>}>
        <DataTable
          rows={banners}
          rowKey={(b) => b.id}
          minWidth={860}
          empty={{ title: 'No banners', body: 'The Home carousel is hidden until you add one.' }}
          rowProps={(b) => ({
            onDragOver: (e) => e.preventDefault(),
            onDrop: () => dropOn(b.id),
            style: dragId === b.id ? { opacity: 0.5 } : undefined,
          })}
          columns={[
            {
              key: 'h',
              header: 'Order',
              srHeader: true,
              width: 70,
              render: (b) => {
                const i = banners.indexOf(b);
                return (
                  <div className="row" style={{ gap: 8 }}>
                    <button
                      type="button"
                      draggable
                      onDragStart={() => setDragId(b.id)}
                      onDragEnd={() => setDragId(null)}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowUp' && i > 0) {
                          e.preventDefault();
                          void move(b.id, -1);
                        }
                        if (e.key === 'ArrowDown' && i < banners.length - 1) {
                          e.preventDefault();
                          void move(b.id, 1);
                        }
                      }}
                      aria-label={`Reorder ${b.title}. Drag, or use the arrow keys.`}
                      style={{ border: 0, background: 'none', cursor: 'grab', color: 'var(--color-text-muted)', fontSize: 16, padding: 4 }}
                    >
                      ⋮⋮
                    </button>
                    <span className="t-strong">{i + 1}</span>
                  </div>
                );
              },
            },
            { key: 'b', header: 'Banner', width: 330, render: (b) => <TwoLine main={b.title} sub={b.sub} /> },
            { key: 'o', header: 'Opens', width: 190, render: (b) => b.opens },
            { key: 's', header: 'Shows', width: 140, render: (b) => b.shows },
            {
              key: 'l',
              header: 'Live',
              width: 60,
              align: 'center',
              render: (b) => (
                <RowActions>
                  <Toggle
                    checked={b.live}
                    label={`${b.title} live`}
                    onChange={async (v) => {
                      await contentApi.saveBanner({ ...b, live: v });
                      toast.success(v ? `${b.title} is live on Home.` : `${b.title} is hidden.`);
                    }}
                  />
                </RowActions>
              ),
            },
            {
              key: 'a',
              header: 'Actions',
              srHeader: true,
              align: 'right',
              render: (b) => (
                <RowActions>
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditing(b);
                      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                  >
                    Edit
                  </Button>
                  <Button size="sm" variant="dangerSoft" onClick={() => setDeleting(b)}>
                    Delete
                  </Button>
                </RowActions>
              ),
            },
          ]}
        />
      </Card>

      <div ref={formRef}>
        <BannerForm key={editing?.id ?? 'new'} banner={editing} count={banners.length} onDone={() => setEditing(null)} />
      </div>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title={`Delete “${deleting?.title ?? ''}”?`}
        description="It is removed from the Home carousel right away. This cannot be undone."
        confirmLabel="Delete banner"
        onConfirm={async () => {
          if (!deleting) return;
          await contentApi.deleteBanner(deleting.id);
          toast.success('Banner deleted.');
          if (editing?.id === deleting.id) setEditing(null);
          setDeleting(null);
        }}
      />
    </div>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "26 Dec – 2 Jan" → ['2026-12-26', '2027-01-02'] (best effort for editing). */
function parseShows(shows: string): [string, string] {
  const parts = shows.split(' – ');
  if (parts.length !== 2) return ['', ''];
  const toIso = (s: string, year: number) => {
    const [d, m] = s.trim().split(' ');
    const mi = MONTHS.indexOf(m);
    return mi < 0 ? '' : `${year}-${String(mi + 1).padStart(2, '0')}-${String(Number(d)).padStart(2, '0')}`;
  };
  const start = toIso(parts[0], 2026);
  let end = toIso(parts[1], 2026);
  if (end && start && end < start) end = toIso(parts[1], 2027);
  return [start, end];
}

function BannerForm({ banner, count, onDone }: { banner: Banner | null; count: number; onDone: () => void }) {
  const toast = useToast();
  const [initialStart, initialEnd] = banner ? parseShows(banner.shows) : ['2026-12-26', '2027-01-02'];
  const [image, setImage] = useState<PickedFile | null>(null);
  const [title, setTitle] = useState(banner?.title ?? '');
  const [opens, setOpens] = useState(banner?.opens ?? 'Store · Rudraksha');
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);
  const [always, setAlways] = useState(banner?.shows === 'Always');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const e: Record<string, string> = {};
    if (!banner && !image) e.image = 'Upload a 1080 × 400 image.';
    if (title.trim().length < 5) e.title = 'Enter a title (5+ characters).';
    if (!always) {
      if (!start) e.start = 'Pick a start date.';
      if (!end) e.end = 'Pick an end date.';
      else if (start && end < start) e.end = 'End date is before the start date.';
    }
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const shows = always ? 'Always' : `${formatDate(start, { year: false, pad: false })} – ${formatDate(end, { year: false, pad: false })}`;
    await contentApi.saveBanner({
      id: banner?.id ?? `B-${Date.now()}`,
      title: title.trim(),
      sub: banner?.sub ?? (image ? 'Image 1080 × 400' : ''),
      opens,
      shows,
      live: banner?.live ?? start <= '2026-12-07',
    });
    setBusy(false);
    toast.success(banner ? 'Banner saved.' : `Banner added as #${count + 1} in the carousel.`);
    onDone();
    if (!banner) {
      setTitle('');
      setImage(null);
    }
  };

  return (
    <Card title={banner ? `Edit banner · ${banner.title}` : 'Add banner'} actions={banner ? <Button size="sm" onClick={onDone}>Cancel edit</Button> : undefined}>
      <form className="stack-16" onSubmit={submit} noValidate>
        <div className="row-wrap" style={{ gap: 12, alignItems: 'center' }}>
          {image ? (
            <img src={image.url} alt="" style={{ width: 216, height: 80, objectFit: 'cover', borderRadius: 10 }} />
          ) : (
            <span
              style={{ width: 216, height: 80, borderRadius: 10, border: `1px dashed ${errors.image ? 'var(--color-danger)' : 'var(--color-primary)'}`, display: 'grid', placeItems: 'center', color: 'var(--color-primary)', fontWeight: 700, fontSize: 12.5, background: 'var(--color-bg)' }}
            >
              {banner ? 'Current image' : '1080 × 400'}
            </span>
          )}
          <FilePicker
            label={image || banner ? 'Replace image' : '+ Upload image (1080 × 400)'}
            accept="image/png,image/jpeg,image/webp"
            maxMB={3}
            onError={toast.error}
            onPick={(f) => {
              setImage(f);
              setErrors((x) => ({ ...x, image: undefined }));
            }}
          />
          {errors.image && <span className="c-danger t-small-muted">{errors.image}</span>}
        </div>
        <div className="form-grid" style={{ ['--cols' as string]: 4 }}>
          <TextField label="Title" value={title} onChange={(v) => { setTitle(v); setErrors((x) => ({ ...x, title: undefined })); }} placeholder="New year rudraksha sale" error={errors.title} maxLength={50} />
          <SelectField label="Opens" value={opens} onChange={setOpens} options={OPENS} />
          <TextField label="Start date" type="date" value={always ? '' : start} disabled={always} onChange={(v) => { setStart(v); setErrors((x) => ({ ...x, start: undefined })); }} error={errors.start} />
          <TextField label="End date" type="date" value={always ? '' : end} disabled={always} min={start} onChange={(v) => { setEnd(v); setErrors((x) => ({ ...x, end: undefined })); }} error={errors.end} />
        </div>
        <div className="row" style={{ gap: 12 }}>
          <label className="row t-secondary" style={{ gap: 8 }}>
            <Toggle checked={always} onChange={setAlways} label="Show always" /> Show always
          </label>
          <span className="spacer" />
          <Button variant="primary" type="submit" loading={busy}>
            Save banner
          </Button>
        </div>
      </form>
    </Card>
  );
}
