import { useState, type FormEvent } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { SettingRow } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/PageHeader';
import { SelectField, TextAreaField, TextField } from '../../components/forms/Field';
import { FilePicker, type PickedFile } from '../../components/forms/FilePicker';
import { useToast } from '../../hooks/useToast';
import { navigate, useParams } from '../../routes/router';
import { remediesApi } from '../../services/api';
import { db } from '../../services/db';
import type { Remedy } from '../../types';
import { formatINR } from '../../utils/format';
import { useStore } from '../../utils/store';
import type { Errors } from '../../utils/validation';
import NotFoundPage from '../NotFoundPage';

const PLANETS = ['Sun (Surya)', 'Moon (Chandra)', 'Mars (Mangal)', 'Mercury (Budh)', 'Jupiter (Guru)', 'Venus (Shukra)', 'Saturn (Shani)', 'Rahu and Ketu', 'All nine planets'];

type Field = 'name' | 'description' | 'howToUse' | 'price' | 'premiumPrice' | 'commission';

/** Figma: A41 Add / edit remedy (drawn in edit mode). Remedies are poojas only; add mode reuses the layout. */
export default function RemedyFormPage() {
  const { id } = useParams<{ id?: string }>();
  const toast = useToast();
  const remedies = useStore(db.remedies);
  const existing = id ? remedies.find((r) => r.id === id) : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [planet, setPlanet] = useState(existing?.planet ?? 'Jupiter (Guru)');
  const [helpsWith, setHelpsWith] = useState(existing?.helpsWith ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [howToUse, setHowToUse] = useState(
    existing?.howToUse ?? 'Our team calls you within 24 hours to fix the date, time and mode. The pandit takes your name and gotra for the sankalp.',
  );
  const [price, setPrice] = useState(existing ? String(existing.price) : '');
  const [premiumPrice, setPremiumPrice] = useState(existing?.premiumPrice != null ? String(existing.premiumPrice) : '');
  const [commission, setCommission] = useState(existing ? String(existing.commission) : '');
  const [visible, setVisible] = useState(existing?.visible ?? true);
  const [images, setImages] = useState<Array<PickedFile | null>>([null, null, null, null]);
  const [errors, setErrors] = useState<Errors<Field>>({});
  const [saving, setSaving] = useState(false);

  if (id && !existing) return <NotFoundPage />;

  const priceNum = Number(price.replace(/,/g, '')) || 0;
  const premiumPriceNum = premiumPrice.trim() ? Number(premiumPrice) : null;
  const discountPct =
    priceNum > 0 && premiumPriceNum !== null && premiumPriceNum <= priceNum
      ? Math.round(((priceNum - premiumPriceNum) / priceNum) * 100)
      : null;
  const commissionNum = Number(commission) || 0;
  const clear = (f: Field) => errors[f] && setErrors((e) => ({ ...e, [f]: undefined }));

  const save = async (nextVisible = visible) => {
    const e: Errors<Field> = {};
    if (name.trim().length < 3) e.name = 'Enter the pooja name.';
    else if (remedies.some((r) => r.id !== existing?.id && r.name.toLowerCase() === name.trim().toLowerCase())) e.name = 'A pooja with this name already exists.';
    if (description.trim().length < 10) e.description = 'Write a short description (10+ characters).';
    if (howToUse.trim().length < 10) e.howToUse = 'Tell the user what happens after booking (10+ characters).';
    if (!(priceNum >= 101)) e.price = 'Enter the pooja price (₹101 or more).';
    if (premiumPriceNum !== null && !(premiumPriceNum >= 1 && premiumPriceNum <= priceNum)) {
      e.premiumPrice = '₹1 to pooja price.';
    }
    if (!(commissionNum >= 0 && commissionNum <= priceNum * 0.5)) e.commission = 'Commission must be at most half the price.';
    setErrors(e);
    if (Object.keys(e).length) {
      toast.error('Please fix the highlighted fields.');
      return;
    }
    setSaving(true);
    const remedy: Remedy = {
      id: existing?.id ?? `R-${100 + remedies.length + 1}`,
      name: name.trim(),
      sub: existing?.sub ?? planet.split(' (')[0],
      mode: existing?.mode ?? 'Both',
      duration: existing?.duration ?? '1.5 hours',
      price: priceNum,
      premiumPrice: premiumPriceNum,
      commission: commissionNum,
      ordered: existing?.ordered ?? 0,
      visible: nextVisible,
      planet,
      helpsWith: helpsWith.trim(),
      description: description.trim(),
      howToUse: howToUse.trim(),
    };
    await remediesApi.save(remedy);
    setSaving(false);
    toast.success(existing ? `${remedy.name} saved.` : `${remedy.name} added. Astrologers can now suggest it.`);
    navigate('/remedies');
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save();
  };

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <PageHeader
        back={{ label: 'Remedies', to: '/remedies' }}
        title={existing ? 'Edit pooja' : 'Add pooja'}
        subtitle={existing ? `${existing.name} · remedy pooja` : 'Remedies are poojas only. Astrologers can suggest it to clients once it is visible.'}
        actions={
          <>
            {existing && (
              <Button variant={visible ? 'dangerSoft' : 'successSoft'} onClick={() => { setVisible(!visible); void save(!visible); }}>
                {visible ? 'Hide pooja' : 'Show pooja'}
              </Button>
            )}
            <Button onClick={() => navigate('/remedies')}>Cancel</Button>
            <Button variant="primary" type="submit" loading={saving}>
              Save pooja
            </Button>
          </>
        }
      />

      <div className="split" style={{ ['--aside' as string]: '396px' }}>
        <div className="stack">
          <Card title="Pooja details">
            <TextField label="Pooja name" value={name} onChange={(v) => { setName(v); clear('name'); }} placeholder="Guru Graha Shanti Pooja" error={errors.name} />
            <div className="form-grid">
              <SelectField label="For planet" value={planet} onChange={setPlanet} options={PLANETS} />
              <TextField label="Helps with" value={helpsWith} onChange={setHelpsWith} placeholder="Career, marriage delays" />
            </div>
            <TextAreaField label="Short description" value={description} onChange={(v) => { setDescription(v); clear('description'); }} rows={2} counter={200} error={errors.description} placeholder="Pooja to strengthen Jupiter, performed on a Thursday by our pandits." />
            <TextAreaField label="What happens after booking (shown to the user)" value={howToUse} onChange={(v) => { setHowToUse(v); clear('howToUse'); }} rows={2} counter={240} error={errors.howToUse} />
          </Card>

          <Card title="Price and commission">
            <div className="form-grid" style={{ ['--cols' as string]: 3 }}>
              <TextField label="Price to user" value={price} onChange={(v) => { setPrice(v.replace(/[^\d]/g, '')); clear('price'); }} inputMode="numeric" suffix="₹" placeholder="2100" error={errors.price} />
              <TextField
                label="Astrologer earns"
                value={commission}
                onChange={(v) => { setCommission(v.replace(/\D/g, '')); clear('commission'); }}
                inputMode="numeric"
                suffix="₹"
                placeholder="100"
                error={errors.commission}
                hint="Credited after the pooja is completed."
              />
              <TextField
                label="Premium price"
                value={premiumPrice}
                onChange={(v) => { setPremiumPrice(v.replace(/\D/g, '')); clear('premiumPrice'); }}
                inputMode="numeric"
                suffix="₹"
                placeholder="Optional"
                error={errors.premiumPrice}
                hint={discountPct !== null ? `${discountPct}% off original price.` : 'Leave blank for no Premium discount.'}
              />
            </div>
          </Card>
        </div>

        <div className="stack">
          <Card title="Images" actions={<span className="t-small-muted">Up to 4</span>}>
            <div className="grid-kpi" style={{ ['--kpi-cols' as string]: 2 }}>
              {images.map((img, i) => (
                <div
                  key={i}
                  className="stack-8"
                  style={{ alignItems: 'center', justifyContent: 'center', minHeight: 96, border: '1px dashed var(--color-border)', borderRadius: 12, padding: 8, background: 'var(--color-bg)' }}
                >
                  {img ? (
                    <>
                      <img src={img.url} alt="" style={{ maxWidth: '100%', maxHeight: 60, borderRadius: 8 }} />
                      <button type="button" className="t-link" onClick={() => setImages((list) => list.map((x, j) => (j === i ? null : x)))}>
                        Remove
                      </button>
                    </>
                  ) : (
                    <>
                      {i === 0 && <span className="t-small-muted">Cover</span>}
                      <FilePicker
                        label="+ Add"
                        size="sm"
                        accept="image/png,image/jpeg,image/webp"
                        maxMB={5}
                        onError={toast.error}
                        onPick={(f) => setImages((list) => list.map((x, j) => (j === i ? f : x)))}
                      />
                    </>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <Card title="Visibility">
            <SettingRow title="Astrologers can suggest it" hint="Shows in “Suggest a remedy”" checked={visible} onChange={setVisible} />
          </Card>

          <Card title="Astrologer sees">
            <div className="row" style={{ gap: 12, padding: 12, border: '1px solid var(--color-border)', borderRadius: 12 }}>
              <Avatar name="Pooja" size={40} square />
              <div className="stack-8" style={{ gap: 2 }}>
                <span className="t-strong">{name || 'Pooja name'}</span>
                <span className="t-muted">
                  {priceNum ? formatINR(priceNum) : '₹—'}
                </span>
                <span className="c-success t-small-muted">{commissionNum ? `You earn ${formatINR(commissionNum)}` : 'No commission'}</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}
