import type { ReactNode } from 'react';
import brandAvatar from '../../assets/brand-avatar.png';
import styles from './AuthLayout.module.css';

/** Sign-in screens (A00–A00d): dark brand panel on the left, card on the right. */
export function AuthLayout({ children, cardWidth = 440 }: { children: ReactNode; cardWidth?: number }) {
  return (
    <div className={styles.shell}>
      <aside className={styles.brand}>
        <img className={styles.avatar} src={brandAvatar} alt="ASTROVEDAS logo" />
        <div>
          <h1 className={styles.brandTitle}>ASTROVEDAS Admin</h1>
        </div>
        <p className={styles.brandBody}>
          Manage users, astrologers, consultations, settlements, remedies, Premium and referrals from one place.
        </p>
      </aside>
      <main className={styles.content}>
        <div className={styles.card} style={{ ['--auth-card' as string]: `${cardWidth}px` }}>
          {children}
        </div>
      </main>
    </div>
  );
}
