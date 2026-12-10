import { useState, type FormEvent } from 'react';
import { Button } from '../../components/common/Button';
import { TextField } from '../../components/forms/Field';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { BackButton } from '../../components/common/PageHeader';
import { navigate } from '../../routes/router';
import { resetPassword } from '../../services/auth';
import { passwordRules } from '../../utils/validation';
import styles from './auth.module.css';

/** Figma: A00b Reset password */
export default function ResetPasswordPage() {
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ pw?: string; confirm?: string }>({});
  const [busy, setBusy] = useState(false);
  const rules = passwordRules(pw);
  const matches = confirm.length > 0 && confirm === pw;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!rules.length || !rules.number || !rules.capital) next.pw = 'At least 8 characters, one number and one capital letter.';
    if (confirm !== pw) next.confirm = 'Passwords do not match.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    await resetPassword(pw);
    setBusy(false);
    navigate('/password-updated', { replace: true });
  };

  return (
    <AuthLayout>
      <h2 className={styles.title}>Set a new password</h2>
      <form className={styles.form} onSubmit={submit} noValidate>
        <TextField label="New password" revealable autoComplete="new-password" value={pw} onChange={setPw} error={errors.pw} />
        <TextField
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={setConfirm}
          error={errors.confirm}
          suffix={matches ? <span className="c-success">✓ Matches</span> : undefined}
          hint="At least 8 characters, one number and one capital letter."
        />
        <Button type="submit" variant="primary" block loading={busy}>
          Reset password
        </Button>
      </form>
      <BackButton to="/login" label="sign in" />
    </AuthLayout>
  );
}
