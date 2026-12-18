import { useState, type FormEvent } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { DetailList, SettingRow } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/PageHeader';
import { SelectField, TextAreaField, TextField } from '../../components/forms/Field';
import { FilePicker, type PickedFile } from '../../components/forms/FilePicker';
import { DataTable, RowActions } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { navigate, useParams } from '../../routes/router';
import { storeApi } from '../../services/api';
import { db } from '../../services/db';
import type { Product } from '../../types';
import { formatINR } from '../../utils/format';
import { defaultVariant, discountPct } from '../../utils/products';
import { useStore } from '../../utils/store';
import type { Errors } from '../../utils/validation';
import NotFoundPage from '../NotFoundPage';

interface VariantRow {
  key: number;
  size: string;
  mrp: string;
  price: string;
  stock: string;
}

const DELIVERY = ['Courier · 5–7 days', 'Courier · 2–3 days', 'Digital · instant'];
type Field = 'name' | 'benefits' | 'description' | 'variants';

let rowKey = 0;

/** Figma: A23 Add / edit product (back link "← Store products"). */
export default function ProductFormPage() {
  const { id } = useParams<{ id?: string }>();
  const toast = useToast();
  const products = useStore(db.products);
  const existing = id ? products.find((p) => p.id === id) : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [benefits, setBenefits] = useState(existing?.benefits ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [delivery, setDelivery] = useState(existing?.delivery ?? DELIVERY[0]);
  const [sankalp, setSankalp] = useState(existing?.sankalp ?? false);
  const [visible, setVisible] = useState(existing?.visible ?? true);
  const [bestseller, setBestseller] = useState(existing?.bestseller ?? false);
  const [variants, setVariants] = useState<VariantRow[]>(() =>
    (existing?.variants ?? [{ size: '', mrp: 0, price: 0, stock: 0 }]).map((v) => ({
      key: rowKey++,
      size: v.size,
      mrp: v.mrp ? String(v.mrp) : '',
      price: v.price ? String(v.price) : '',
      stock: String(v.stock),
    })),
  );
  const [variantErrors, setVariantErrors] = useState<Record<number, string>>({});
  const [images, setImages] = useState<Array<PickedFile | null>>(() => {
    const slots: Array<PickedFile | null> = Array(6).fill(null);
    (existing?.images ?? []).slice(0, 6).forEach((url, i) => {
      slots[i] = { name: `image-${i + 1}`, size: 0, type: 'image/*', url };
    });
    return slots;
  });
  const [errors, setErrors] = useState<Errors<Field>>({});
  const [saving, setSaving] = useState(false);

  if (id && !existing) return <NotFoundPage />;

  const parsed = variants.map((v) => ({ size: v.size.trim(), mrp: Number(v.mrp) || 0, price: Number(v.price) || 0, stock: Number(v.stock) || 0 }));
  const def = defaultVariant({ variants: parsed });

  const update = (key: number, patch: Partial<VariantRow>) => {
    setVariants((list) => list.map((v) => (v.key === key ? { ...v, ...patch } : v)));
    setVariantErrors((e) => ({ ...e, [key]: '' }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const e: Errors<Field> = {};
    if (name.trim().length < 3) e.name = 'Enter the product name.';
    if (!benefits.trim()) e.benefits = 'Write one line on the benefits.';
    if (description.trim().length < 20) e.description = 'Write at least 20 characters.';
    const ve: Record<number, string> = {};
    variants.forEach((v, i) => {
      const p = parsed[i];
      if (!p.size) ve[v.key] = 'Name the variant.';
      else if (!(p.mrp > 0 && p.price > 0)) ve[v.key] = 'Enter MRP and price.';
      else if (p.price > p.mrp) ve[v.key] = 'Price cannot be above MRP.';
      else if (!/^\d+$/.test(v.stock)) ve[v.key] = 'Stock must be a whole number.';
    });
    const sizes = parsed.map((p) => p.size.toLowerCase());
    if (new Set(sizes).size !== sizes.length) e.variants = 'Two variants have the same name.';
    if (!variants.length) e.variants = 'Add at least one variant.';
    setErrors(e);
    setVariantErrors(ve);
    if (Object.keys(e).length || Object.keys(ve).length) {
      toast.error('Please fix the highlighted fields.');
      return;
    }
    setSaving(true);
    try {
      const uploadedUrls = await Promise.all(
        images
          .filter((img): img is PickedFile => Boolean(img))
          .map((img) => (img.file ? storeApi.uploadImage(img.file, 'products') : Promise.resolve(img.url))),
      );
      const product: Product = {
        id: existing?.id ?? `PR-${String(products.length + 1).padStart(2, '0')}`,
        name: name.trim(),
        sub: existing?.sub ?? (parsed.length > 1 ? `${parsed.length} variants` : parsed[0].size),
        category: existing?.category ?? 'General',
        variants: parsed,
        bestseller,
        visible,
        benefits: benefits.trim(),
        description: description.trim(),
        delivery,
        sankalp,
        images: uploadedUrls,
      };
      await storeApi.saveProduct(product);
      toast.success(existing ? `${product.name} saved.` : `${product.name} added to the Store.`);
      navigate('/store/products');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <PageHeader
        back={{ label: 'Store products', to: '/store/products' }}
        title={existing ? 'Edit product' : 'Add product'}
        subtitle={existing ? `${existing.name} · shown in Store.` : 'New products appear in the Store once saved and shown.'}
        actions={
          <>
            <Button onClick={() => navigate('/store/products')}>Cancel</Button>
            <Button variant="primary" type="submit" loading={saving}>
              Save product
            </Button>
          </>
        }
      />

      <div className="split" style={{ ['--aside' as string]: '396px' }}>
        <div className="stack">
          <Card title="Product details">
            <TextField label="Name" value={name} onChange={(v) => { setName(v); setErrors((x) => ({ ...x, name: undefined })); }} placeholder="5 Mukhi Rudraksha mala" error={errors.name} />
            <TextField label="Benefits line" value={benefits} onChange={(v) => { setBenefits(v); setErrors((x) => ({ ...x, benefits: undefined })); }} placeholder="Calms the mind, supports focus and health" maxLength={70} error={errors.benefits} />
            <TextAreaField label="Description" value={description} onChange={(v) => { setDescription(v); setErrors((x) => ({ ...x, description: undefined })); }} rows={3} counter={400} error={errors.description} />
            <SelectField label="Delivery" value={delivery} onChange={setDelivery} options={DELIVERY} />
            <SettingRow title="Personalised sankalp" hint="Pandit says the buyer’s name and gotra while energising" checked={sankalp} onChange={setSankalp} />
          </Card>

          <Card
            title="Variants"
            subtitle="Each variant has its own price and stock"
            stackedTitle
            actions={
              <Button size="sm" onClick={() => setVariants((list) => [...list, { key: rowKey++, size: '', mrp: '', price: '', stock: '0' }])}>
                + Add variant
              </Button>
            }
          >
            <DataTable
              rows={variants}
              rowKey={(v) => String(v.key)}
              minWidth={560}
              empty={{ title: 'No variants', body: 'Add at least one variant.' }}
              columns={[
                {
                  key: 's',
                  header: 'Variant',
                  width: 170,
                  render: (v) => (
                    <TextField aria-label="Variant name" value={v.size} onChange={(x) => update(v.key, { size: x })} placeholder="8 mm (default)" error={variantErrors[v.key] || undefined} />
                  ),
                },
                { key: 'm', header: 'MRP', width: 110, render: (v) => <TextField aria-label="MRP" value={v.mrp} onChange={(x) => update(v.key, { mrp: x.replace(/\D/g, '') })} inputMode="numeric" suffix="₹" /> },
                { key: 'p', header: 'Price', width: 110, render: (v) => <TextField aria-label="Price" value={v.price} onChange={(x) => update(v.key, { price: x.replace(/\D/g, '') })} inputMode="numeric" suffix="₹" /> },
                { key: 'st', header: 'Stock', width: 90, render: (v) => <TextField aria-label="Stock" value={v.stock} onChange={(x) => update(v.key, { stock: x.replace(/\D/g, '') })} inputMode="numeric" /> },
                {
                  key: 'r',
                  header: 'Actions',
                  srHeader: true,
                  align: 'right',
                  render: (v) => (
                    <RowActions>
                      <Button size="sm" variant="dangerSoft" disabled={variants.length === 1} onClick={() => setVariants((list) => list.filter((x) => x.key !== v.key))}>
                        Remove
                      </Button>
                    </RowActions>
                  ),
                },
              ]}
            />
            {errors.variants && <span className="c-danger t-small-muted">{errors.variants}</span>}
          </Card>
        </div>

        <div className="stack">
          <Card title="Images" actions={<span className="t-small-muted">Up to 6</span>}>
            <div className="grid-kpi" style={{ ['--kpi-cols' as string]: 3 }}>
              {images.map((img, i) => (
                <div
                  key={i}
                  className="stack-8"
                  style={{ alignItems: 'center', justifyContent: 'center', minHeight: 92, border: '1px dashed var(--color-border)', borderRadius: 12, padding: 6, background: 'var(--color-bg)' }}
                >
                  {img ? (
                    <>
                      <img src={img.url} alt="" style={{ maxWidth: '100%', maxHeight: 54, borderRadius: 8 }} />
                      <button type="button" className="t-link" onClick={() => setImages((list) => list.map((x, j) => (j === i ? null : x)))}>
                        Remove
                      </button>
                    </>
                  ) : (
                    <>
                      {i < 3 && <span className="t-small-muted">{i === 0 ? 'Cover' : `Photo ${i + 1}`}</span>}
                      <FilePicker label="+ Add" size="sm" accept="image/png,image/jpeg,image/webp" maxMB={5} onError={toast.error} onPick={(f) => setImages((list) => list.map((x, j) => (j === i ? f : x)))} />
                    </>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <Card title="Visibility">
            <SettingRow title="Show in Store" checked={visible} onChange={setVisible} />
            <SettingRow title="Bestseller" hint="Shown first with a badge" checked={bestseller} onChange={setBestseller} />
          </Card>

          <Card title="Price preview">
            <DetailList
              variant="plain"
              items={[
                { label: 'Default variant', value: def?.size.replace(/\s*\(default\)/i, '') || '—' },
                { label: 'MRP', value: def?.mrp ? <s>{formatINR(def.mrp)}</s> : '—' },
                { label: 'User pays', value: def?.price ? <span className="t-extra">{formatINR(def.price)}</span> : '—' },
                { label: 'Discount shown', value: def && def.mrp ? <span className="c-success">{discountPct(def)}% off</span> : '—' },
              ]}
            />
          </Card>
        </div>
      </div>
    </form>
  );
}
