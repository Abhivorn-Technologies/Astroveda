import { useState, type ReactNode } from 'react';
import { navigate } from '../../routes/router';
import { signOut } from '../../services/auth';
import { Sidebar } from './Sidebar';
import styles from './AdminLayout.module.css';

export function AdminLayout({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className={styles.shell}>
      <Sidebar
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onLogout={() => {
          signOut();
          navigate('/login', { replace: true });
        }}
      />
      <main className={styles.main}>
        <div className={styles.topbar}>
          <button type="button" className={styles.menuButton} aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            <span className={styles.menuIcon} aria-hidden>
              <span />
              <span />
              <span />
            </span>
            Menu
          </button>
          <span className={styles.mobileBrand}>ASTROVEDAS Admin</span>
        </div>
        {children}
      </main>
    </div>
  );
}
