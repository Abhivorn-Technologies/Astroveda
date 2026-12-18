import { useState } from 'react';
import logo from '../../assets/logo-mark.png';
import { NAV_GROUPS, type BadgeKey } from '../../constants/navigation';
import { useNavCounts } from '../../hooks/useNavCounts';
import { Link, useLocation } from '../../routes/router';
import { cx } from '../../utils/format';
import { ConfirmDialog } from '../modals/ConfirmDialog';
import styles from './Sidebar.module.css';

function isActive(pathname: string, match: string[]): boolean {
  return match.some((m) => (m === '/' ? pathname === '/' : pathname === m || pathname.startsWith(`${m}/`)));
}

interface SidebarProps {
  open: boolean;
  collapsed?: boolean;
  onClose: () => void;
  onLogout: () => void;
}

export function Sidebar({ open, collapsed = false, onClose, onLogout }: SidebarProps) {
  const { pathname } = useLocation();
  const counts = useNavCounts();
  const [confirmLogout, setConfirmLogout] = useState(false);

  const badge = (key?: BadgeKey) => (key && counts[key] > 0 ? counts[key] : null);

  return (
    <>
      {open && <div className={styles.backdrop} onClick={onClose} aria-hidden />}
      <aside className={cx(styles.sidebar, open && styles.open, collapsed && styles.collapsed)} aria-label="Main navigation">
        <div className={styles.brandRow}>
          <Link to="/" className={styles.brand} onClick={onClose}>
            <span className={styles.logo}>
              <img src={logo} alt="" />
            </span>
            <span className={styles.brandText}>
              <span className={styles.brandName}>ASTROVEDAS</span>
              <span className={styles.brandSub}>Admin portal</span>
            </span>
          </Link>
          <button
            type="button"
            className={styles.mobileCloseBtn}
            aria-label="Close menu"
            onClick={onClose}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <nav className={styles.nav}>
          {NAV_GROUPS.map((group) => (
            <div key={group.label} style={{ display: 'contents' }}>
              <div className={styles.group}>{group.label}</div>
              {group.items.map((item) => {
                const active = isActive(pathname, item.match);
                const count = badge(item.badge);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={cx(styles.item, active && styles.active)}
                    aria-current={active ? 'page' : undefined}
                    onClick={onClose}
                  >
                    {item.label}
                    {count !== null && <span className={styles.count}>{count}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <button type="button" className={styles.logoutButton} onClick={() => setConfirmLogout(true)}>
          <svg className={styles.logoutIcon} viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          Logout
        </button>
      </aside>

      <ConfirmDialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          onLogout();
        }}
        icon="↩"
        iconTone="primary"
        title="Log out of the admin portal?"
        description="You will need your email and password to sign in again."
        confirmLabel="Log out"
        confirmVariant="primary"
      />
    </>
  );
}
