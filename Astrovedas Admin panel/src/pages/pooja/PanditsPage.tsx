import { useState, type FormEvent } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ChipGroup, Toggle } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { FieldGroup, SelectField, TextField } from '../../components/forms/Field';
import { FilePicker, useRevokeOnChange, type PickedFile } from '../../components/forms/FilePicker';
import { DataTable, RowActions, Who } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { poojaApi } from '../../services/api';
import { db } from '../../services/db';
import type { Pandit } from '../../types';
import { useStore } from '../../utils/store';
import { formatMobile, isIndianMobile } from '../../utils/validation';

type ModeKey = 'Online' | 'Offline';
const CITIES = ['Hyderabad', 'Vijayawada', 'Warangal', 'Visakhapatnam', 'Bengaluru', 'Chennai'];

const maskMobile = (m: string) => {
  const d = m.replace(/\D/g, '').slice(-10);
  return `+91 ${d.slice(0, 2)}•••• ${d.slice(-4)}`;
};

/** Figma: A27 Pandits (back link "← Poojas") */
export default function PanditsPage() {
  const toast = useToast();
  const pandits = useStore(db.pandits);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('+91 ');
  const [modes, setModes] = useState<ModeKey[]>(['Online', 'Offline']);
  const [city, setCity] = useState('Hyderabad');
  const [photo, setPhoto] = useState<PickedFile | null>(null);
  const [errors, setErrors] = useState<{ name?: string; mobile?: string; modes?: string }>({});
  const [busy, setBusy] = useState(false);
  useRevokeOnChange(photo?.url);

  const active = pandits.filter((p) => p.active);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const e: typeof errors = {};
    if (name.trim().length < 3) e.name = 'Enter the pandit’s full name.';
    if (!isIndianMobile(mobile)) e.mobile = 'Enter a valid 10-digit mobile number.';
    if (!modes.length) e.modes = 'Pick at least one mode.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const fullName = /^pt\.?\s/i.test(name.trim()) ? name.trim() : `Pt. ${name.trim()}`;
    await poojaApi.addPandit({
      name: fullName,
      mobile: maskMobile(formatMobile(mobile)),
      modes: modes.length === 2 ? 'Both' : modes[0],
      city,
      active: true,
    });
    setBusy(false);
    setName('');
    setMobile('+91 ');
    setModes(['Online', 'Offline']);
    setPhoto(null);
    toast.success(`${fullName} added. They will get bookings by SMS and call.`);
  };

  const toggleActive = async (p: Pandit, on: boolean) => {
    await poojaApi.setPanditActive(p.id, on);
    toast.success(on ? `${p.name} is active again.` : `${p.name} is off and won’t get new bookings.`);
  };

  return (
    <div className="stack">
      <PageHeader
        back={{ label: 'Poojas', to: '/pooja-orders' }}
        title="Pandits"
        subtitle="Pandits who perform poojas. They do not log in; they get bookings by SMS and call."
        actions={
          <Button variant="primary" onClick={() => document.getElementById('pandit-name')?.focus()}>
            + Add pandit
          </Button>
        }
      />

      <KpiRow cols={4}>
        <KpiCard label="Pandits" value={20 + pandits.length} hint={`${17 + active.length} active`} />
        <KpiCard label="Hyderabad" value={12 + pandits.filter((p) => p.city === 'Hyderabad').length} hint="Offline poojas" />
        <KpiCard label="Online only" value={5 + pandits.filter((p) => p.modes === 'Online').length} hint="Live video" />
        <KpiCard label="Poojas done (Nov)" value="184" valueTone="success" hint="All rated 4.5 ★ or more" />
      </KpiRow>

      <div className="split" style={{ ['--aside' as string]: '356px' }}>
        <Card>
          <DataTable
            rows={pandits}
            rowKey={(p) => p.id}
            minWidth={620}
            columns={[
              {
                key: 'p',
                header: 'Pandit',
                width: 220,
                render: (p) => <Who name={p.name} sub={`${p.poojas} poojas${p.poojas && p === pandits[0] ? ' this month' : ''}`} />,
              },
              { key: 'm', header: 'Mobile', width: 140, render: (p) => p.mobile },
              { key: 'mo', header: 'Modes', width: 90, render: (p) => <Pill tone={p.modes === 'Both' ? 'brand' : p.modes === 'Online' ? 'info' : 'neutral'}>{p.modes}</Pill> },
              { key: 'c', header: 'City', width: 110, render: (p) => p.city },
              {
                key: 's',
                header: 'Status',
                render: (p) => (
                  <RowActions>
                    <Toggle checked={p.active} label={`${p.name} active`} onChange={(on) => toggleActive(p, on)} />
                    <span className={p.active ? 'c-success t-strong' : 't-muted'}>{p.active ? 'Active' : 'Off'}</span>
                  </RowActions>
                ),
              },
            ]}
          />
        </Card>

        <Card title="Add pandit">
          <form className="stack-16" onSubmit={submit} noValidate>
            <div className="row" style={{ gap: 12 }}>
              {photo ? (
                <img src={photo.url} alt="" width={56} height={56} style={{ borderRadius: '50%', objectFit: 'cover' }} />
              ) : (
                <span
                  aria-hidden
                  style={{ width: 56, height: 56, borderRadius: '50%', border: '1px dashed var(--color-primary)', display: 'grid', placeItems: 'center', color: 'var(--color-primary)', fontSize: 22, fontWeight: 700 }}
                >
                  +
                </span>
              )}
              <FilePicker label={photo ? 'Change photo' : 'Upload photo'} size="sm" accept="image/png,image/jpeg,image/webp" maxMB={2} onPick={setPhoto} onError={toast.error} />
            </div>
            <TextField
              id="pandit-name"
              label="Full name"
              value={name}
              onChange={(v) => {
                setName(v);
                setErrors((x) => ({ ...x, name: undefined }));
              }}
              placeholder="Pt. Subrahmanyam"
              error={errors.name}
            />
            <TextField
              label="Mobile"
              value={mobile}
              onChange={(v) => {
                setMobile(v);
                setErrors((x) => ({ ...x, mobile: undefined }));
              }}
              inputMode="tel"
              error={errors.mobile}
            />
            <FieldGroup label="Modes" hint={errors.modes ? <span className="c-danger">{errors.modes}</span> : undefined}>
              <ChipGroup<ModeKey>
                ariaLabel="Modes"
                multiple
                options={[
                  { key: 'Online', label: 'Online' },
                  { key: 'Offline', label: 'Offline' },
                ]}
                value={modes}
                onChange={(v) => {
                  setModes(v);
                  setErrors((x) => ({ ...x, modes: undefined }));
                }}
              />
            </FieldGroup>
            <SelectField label="City" value={city} onChange={setCity} options={CITIES} />
            <Button variant="primary" type="submit" block loading={busy}>
              Save pandit
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
