import { useState, type ReactNode } from 'react';
import { navigate } from '../../routes/router';
import { signOut } from '../../services/auth';
import { cx } from '../../utils/format';
import { Sidebar } from './Sidebar';
import styles from './AdminLayout.module.css';

export function AdminLayout({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={styles.shell}>
      <Sidebar
        open={menuOpen}
        collapsed={collapsed}
        onClose={() => setMenuOpen(false)}
        onLogout={() => {
          signOut();
          navigate('/login', { replace: true });
        }}
      />
      <button
        type="button"
        className={cx(styles.edgeToggle, collapsed && styles.edgeToggleCollapsed)}
        aria-label={collapsed ? 'Open sidebar' : 'Close sidebar'}
        title={collapsed ? 'Open sidebar' : 'Close sidebar'}
        onClick={() => setCollapsed((c) => !c)}
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {collapsed ? <polyline points="9 18 15 12 9 6" /> : <polyline points="15 18 9 12 15 6" />}
        </svg>
      </button>
      <main className={cx(styles.main, collapsed && styles.mainCollapsed)}>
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
