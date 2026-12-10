import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Button } from '../../components/common/Button';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { BackButton } from '../../components/common/PageHeader';
import { navigate, useLocation } from '../../routes/router';
import { AuthError, authStore, resendCode, verifyCode } from '../../services/auth';
import { db } from '../../services/db';
import { useStore } from '../../utils/store';
import { cx } from '../../utils/format';
import styles from './auth.module.css';

const LENGTH = 6;

/** Figma: A00d Verify code (used for sign-in, and for the password-reset OTP). */
export default function VerifyCodePage() {
  const { search } = useLocation();
  const forReset = search.get('for') === 'reset';
  const auth = useStore(authStore);
  const admin = useStore(db.admin);
  const [digits, setDigits] = useState<string[]>(Array(LENGTH).fill(''));
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(24);
  const refs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (!forReset && auth.stage !== 'needs-code') navigate('/login', { replace: true });
  }, [auth.stage, forReset]);

  useEffect(() => {
    if (seconds <= 0) return undefined;
    const t = window.setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [seconds]);

  useEffect(() => refs.current[0]?.focus(), []);

  const setAt = (i: number, value: string) => {
    const typed = value.replace(/\D/g, '');
    // Autofill (one-time-code) or fast input can deliver several digits at once: spread them forward.
    const chars = typed.length > 1 && digits[i] && typed.startsWith(digits[i]) ? typed.slice(1) : typed;
    const spread = chars.length > 1 ? chars.slice(0, LENGTH - i).split('') : [chars.slice(-1)];
    setDigits((d) => d.map((x, j) => (j >= i && j < i + spread.length ? spread[j - i] : x)));
    setError(undefined);
    const last = i + spread.length - (spread[spread.length - 1] ? 0 : 1);
    if (spread[0]) refs.current[Math.min(last, LENGTH - 1)]?.focus();
  };

  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, LENGTH);
    if (!text) return;
    e.preventDefault();
    setDigits(Array.from({ length: LENGTH }, (_, i) => text[i] ?? ''));
    refs.current[Math.min(text.length, LENGTH - 1)]?.focus();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const code = digits.join('');
    if (code.length !== LENGTH) {
      setError('Enter all 6 digits.');
      return;
    }
    setBusy(true);
    try {
      const purpose = await verifyCode(code);
      navigate(purpose === 'reset' ? '/reset-password' : '/', { replace: true });
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Could not verify the code.');
      setDigits(Array(LENGTH).fill(''));
      refs.current[0]?.focus();
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    await resendCode();
    setSeconds(30);
  };

  const locked = auth.lockedUntil !== null && Date.now() < auth.lockedUntil;

  return (
    <AuthLayout>
      <h2 className={styles.title}>Verify it’s you</h2>
      <p className={styles.body}>
        Enter the 6-digit code sent to {forReset ? admin.email : admin.mobileMasked}.
      </p>
      <form className={styles.form} onSubmit={submit} noValidate>
        <div className={styles.boxes} role="group" aria-label="6-digit code">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                refs.current[i] = el;
              }}
              className={cx(styles.box, error && styles.boxError)}
              inputMode="numeric"
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              maxLength={LENGTH}
              value={d}
              aria-label={`Digit ${i + 1}`}
              onChange={(e) => setAt(i, e.target.value)}
              onKeyDown={(e) => onKey(i, e)}
              onPaste={onPaste}
              disabled={locked}
            />
          ))}
        </div>
        {error && (
          <span className="t-muted c-danger" role="alert">
            {error}
          </span>
        )}
        <div className={styles.resend}>
          Didn’t get it?{' '}
          {seconds > 0 ? (
            <strong>Resend in 0:{String(seconds).padStart(2, '0')}</strong>
          ) : (
            <button type="button" onClick={resend}>
              Resend code
            </button>
          )}
        </div>
        <Button type="submit" variant="primary" block loading={busy} disabled={locked}>
          Verify
        </Button>
      </form>
      <p className={styles.fine}>After 5 wrong tries, sign-in is locked for 15 minutes.</p>
      <BackButton to="/login" label="sign in" />
    </AuthLayout>
  );
}
