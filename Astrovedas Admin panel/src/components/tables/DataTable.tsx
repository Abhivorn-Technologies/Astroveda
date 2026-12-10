import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/format';
import { Avatar } from '../common/Avatar';
import { EmptyState } from '../common/Controls';
import styles from './DataTable.module.css';

export interface Column<T> {
  key: string;
  header: ReactNode;
  render: (row: T, index: number) => ReactNode;
  width?: number | string;
  align?: 'left' | 'right' | 'center';
  /** Hide header text visually (e.g. actions column). */
  srHeader?: boolean;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  /** Flush: table spans the full card with square header (Users, Astrologers…). */
  flush?: boolean;
  minWidth?: number;
  footer?: ReactNode;
  empty?: { title: string; body?: string; action?: ReactNode };
  isSelected?: (row: T) => boolean;
  rowTone?: (row: T) => 'danger' | undefined;
  caption?: string;
  /** Extra attributes per row, e.g. drag-and-drop handlers. */
  rowProps?: (row: T) => HTMLAttributes<HTMLTableRowElement>;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  flush,
  minWidth = 640,
  footer,
  empty = { title: 'Nothing to show', body: 'Try a different search or filter.' },
  isSelected,
  rowTone,
  caption,
  rowProps,
}: DataTableProps<T>) {
  const colWidths = distributeWidths(columns);
  return (
    <div className={styles.wrap}>
      <table
        className={cx(styles.table, flush && styles.flush, footer !== undefined && styles.withFooter)}
        style={{ ['--min-width' as string]: `${minWidth}px` }}
      >
        {caption && <caption className="visually-hidden">{caption}</caption>}
        <colgroup>
          {columns.map((c, i) => (
            <col key={c.key} style={{ width: colWidths[i] }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cx(styles.th, c.align === 'right' && styles.right, c.align === 'center' && styles.center)}
              >
                {c.srHeader ? <span className="visually-hidden">{c.header}</span> : c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length}>
                <EmptyState {...empty} />
              </td>
            </tr>
          ) : (
            rows.map((row, i) => (
              <tr
                {...rowProps?.(row)}
                key={rowKey(row)}
                className={cx(
                  onRowClick && styles.clickable,
                  isSelected?.(row) && styles.selected,
                  rowTone?.(row) === 'danger' && styles.rowDanger,
                )}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === 'Enter' && e.target === e.currentTarget) onRowClick(row);
                      }
                    : undefined
                }
                tabIndex={onRowClick ? 0 : undefined}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={cx(styles.td, c.align === 'right' && styles.right, c.align === 'center' && styles.center)}
                  >
                    {c.render(row, i)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
      {footer && <div className={styles.footer}>{footer}</div>}
    </div>
  );
}

/**
 * Column widths are treated as proportions, not fixed pixels, so the table fills the card evenly
 * on any screen. An action column (hidden header, no width) shrinks to fit its buttons.
 */
function distributeWidths<T>(columns: Column<T>[]): string[] {
  const isAction = (c: Column<T>) => c.srHeader === true && c.width === undefined;
  const weight = (c: Column<T>) => (isAction(c) || typeof c.width === 'string' ? 0 : (c.width ?? 120));
  const total = columns.reduce((sum, c) => sum + weight(c), 0) || 1;
  return columns.map((c) => {
    if (isAction(c)) return '1%';
    if (typeof c.width === 'string') return c.width;
    return `${((weight(c) / total) * 100).toFixed(2)}%`;
  });
}

/* Cell helpers ------------------------------------------------------ */

export function TwoLine({ main, sub, mainClassName }: { main: ReactNode; sub?: ReactNode; mainClassName?: string }) {
  return (
    <div className={styles.two}>
      <span className={cx(styles.twoMain, mainClassName)}>{main}</span>
      {sub && <span className={styles.twoSub}>{sub}</span>}
    </div>
  );
}

export function Who({ name, sub, size = 32 }: { name: string; sub?: ReactNode; size?: number }) {
  return (
    <div className={styles.who}>
      <Avatar name={name} size={size} />
      <TwoLine main={name} sub={sub} />
    </div>
  );
}

export function RowActions({ children }: { children: ReactNode }) {
  return (
    <div className={styles.actions} onClick={(e) => e.stopPropagation()}>
      {children}
    </div>
  );
}
