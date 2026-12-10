import { useState, type FormEvent } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { PageHeader } from '../../components/common/PageHeader';
import { TextField } from '../../components/forms/Field';
import { FilePicker, useRevokeOnChange, type PickedFile } from '../../components/forms/FilePicker';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { AuthError, changePassword } from '../../services/auth';
import { settingsApi } from '../../services/api';
import { db } from '../../services/db';
import { useStore } from '../../utils/store';
import { isEmail, passwordRules } from '../../utils/validation';

/** Figma: A21 Settings (sign-out card removed on request; sign out is in the sidebar). */
export default function SettingsPage() {
  return (
    <div className="stack">
      <PageHeader title="Settings" subtitle="Your admin account and password." />
      <div className="split-even">
        <ProfileCard />
        <PasswordCard />
      </div>
    </div>
  );
}

function ProfileCard() {
  const toast = useToast();
  const admin = useStore(db.admin);
  const [name, setName] = useState(admin.name);
  const [email, setEmail] = useState(admin.email);
  const [photo, setPhoto] = useState<PickedFile | null>(null);
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [busy, setBusy] = useState(false);
  useRevokeOnChange(photo?.url);
  const dirty = name !== admin.name || email !== admin.email || !!photo;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const e: typeof errors = {};
    if (name.trim().length < 2) e.name = 'Enter your name.';
    if (!isEmail(email)) e.email = 'Enter a valid email address.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    await settingsApi.updateProfile(name.trim(), email.trim());
    setBusy(false);
    toast.success('Profile saved.');
  };

  return (
    <Card title="Admin profile" subtitle="Shown on the sidebar and in the activity log." stackedTitle>
      <form className="stack-16" style={{ flex: 1 }} onSubmit={submit} noValidate>
        <div className="row" style={{ gap: 14 }}>
          {photo ? <img src={photo.url} alt="" style={{ width: 56, height: 56, borderRadius: '50%', objectFit: 'cover' }} /> : <Avatar name={name || admin.name} size={56} />}
          <div className="stack-8" style={{ gap: 6 }}>
            <span className="t-strong">{admin.name}</span>
            <FilePicker label="Change photo" size="sm" accept="image/png,image/jpeg,image/webp" maxMB={2} onError={toast.error} onPick={setPhoto} />
          </div>
        </div>
        <TextField label="Name" value={name} onChange={(v) => { setName(v); setErrors((x) => ({ ...x, name: undefined })); }} autoComplete="name" error={errors.name} />
        <TextField label="Email (used to sign in)" type="email" value={email} onChange={(v) => { setEmail(v); setErrors((x) => ({ ...x, email: undefined })); }} autoComplete="email" error={errors.email} />
        <div style={{ marginTop: 'auto' }}>
          <Button variant="primary" type="submit" loading={busy} disabled={!dirty}>
            Save profile
          </Button>
        </div>
      </form>
    </Card>
  );
}

function PasswordCard() {
  const toast = useToast();
  const admin = useStore(db.admin);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const [busy, setBusy] = useState(false);
  const rules = passwordRules(next, current);
  const matches = confirm.length > 0 && confirm === next;
  const ruleList: Array<[boolean, string]> = [
    [rules.length, 'At least 8 characters'],
    [rules.number, 'One number'],
    [rules.capital, 'One capital letter'],
    [rules.notOld, 'Not the same as the old password'],
  ];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const e: typeof errors = {};
    if (!current) e.current = 'Enter your current password.';
    if (!ruleList.every(([ok]) => ok)) e.next = 'The new password does not meet all the rules.';
    if (confirm !== next) e.confirm = 'Passwords do not match.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await changePassword(current, next);
      settingsApi.markPasswordChanged();
      toast.success('Password updated. Other devices have been signed out.');
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (err) {
      setErrors({ current: err instanceof AuthError ? err.message : 'Could not update the password.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Change password" subtitle={`Last changed ${admin.passwordChanged}.`} stackedTitle>
      <form className="stack-16" style={{ flex: 1 }} onSubmit={submit} noValidate>
        <div className="stack-8">
          <TextField label="Current password" type="password" revealable autoComplete="current-password" value={current} onChange={(v) => { setCurrent(v); setErrors((x) => ({ ...x, current: undefined })); }} error={errors.current} />
          <button type="button" className="t-link" style={{ alignSelf: 'flex-end', border: 0, background: 'none', padding: 0, font: 'inherit', fontSize: 12.5, cursor: 'pointer' }} onClick={() => navigate('/forgot-password')}>
            Forgot password?
          </button>
        </div>
        <TextField label="New password" type="password" revealable autoComplete="new-password" value={next} onChange={(v) => { setNext(v); setErrors((x) => ({ ...x, next: undefined })); }} error={errors.next} />
        <TextField
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(v) => { setConfirm(v); setErrors((x) => ({ ...x, confirm: undefined })); }}
          error={errors.confirm}
          suffix={matches ? <span className="c-success">✓ Matches</span> : undefined}
        />
        <ul className="stack-8" style={{ listStyle: 'none', margin: 0, padding: 0 }} aria-label="Password rules">
          {ruleList.map(([ok, label]) => (
            <li key={label} className={ok && next ? 'c-success' : 't-muted'} style={{ fontSize: 13 }}>
              {ok && next ? '✓' : '○'} {label}
            </li>
          ))}
        </ul>
        <p className="t-small-muted" style={{ margin: 0 }}>You will be signed out on other devices after the change.</p>
        <div style={{ marginTop: 'auto' }}>
          <Button variant="primary" type="submit" loading={busy}>
            Update password
          </Button>
        </div>
      </form>
    </Card>
  );
}
