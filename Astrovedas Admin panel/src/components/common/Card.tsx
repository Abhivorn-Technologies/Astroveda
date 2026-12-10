import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/format';
import styles from './Card.module.css';

interface CardProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Put the subtitle under the title instead of next to it. */
  stackedTitle?: boolean;
  actions?: ReactNode;
  flush?: boolean;
  tight?: boolean;
  children?: ReactNode;
}

export function Card({ title, subtitle, stackedTitle, actions, flush, tight, className, children, ...rest }: CardProps) {
  return (
    <section data-card="" className={cx(styles.card, flush && styles.flush, tight && styles.tight, className)} {...rest}>
      {(title || actions) && (
        <header className={styles.header}>
          <div className={cx(styles.titles, stackedTitle && styles.stacked)}>
            {title && <h2 className={styles.title}>{title}</h2>}
            {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
          </div>
          {actions && <div className={styles.actions}>{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
