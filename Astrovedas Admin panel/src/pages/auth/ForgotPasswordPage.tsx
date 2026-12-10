import { useState, type FormEvent } from 'react';
import { Button } from '../../components/common/Button';
import { TextField } from '../../components/forms/Field';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { BackButton } from '../../components/common/PageHeader';
import { navigate } from '../../routes/router';
import { AuthError, requestPasswordReset } from '../../services/auth';
import { isEmail } from '../../utils/validation';
import styles from './auth.module.css';

/** Figma: A00a Forgot password */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('admin@astrovedas.in');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      await requestPasswordReset(email);
      navigate('/verify-code?for=reset');
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Could not send the OTP. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <h2 className={styles.title}>Forgot password?</h2>
      <p className={styles.body}>
        Enter your admin email. We will send a 6-digit OTP to the registered mail <strong>admin@astrovedas.in</strong>
      </p>
      <form className={styles.form} onSubmit={submit} noValidate>
        <TextField label="Email" type="email" value={email} onChange={(v) => { setEmail(v); setError(undefined); }} error={error} />
        <Button type="submit" variant="primary" block loading={busy}>
          Send OTP
        </Button>
      </form>
      <BackButton to="/login" label="sign in" />
    </AuthLayout>
  );
}
