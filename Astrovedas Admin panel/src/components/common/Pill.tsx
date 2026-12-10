import type { ReactNode } from 'react';
import { cx } from '../../utils/format';
import styles from './Pill.module.css';

export type PillTone = 'brand' | 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'muted' | 'orange';

interface PillProps {
  tone?: PillTone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

export function Pill({ tone = 'neutral', dot, children, className }: PillProps) {
  return (
    <span className={cx(styles.pill, styles[tone], className)}>
      {dot && <span className={styles.dot} aria-hidden />}
      {children}
    </span>
  );
}

/** Count badge used in the sidebar and action lists (orange, white text). */
export function CountBadge({ children }: { children: ReactNode }) {
  return <Pill tone="brand">{children}</Pill>;
}
