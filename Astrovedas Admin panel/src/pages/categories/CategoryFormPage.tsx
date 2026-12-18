import { useState, type FormEvent } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ChipGroup, DetailList, SettingRow } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/PageHeader';
import { FieldGroup, TextAreaField, TextField } from '../../components/forms/Field';
import { FilePicker, useRevokeOnChange, type PickedFile } from '../../components/forms/FilePicker';
import { useToast } from '../../hooks/useToast';
import { navigate, useParams } from '../../routes/router';
import { categoriesApi } from '../../services/api';
import { db } from '../../services/db';
import type { Category, SessionMode } from '../../types';
import { useStore } from '../../utils/store';
import type { Errors } from '../../utils/validation';
import NotFoundPage from '../NotFoundPage';

type Field = 'name' | 'shortLine' | 'headline' | 'explore' | 'price' | 'premiumPrice' | 'duration' | 'modes';

/**
 * Figma: A30 Add / edit category (drawn in edit mode for Career).
 * Add mode reuses the same layout with empty fields.
 */
export default function CategoryFormPage() {
  const { id } = useParams<{ id?: string }>();
  const toast = useToast();
  const categories = useStore(db.categories);
  const existing = id ? categories.find((c) => c.id === id) : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [shortLine, setShortLine] = useState(existing?.shortLine ?? '');
  const [headline, setHeadline] = useState(existing?.headline ?? '');
  const [explore, setExplore] = useState<[string, string, string]>(existing?.explore ?? ['', '', '']);
  const [disclaimer, setDisclaimer] = useState(existing?.disclaimer ?? '');
  const [price, setPrice] = useState(String(existing?.price ?? 200));
  const [premiumPrice, setPremiumPrice] = useState(existing?.premiumPrice != null ? String(existing.premiumPrice) : '');
  const [duration, setDuration] = useState(String(existing?.duration ?? 6));
  const [modes, setModes] = useState<SessionMode[]>(existing?.modes ?? ['Chat']);
  const [visible, setVisible] = useState(existing?.visible ?? true);
  const [icon, setIcon] = useState<PickedFile | null>(null);
  const [errors, setErrors] = useState<Errors<Field>>({});
  const [saving, setSaving] = useState(false);
  useRevokeOnChange(icon?.url);

  if (id && !existing) return <NotFoundPage />;

  const priceNum = Number(price) || 0;
  const premiumPriceNum = premiumPrice.trim() ? Number(premiumPrice) : null;
  const discountPct =
    priceNum > 0 && premiumPriceNum !== null && premiumPriceNum <= priceNum
      ? Math.round(((priceNum - premiumPriceNum) / priceNum) * 100)
      : null;
  const order = existing ? categories.findIndex((c) => c.id === existing.id) + 1 : categories.length + 1;
  const total = existing ? categories.length : categories.length + 1;
  const clear = (f: Field) => errors[f] && setErrors((e) => ({ ...e, [f]: undefined }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const e: Errors<Field> = {};
    if (name.trim().length < 3) e.name = 'Enter a category name.';
    else if (categories.some((c) => c.id !== existing?.id && c.name.toLowerCase() === name.trim().toLowerCase())) e.name = 'A category with this name already exists.';
    if (!shortLine.trim()) e.shortLine = 'Enter a short line.';
    if (!headline.trim()) e.headline = 'Enter a headline.';
    if (explore.some((x) => !x.trim())) e.explore = 'Write all 3 lines.';
    if (!(priceNum >= 50 && priceNum <= 5000)) e.price = '₹50 to ₹5,000.';
    const premiumPriceNum = premiumPrice.trim() ? Number(premiumPrice) : null;
    if (premiumPriceNum !== null && !(premiumPriceNum >= 1 && premiumPriceNum <= priceNum)) {
      e.premiumPrice = '₹1 to category price.';
    }
    const d = Number(duration);
    if (!(d >= 3 && d <= 60)) e.duration = '3 to 60 minutes.';
    if (modes.length === 0) e.modes = 'Allow at least one mode.';
    setErrors(e);
    if (Object.keys(e).length) {
      toast.error('Please fix the highlighted fields.');
      return;
    }
    setSaving(true);
    const category: Category = {
      id: existing?.id ?? name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: name.trim(),
      shortLine: shortLine.trim(),
      headline: headline.trim(),
      explore: explore.map((x) => x.trim()) as [string, string, string],
      disclaimer: disclaimer.trim(),
      modes,
      duration: d,
      price: priceNum,
      premiumPrice: premiumPriceNum,
      astrologers: existing?.astrologers ?? 0,
      booked: existing?.booked ?? 0,
      visible,
    };
    await categoriesApi.save(category);
    setSaving(false);
    toast.success(existing ? `${category.name} saved. Changes apply to new bookings.` : `${category.name} added.`);
    navigate('/categories');
  };

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <PageHeader
        back={{ label: 'Categories & pricing', to: '/categories' }}
        title={existing ? 'Edit category' : 'Add category'}
        subtitle={
          existing
            ? `${existing.name.split(' ')[0]} · ₹${existing.price} for ${existing.duration} minutes. Changes apply to new bookings.`
            : 'Fixed-price consultation shown in the User app.'
        }
        actions={
          <>
            <Button onClick={() => navigate('/categories')}>Cancel</Button>
            <Button variant="primary" type="submit" loading={saving}>
              Save category
            </Button>
          </>
        }
      />

      <div className="split" style={{ ['--aside' as string]: '396px' }}>
        <div className="stack">
          <Card title="Name and text">
            <TextField label="Name" value={name} onChange={(v) => { setName(v); clear('name'); }} placeholder="Career" error={errors.name} />
            <TextField label="Short line" value={shortLine} onChange={(v) => { setShortLine(v); clear('shortLine'); }} placeholder="Purpose & professional growth" maxLength={40} error={errors.shortLine} />
            <TextField label="Headline" value={headline} onChange={(v) => { setHeadline(v); clear('headline'); }} placeholder="Know the right time for your next career move" maxLength={70} error={errors.headline} />
            <FieldGroup label="What you can explore (3 lines)" hint={errors.explore ? <span className="c-danger">{errors.explore}</span> : undefined}>
              <div className="stack-8">
                {explore.map((line, i) => (
                  <TextField
                    key={i}
                    aria-label={`Explore line ${i + 1}`}
                    value={line}
                    maxLength={60}
                    placeholder={['Career strengths and the right field', 'Job change and promotion timing', 'Business or job: which suits you'][i]}
                    onChange={(v) => {
                      const next = [...explore] as [string, string, string];
                      next[i] = v;
                      setExplore(next);
                      clear('explore');
                    }}
                  />
                ))}
              </div>
            </FieldGroup>
            <TextAreaField
              label="Disclaimer (optional)"
              value={disclaimer}
              onChange={setDisclaimer}
              placeholder={existing && !existing.disclaimer ? `Not shown for ${existing.name.split(' ')[0]}. Used for Health and Finance.` : 'Shown under the booking button.'}
              rows={2}
            />
          </Card>

          <Card title="Price and time">
            <div className="form-grid" style={{ ['--cols' as string]: 3 }}>
              <TextField label="Price" value={price} onChange={(v) => { setPrice(v.replace(/\D/g, '')); clear('price'); }} inputMode="numeric" suffix="₹" error={errors.price} />
              <TextField label="Time" value={duration} onChange={(v) => { setDuration(v.replace(/\D/g, '')); clear('duration'); }} inputMode="numeric" suffix="min" error={errors.duration} />
              <TextField
                label="Premium price"
                value={premiumPrice}
                onChange={(v) => { setPremiumPrice(v.replace(/\D/g, '')); clear('premiumPrice'); }}
                inputMode="numeric"
                suffix="₹"
                placeholder="Optional"
                error={errors.premiumPrice}
                hint={discountPct !== null ? `${discountPct}% off original price.` : 'Leave blank for global Premium discount.'}
              />
            </div>
            <FieldGroup label="Modes allowed" hint={errors.modes ? <span className="c-danger">{errors.modes}</span> : undefined}>
              <ChipGroup<SessionMode>
                ariaLabel="Modes allowed"
                multiple
                options={[
                  { key: 'Chat', label: 'Chat' },
                  { key: 'Call', label: 'Call' },
                ]}
                value={modes}
                onChange={(v) => { setModes(v); clear('modes'); }}
              />
            </FieldGroup>
          </Card>
        </div>

        <div className="stack">
          <Card title="Icon">
            <div className="row" style={{ gap: 14 }}>
              {icon ? (
                <img src={icon.url} alt="" width={56} height={56} style={{ borderRadius: 12, objectFit: 'cover' }} />
              ) : (
                <Avatar name={name || 'C'} size={56} square />
              )}
              <div className="stack-8">
                <FilePicker
                  label={icon ? 'Replace icon' : 'Upload icon'}
                  accept="image/png,image/svg+xml"
                  maxMB={1}
                  onPick={(f) => {
                    setIcon(f);
                    toast.success(`${f.name} ready. It is saved with the category.`);
                  }}
                  onError={toast.error}
                />
                <span className="t-small-muted">PNG or SVG, 256 × 256</span>
              </div>
            </div>
          </Card>

          <Card title="Visibility">
            <SettingRow title="Show in app" hint="Home and Categories" checked={visible} onChange={setVisible} />
            <DetailList variant="plain" items={[{ label: <TwoLineLabel main="Order on Home" sub="Drag on the list to change" />, value: `${order} of ${total}` }]} />
          </Card>

          <Card title="Preview in user app">
            <div className="row" style={{ gap: 12, padding: 12, border: '1px solid var(--color-border)', borderRadius: 12 }}>
              {icon ? <img src={icon.url} alt="" width={44} height={44} style={{ borderRadius: 10 }} /> : <Avatar name={name || 'C'} size={44} square />}
              <div className="stack-8" style={{ gap: 2 }}>
                <span className="t-strong">{name || 'Category name'}</span>
                <span className="t-muted">{shortLine || 'Short line'}</span>
                <span className="t-small-muted">
                  ₹{priceNum || 0} · {duration || 0} min · {modes.length === 2 ? 'Chat or Call' : modes[0] ?? '—'}
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}

function TwoLineLabel({ main, sub }: { main: string; sub: string }) {
  return (
    <span className="stack-8" style={{ gap: 2 }}>
      <span>{main}</span>
      <span className="t-small-muted">{sub}</span>
    </span>
  );
}
