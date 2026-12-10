import type { ReactNode } from 'react';
import { cx } from '../../utils/format';
import styles from './KpiCard.module.css';

interface KpiCardProps {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  /** Whole-card tone: amber (below target) or red (needs attention). */
  tone?: 'default' | 'warning' | 'danger';
  valueTone?: 'default' | 'primary' | 'success' | 'danger' | 'warning';
  onClick?: () => void;
}

export function KpiCard({ label, value, hint, tone = 'default', valueTone = 'default', onClick }: KpiCardProps) {
  const className = cx(styles.kpi, tone !== 'default' && styles[tone], onClick && styles.clickable);
  const content = (
    <>
      <span className={styles.label}>{label}</span>
      <span className={cx(styles.value, valueTone !== 'default' && styles[`v-${valueTone}`])}>{value}</span>
      {hint && <span className={styles.hint}>{hint}</span>}
    </>
  );
  if (onClick) {
    return (
      <button type="button" className={className} onClick={onClick}>
        {content}
      </button>
    );
  }
  return <div className={className}>{content}</div>;
}

export function KpiRow({ cols = 4, children }: { cols?: number; children: ReactNode }) {
  return (
    <div className="grid-kpi" style={{ ['--kpi-cols' as string]: cols }}>
      {children}
    </div>
  );
}
