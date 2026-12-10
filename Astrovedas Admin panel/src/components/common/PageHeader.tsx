import type { ReactNode } from 'react';
import { Link } from '../../routes/router';
import styles from './PageHeader.module.css';

interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: { label: string; to: string };
  actions?: ReactNode;
}

export function BackButton({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className={styles.back} aria-label={`Back to ${label}`} title={`Back to ${label}`}>
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2.1" />
        <path d="M13.5 8L9.5 12L13.5 16" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Link>
  );
}

export function PageHeader({ title, subtitle, back, actions }: PageHeaderProps) {
  return (
    <div className={styles.header}>
      <div className={styles.titleBlock}>
        <div className={styles.titleRow}>
          {back && <BackButton to={back.to} label={back.label} />}
          <h1 className={styles.title}>{title}</h1>
        </div>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
