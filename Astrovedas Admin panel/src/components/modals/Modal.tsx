import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../../utils/format';
import styles from './Modal.module.css';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** Small header title with a close button (e.g. "Mark as settled ✕"). */
  heading?: ReactNode;
  /** Large icon + title layout (confirmation dialogs). */
  icon?: ReactNode;
  iconTone?: 'danger' | 'primary' | 'success';
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  fillFooter?: boolean;
  width?: number;
}

export function Modal({
  open,
  onClose,
  heading,
  icon,
  iconTone = 'danger',
  title,
  description,
  children,
  footer,
  fillFooter,
  width,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    const focusable = panelRef.current?.querySelector<HTMLElement>('input, textarea, select, button:not([data-close])');
    focusable?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previous?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label={typeof (title ?? heading) === 'string' ? String(title ?? heading) : undefined}
        style={width ? { ['--modal-width' as string]: `${width}px` } : undefined}
      >
        {heading && (
          <div className={styles.header}>
            <span className={styles.headerTitle}>{heading}</span>
            <button type="button" className={styles.close} aria-label="Close" data-close onClick={onClose}>
              ✕
            </button>
          </div>
        )}
        {icon && (
          <span
            className={cx(
              styles.icon,
              iconTone === 'danger' && styles.iconDanger,
              iconTone === 'primary' && styles.iconPrimary,
              iconTone === 'success' && styles.iconSuccess,
            )}
            aria-hidden
          >
            {icon}
          </span>
        )}
        {title && <h2 className={styles.title}>{title}</h2>}
        {description && <p className={styles.body}>{description}</p>}
        {children}
        {footer && <div className={cx(styles.footer, fillFooter && styles.footerFill)}>{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function ModalSummary({ rows }: { rows: Array<{ label: ReactNode; value: ReactNode }> }) {
  return (
    <div className={styles.summary}>
      {rows.map((r, i) => (
        <div className={styles.summaryRow} key={i}>
          <span>{r.label}</span>
          <strong>{r.value}</strong>
        </div>
      ))}
    </div>
  );
}
