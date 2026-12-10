import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Chip, ChipGroup, DetailList, Note, Tabs } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/PageHeader';
import { FieldGroup, SelectField, TextAreaField, TextField } from '../../components/forms/Field';
import { CATEGORY_NAMES, SKILLS } from '../../constants/catalogue';
import { useToast } from '../../hooks/useToast';
import { navigate, useParams } from '../../routes/router';
import { astrologersApi } from '../../services/api';
import { db } from '../../services/db';
import type { Astrologer } from '../../types';
import { formatPartnerId } from '../../utils/format';
import { formatMobile, isEmail, isIFSC, isIndianMobile, isPAN, lookupIFSC, type Errors } from '../../utils/validation';
import { useStore } from '../../utils/store';
import NotFoundPage from '../NotFoundPage';
import styles from './Astrologers.module.css';

interface FormState {
  name: string;
  displayName: string;
  mobile: string;
  email: string;
  experience: string;
  gender: Astrologer['gender'];
  city: string;
  skills: string[];
  categories: string[];
  about: string;
  rate: string;
  remedyCommission: string;
  referralId: string;
  pan: string;
  aadhaar: string;
  holder: string;
  account: string;
  ifsc: string;
  accountType: 'Savings' | 'Current';
}

type Field = keyof FormState;

const EMPTY: FormState = {
  name: '',
  displayName: '',
  mobile: '',
  email: '',
  experience: '',
  gender: 'Female',
  city: '',
  skills: [],
  categories: [],
  about: '',
  rate: '',
  remedyCommission: '',
  referralId: '',
  pan: '',
  aadhaar: '',
  holder: '',
  account: '',
  ifsc: '',
  accountType: 'Savings',
};

function toLocalTenDigits(mobile: string): string {
  const digits = mobile.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(-10);
}

function fromAstrologer(a: Astrologer): FormState {
  return {
    name: a.name,
    displayName: a.displayName,
    mobile: toLocalTenDigits(a.mobile),
    email: a.email && a.email !== '—' ? a.email : '',
    experience: String(a.experience),
    gender: a.gender,
    city: a.city && a.city !== '—' ? a.city : '',
    skills: a.skills,
    categories: a.categories,
    about: a.about,
    rate: String(a.rate),
    remedyCommission: a.remedyCommission !== undefined ? String(a.remedyCommission) : '',
    referralId: a.referralId && a.referralId !== '—' ? a.referralId : '',
    pan: a.pan ?? '',
    aadhaar: a.aadhaarLast4 ?? '',
    holder: a.accountHolder ?? '',
    account: a.accountNumber ?? '',
    ifsc: a.ifsc ?? '',
    accountType: a.accountType ?? 'Savings',
  };
}

/**
 * Figma: A06 Add astrologer + A06a Add custom skill popover.
 * Edit mode (/astrologers/:id/edit) is built in code from the same layout.
 */
export default function AstrologerFormPage() {
  const { id } = useParams<{ id?: string }>();
  const toast = useToast();
  const astrologers = useStore(db.astrologers);
  const existing = id ? astrologers.find((a) => a.id === id) : undefined;
  const isEdit = !!id;

  const [form, setForm] = useState<FormState>(() => (existing ? fromAstrologer(existing) : EMPTY));
  const [errors, setErrors] = useState<Errors<Field>>({});
  const [saving, setSaving] = useState(false);
  const [customSkills, setCustomSkills] = useState<string[]>(() =>
    existing ? existing.skills.filter((s) => !(SKILLS as readonly string[]).includes(s)) : [],
  );
  const [popover, setPopover] = useState(false);

  if (isEdit && !existing) return <NotFoundPage />;

  const set = <K extends Field>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validate = (): Errors<Field> => {
    const e: Errors<Field> = {};
    if (form.name.trim().length < 3) e.name = 'Enter the full name as on PAN.';
    if (!form.displayName.trim()) e.displayName = 'Enter the name shown in the apps.';
    const fullMobile = form.mobile ? `+91${form.mobile}` : '';
    if (!isIndianMobile(fullMobile)) e.mobile = 'Enter a valid 10-digit Indian mobile number.';
    else if (astrologers.some((a) => a.id !== existing?.id && toLocalTenDigits(a.mobile) === form.mobile))
      e.mobile = 'This number is already used by another astrologer.';
    if (form.email && !isEmail(form.email)) e.email = 'Enter a valid email address.';
    const exp = Number(form.experience);
    if (!form.experience || !Number.isInteger(exp) || exp < 0 || exp > 70) e.experience = 'Years, 0–70.';
    if (!form.city.trim()) e.city = 'Enter a city.';
    if (form.skills.length === 0) e.skills = 'Pick at least one skill.';
    if (form.categories.length === 0) e.categories = 'Pick at least one category.';
    if (form.about.trim().length < 20) e.about = 'Write at least 20 characters about the astrologer.';
    const rate = Number(form.rate);
    if (!form.rate || !(rate >= 1 && rate <= 500)) e.rate = 'Rate must be between ₹1 and ₹500 per minute.';
    if (!isPAN(form.pan)) e.pan = 'PAN format: ABCDE1234F.';
    if (!/^\d{4}$/.test(form.aadhaar)) e.aadhaar = 'Last 4 digits.';
    if (form.holder.trim().length < 3) e.holder = 'Enter the account holder name.';
    if (!/^\d{9,18}$/.test(form.account.replace(/\s/g, ''))) e.account = '9 to 18 digits.';
    if (!isIFSC(form.ifsc)) e.ifsc = 'IFSC format: HDFC0001234.';
    return e;
  };

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      toast.error('Please fix the highlighted fields.');
      document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    setSaving(true);
    const data = {
      name: form.name.trim(),
      displayName: form.displayName.trim(),
      mobile: formatMobile(`+91${form.mobile}`),
      email: form.email.trim(),
      experience: Number(form.experience),
      gender: form.gender,
      city: form.city.trim(),
      skills: form.skills,
      categories: form.categories,
      about: form.about.trim(),
      rate: Number(form.rate),
      remedyCommission: form.remedyCommission ? Number(form.remedyCommission) : undefined,
      referralId: form.referralId.trim(),
      pan: form.pan.toUpperCase(),
      aadhaarLast4: form.aadhaar,
      accountHolder: form.holder.trim(),
      accountNumber: form.account.trim(),
      ifsc: form.ifsc.toUpperCase(),
      accountType: form.accountType,
      bank: `${(lookupIFSC(form.ifsc) ?? 'Bank').split(' ')[0]} ••••${form.account.replace(/\s/g, '').slice(-4)}`,
    };
    try {
      if (existing) {
        await astrologersApi.update(existing.id, data);
        toast.success(`${data.displayName}'s profile was updated.`);
        navigate(`/astrologers/${existing.id}`);
      } else {
        const created = await astrologersApi.create({
          ...data,
          status: 'Offline',
          hoursToday: 0,
          avg7: 0,
          lastActive: 'Never',
          decEarnings: 0,
          alert: null,
          joined: '2026-12-07',
          rating: 0,
          reviews: 0,
        });
        toast.success(`Account created. ${created.displayName} can now log in with an OTP to ${created.mobile}.`);
        navigate(`/astrologers/${created.id}`);
      }
    } finally {
      setSaving(false);
    }
  };

  const skillOptions = [...SKILLS, ...customSkills].map((s) => ({ key: s, label: s }));
  const ifscBank = lookupIFSC(form.ifsc);
  const previewName = form.displayName || 'New astrologer';
  const previewSub = [form.skills[0], form.categories[0]].filter(Boolean).join(' · ') || '—';

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <PageHeader
        back={isEdit ? { label: existing?.name ?? 'Astrologer', to: `/astrologers/${id}` } : { label: 'Astrologers', to: '/astrologers' }}
        title={isEdit ? 'Edit astrologer' : 'Add astrologer'}
        actions={
          <>
            <Button onClick={() => navigate(isEdit ? `/astrologers/${id}` : '/astrologers')}>Cancel</Button>
            <Button variant="primary" type="submit" loading={saving}>
              {isEdit ? 'Save changes' : 'Create account'}
            </Button>
          </>
        }
      />

      <div className="split" style={{ ['--aside' as string]: '360px' }}>
        <div className="stack">
          <Card title="Profile">
            <div className="form-grid">
              <TextField label="Full name (as on PAN)" value={form.name} onChange={(v) => set('name', v)} placeholder="Sri Lakshmi Devi" error={errors.name} />
              <TextField label="Display name in apps" value={form.displayName} onChange={(v) => set('displayName', v)} placeholder="Sri Lakshmi" error={errors.displayName} />
              <TextField
                label="Mobile number (login)"
                prefix="+91"
                value={form.mobile}
                onChange={(v) => set('mobile', v.replace(/\D/g, '').slice(0, 10))}
                placeholder="9849022715"
                inputMode="tel"
                maxLength={10}
                hint="Must be unique. OTP login uses this number."
                error={errors.mobile}
              />
              <TextField label="Email" type="email" value={form.email} onChange={(v) => set('email', v)} placeholder="lakshmi@example.com" error={errors.email} />
            </div>
            <div className="form-grid" style={{ ['--cols' as string]: 3 }}>
              <TextField label="Experience" value={form.experience} onChange={(v) => set('experience', v.replace(/\D/g, ''))} placeholder="8" inputMode="numeric" suffix="years" error={errors.experience} />
              <SelectField label="Gender" value={form.gender} onChange={(v) => set('gender', v as FormState['gender'])} options={['Female', 'Male', 'Other']} />
              <TextField label="City" value={form.city} onChange={(v) => set('city', v)} placeholder="Hyderabad" error={errors.city} />
            </div>
            <FieldGroup label="Skills" hint={errors.skills ? <span className="c-danger">{errors.skills}</span> : undefined}>
              <ChipGroup
                ariaLabel="Skills"
                multiple
                options={skillOptions}
                value={form.skills}
                onChange={(v) => set('skills', v)}
                removable={(k) => customSkills.includes(k)}
                onRemove={(k) => {
                  setCustomSkills((list) => list.filter((s) => s !== k));
                  set('skills', form.skills.filter((s) => s !== k));
                }}
                trailing={
                  <span className={styles.popoverAnchor}>
                    <Chip dashed onClick={() => setPopover((o) => !o)}>
                      + Add skill
                    </Chip>
                    {popover && (
                      <CustomSkillPopover
                        existing={skillOptions.map((s) => s.key)}
                        onClose={() => setPopover(false)}
                        onAdd={(skill) => {
                          setCustomSkills((list) => [...list, skill]);
                          set('skills', [...form.skills, skill]);
                          setPopover(false);
                          toast.success(`"${skill}" added to this astrologer.`);
                        }}
                      />
                    )}
                  </span>
                }
              />
            </FieldGroup>
            <FieldGroup label="Categories served" hint={errors.categories ? <span className="c-danger">{errors.categories}</span> : undefined}>
              <ChipGroup
                ariaLabel="Categories served"
                multiple
                options={CATEGORY_NAMES.map((c) => ({ key: c, label: c }))}
                value={form.categories}
                onChange={(v) => set('categories', v)}
              />
            </FieldGroup>
            <TextAreaField
              label="About (shown to users)"
              value={form.about}
              onChange={(v) => set('about', v)}
              placeholder="Vedic astrologer with 8 years of practice in marriage and family guidance."
              rows={3}
              error={errors.about}
            />
          </Card>

          <Card title="Pricing & commission" subtitle="Admin-only. The astrologer sees these values but cannot change them." stackedTitle>
            <div className="form-grid" style={{ ['--cols' as string]: 3 }}>
              <TextField
                label="Per-minute rate (chat and call)"
                value={form.rate}
                onChange={(v) => set('rate', v.replace(/\D/g, ''))}
                placeholder="14"
                inputMode="numeric"
                suffix="₹ / min"
                error={errors.rate}
              />
              <TextField
                label="Remedy commission"
                value={form.remedyCommission}
                onChange={(v) => set('remedyCommission', v.replace(/\D/g, '').slice(0, 3))}
                placeholder="25"
                inputMode="numeric"
                suffix="%"
                hint="Optional. Defaults to per-remedy rate if blank."
              />
              <TextField
                label="Referral ID"
                value={form.referralId}
                onChange={(v) => set('referralId', v.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24))}
                placeholder="AV10001"
                hint="Optional. Leave blank to auto-generate."
              />
            </div>
            <Note>Bank changes made later by the astrologer need your approval in Approvals → Bank change.</Note>
          </Card>
        </div>

        <div className="stack">
          <Card title="Account preview">
            <div className={styles.previewHead}>
              <Avatar name={previewName} size={44} />
              <div className="stack-8" style={{ gap: 2 }}>
                <span className="t-strong">{previewName}</span>
                <span className="t-muted">{previewSub}</span>
              </div>
            </div>
            <DetailList
              variant="plain"
              items={[
                { label: 'Partner ID', value: existing ? formatPartnerId(existing.id) : 'Assigned on create' },
                { label: 'Login', value: form.mobile ? `OTP to ${formatMobile(`+91${form.mobile}`)}` : '—' },
                { label: 'Rate', value: form.rate ? `₹${form.rate}/min` : '—' },
                { label: 'Remedy commission', value: form.remedyCommission ? `${form.remedyCommission}%` : '—' },
                { label: 'Referral ID', value: form.referralId || 'Auto-generated' },
                { label: isEdit ? 'Status' : 'Status after create', value: existing?.status ?? 'Offline' },
              ]}
            />
          </Card>

          <Card title="Bank & KYC">
            <div className="form-grid">
              <TextField label="PAN" value={form.pan} onChange={(v) => set('pan', v.toUpperCase().slice(0, 10))} placeholder="ABCPL1234K" error={errors.pan} />
              <TextField label="Aadhaar (last 4)" value={form.aadhaar} onChange={(v) => set('aadhaar', v.replace(/\D/g, '').slice(0, 4))} placeholder="5521" inputMode="numeric" error={errors.aadhaar} />
            </div>
            <TextField label="Account holder name" value={form.holder} onChange={(v) => set('holder', v)} placeholder="Ravi Joshi" hint="Must match the name on PAN" error={errors.holder} />
            <div className="form-grid">
              <TextField
                label="Account number"
                value={form.account}
                onChange={(v) => {
                  const cleaned = v.replace(/[^\d ]/g, '');
                  let digits = 0;
                  let capped = '';
                  for (const ch of cleaned) {
                    if (ch >= '0' && ch <= '9') {
                      if (digits >= 18) break;
                      digits += 1;
                    }
                    capped += ch;
                  }
                  set('account', capped);
                }}
                placeholder="5010 0234 4821"
                inputMode="numeric"
                maxLength={22}
                error={errors.account}
              />
              <TextField
                label="IFSC code"
                value={form.ifsc}
                onChange={(v) => set('ifsc', v.toUpperCase().slice(0, 11))}
                placeholder="HDFC0001234"
                error={errors.ifsc}
                success={ifscBank ?? undefined}
              />
            </div>
            <FieldGroup label="Account type">
              <Tabs<'Savings' | 'Current'>
                ariaLabel="Account type"
                value={form.accountType}
                onChange={(v) => set('accountType', v)}
                items={[
                  { key: 'Savings', label: 'Savings' },
                  { key: 'Current', label: 'Current' },
                ]}
              />
            </FieldGroup>
            <p className="t-small-muted">
              Settlements go to this account. The astrologer can request a bank change later in the app; it takes effect only after you approve it
              in Approvals → Bank change.
            </p>
          </Card>
        </div>
      </div>
    </form>
  );
}

function CustomSkillPopover({ existing, onAdd, onClose }: { existing: string[]; onAdd: (skill: string) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.parentElement?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const add = () => {
    const skill = name.trim().replace(/\s+/g, ' ');
    if (skill.length < 2) return setError('Enter a skill name.');
    if (existing.some((s) => s.toLowerCase() === skill.toLowerCase())) return setError('This skill is already in the list.');
    onAdd(skill);
  };

  return (
    <div className={styles.popover} ref={ref} role="dialog" aria-label="Add a custom skill">
      <div className={styles.popoverHeader}>
        <span>Add a custom skill</span>
        <button type="button" className={styles.popoverClose} aria-label="Close" onClick={onClose}>
          ✕
        </button>
      </div>
      <TextField
        label="Skill name"
        value={name}
        autoFocus
        maxLength={30}
        placeholder="Nadi astrology"
        suffix={`${name.length}/30`}
        error={error}
        onChange={(v) => {
          setName(v);
          setError(undefined);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add();
          }
        }}
      />
      <p className="t-small-muted">Added to this astrologer only and shown on their profile. Use Categories &amp; pricing to add a skill for everyone.</p>
      <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
        <Button size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" variant="primary" onClick={add}>
          Add skill
        </Button>
      </div>
    </div>
  );
}
