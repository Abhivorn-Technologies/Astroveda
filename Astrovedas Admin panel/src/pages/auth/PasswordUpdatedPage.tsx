import { Button } from '../../components/common/Button';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { navigate } from '../../routes/router';
import styles from './auth.module.css';

/** Figma: A00c Password updated */
export default function PasswordUpdatedPage() {
  return (
    <AuthLayout>
      <span className={styles.successIcon} aria-hidden>
        ✓
      </span>
      <h2 className={`${styles.title} ${styles.center}`}>Password updated</h2>
      <p className={`${styles.body} ${styles.center}`}>Sign in with your new password. Other devices have been signed out.</p>
      <Button variant="primary" block onClick={() => navigate('/login', { replace: true })}>
        Back to sign in
      </Button>
    </AuthLayout>
  );
}
