import { useState, type FormEvent } from 'react';
import { Button } from '../../components/common/Button';
import { Checkbox } from '../../components/common/Controls';
import { TextField } from '../../components/forms/Field';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { Link, navigate } from '../../routes/router';
import { AuthError, signIn } from '../../services/auth';
import { isEmail } from '../../utils/validation';
import styles from './auth.module.css';

/** Figma: A00 Admin login */
export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; terms?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [autofillLocked, setAutofillLocked] = useState(true);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!isEmail(email)) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Enter your password.';
    if (!accepted) next.terms = 'Please accept the Terms of Service and Privacy Policy.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await signIn(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setErrors({ form: err instanceof AuthError ? err.message : 'Could not sign in. Try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout cardWidth={500}>
      <h2 className={`${styles.title} ${styles.center}`}>Sign in</h2>
      <p className={styles.body}>Single admin account. Sign in with your email and password.</p>
      <form className={styles.form} onSubmit={submit} noValidate autoComplete="off">
        {errors.form && (
          <div className={styles.formError} role="alert">
            {errors.form}
          </div>
        )}
        <TextField
          label="Email"
          type="email"
          name="admin-email"
          autoComplete="off"
          readOnly={autofillLocked}
          onFocus={() => setAutofillLocked(false)}
          value={email}
          onChange={setEmail}
          error={errors.email}
          placeholder="Enter your email"
        />
        <TextField
          label="Password"
          type="password"
          name="admin-password"
          autoComplete="new-password"
          readOnly={autofillLocked}
          onFocus={() => setAutofillLocked(false)}
          revealable
          value={password}
          onChange={setPassword}
          error={errors.password}
          placeholder="••••••••••"
        />
        <Link to="/forgot-password" className={`t-link ${styles.forgot}`}>
          Forgot password?
        </Link>
        <div>
          <label className={styles.consent}>
            <Checkbox checked={accepted} onChange={setAccepted} ariaLabel="Accept terms" />
            <span>
              I have read and accept the <a href="#terms" onClick={(e) => e.preventDefault()}>Terms of Service</a> and{' '}
              <a href="#privacy" onClick={(e) => e.preventDefault()}>Privacy Policy</a> of ASTROVEDAS.
            </span>
          </label>
          {errors.terms && (
            <span className="t-muted c-danger" role="alert">
              {errors.terms}
            </span>
          )}
        </div>
        <Button type="submit" variant="primary" block loading={busy}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
