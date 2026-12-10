import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '../../utils/format';
import styles from './Controls.module.css';

/* ------------------------------------------------------------------ */
/* Pill tabs — dark active tab (e.g. "14 days · 30 days · 12 months")  */
/* ------------------------------------------------------------------ */
export interface TabItem<K extends string> {
  key: K;
  label: ReactNode;
  danger?: boolean;
}

interface TabsProps<K extends string> {
  items: TabItem<K>[];
  value: K;
  onChange: (key: K) => void;
  ariaLabel?: string;
  className?: string;
}

export function Tabs<K extends string>({ items, value, onChange, ariaLabel, className }: TabsProps<K>) {
  return (
    <div className={cx(styles.tabs, className)} role="tablist" aria-label={ariaLabel}>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="tab"
          aria-selected={item.key === value}
          className={cx(styles.tab, item.key === value && styles.tabActive, item.danger && item.key !== value && styles.tabDanger)}
          onClick={() => onChange(item.key)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Chips — orange selected chips (single or multi select)              */
/* ------------------------------------------------------------------ */
interface ChipGroupProps<K extends string> {
  options: Array<{ key: K; label: ReactNode }>;
  value: K[];
  onChange: (value: K[]) => void;
  multiple?: boolean;
  removable?: (key: K) => boolean;
  onRemove?: (key: K) => void;
  trailing?: ReactNode;
  ariaLabel?: string;
}

export function ChipGroup<K extends string>({
  options,
  value,
  onChange,
  multiple,
  removable,
  onRemove,
  trailing,
  ariaLabel,
}: ChipGroupProps<K>) {
  const toggle = (key: K) => {
    if (!multiple) {
      onChange([key]);
      return;
    }
    onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key]);
  };
  return (
    <div className={styles.chips} role="group" aria-label={ariaLabel}>
      {options.map((opt) => {
        const active = value.includes(opt.key);
        return (
          <span key={opt.key} className={cx(styles.chip, active && styles.chipActive)} style={{ padding: 0 }}>
            <button
              type="button"
              aria-pressed={active}
              onClick={() => toggle(opt.key)}
              style={{ border: 0, background: 'none', padding: removable?.(opt.key) ? '7px 0 7px 12px' : '7px 12px', font: 'inherit', color: 'inherit' }}
            >
              {opt.label}
            </button>
            {removable?.(opt.key) && (
              <button
                type="button"
                className={styles.chipRemove}
                style={{ paddingRight: 12 }}
                aria-label={`Remove ${String(opt.key)}`}
                onClick={() => onRemove?.(opt.key)}
              >
                ✕
              </button>
            )}
          </span>
        );
      })}
      {trailing}
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children,
  dashed,
}: {
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
  dashed?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cx(styles.chip, active && styles.chipActive, dashed && styles.chipAdd)}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Toggle switch (40 × 22, orange when on)                             */
/* ------------------------------------------------------------------ */
interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function Toggle({ checked, onChange, label, disabled }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={cx(styles.toggle, checked && styles.toggleOn)}
      onClick={() => onChange(!checked)}
    />
  );
}

/** Row with a title, hint and a toggle (Figma "Setting / …"). */
export function SettingRow({
  title,
  hint,
  checked,
  onChange,
  right,
}: {
  title: ReactNode;
  hint?: ReactNode;
  checked?: boolean;
  onChange?: (v: boolean) => void;
  right?: ReactNode;
}) {
  return (
    <div className="row" style={{ gap: 12, padding: '10px 0' }}>
      <div className="stack-8" style={{ gap: 2, flex: 1 }}>
        <span className="t-strong">{title}</span>
        {hint && <span className="t-muted">{hint}</span>}
      </div>
      {right ?? (onChange && <Toggle checked={!!checked} onChange={onChange} label={typeof title === 'string' ? title : 'Toggle'} />)}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Checkbox                                                            */
/* ------------------------------------------------------------------ */
interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  ariaLabel?: string;
  disabled?: boolean;
}

export function Checkbox({ checked, onChange, label, ariaLabel, disabled }: CheckboxProps) {
  const input = (
    <input
      type="checkbox"
      className={styles.checkbox}
      checked={checked}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.checked)}
    />
  );
  if (!label) return input;
  return (
    <label className={styles.checkRow}>
      {input}
      <span>{label}</span>
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Radio cards (refund destination, video access)                      */
/* ------------------------------------------------------------------ */
interface RadioCardsProps<K extends string> {
  options: Array<{ key: K; title: ReactNode; hint?: ReactNode }>;
  value: K;
  onChange: (key: K) => void;
  ariaLabel: string;
}

export function RadioCards<K extends string>({ options, value, onChange, ariaLabel }: RadioCardsProps<K>) {
  return (
    <div className={styles.radioList} role="radiogroup" aria-label={ariaLabel}>
      {options.map((opt) => (
        <button
          key={opt.key}
          type="button"
          role="radio"
          aria-checked={opt.key === value}
          className={cx(styles.radioCard, opt.key === value && styles.radioCardActive)}
          onClick={() => onChange(opt.key)}
        >
          <span className={styles.radioDot} aria-hidden />
          <span>
            <span className={styles.radioTitle}>{opt.title}</span>
            {opt.hint && <span className={styles.radioHint} style={{ display: 'block' }}>{opt.hint}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Search input                                                        */
/* ------------------------------------------------------------------ */
interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  width?: number;
}

export function SearchInput({ value, onChange, placeholder, width }: SearchInputProps) {
  return (
    <label className={styles.search} style={width ? { width } : undefined}>
      <span className={styles.searchIcon} aria-hidden />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button type="button" className={styles.searchClear} aria-label="Clear search" onClick={() => onChange('')}>
          ✕
        </button>
      )}
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Dropdown select (Figma "Select / … ▾" and request-type menu)        */
/* ------------------------------------------------------------------ */
export interface DropdownOption<K extends string> {
  key: K;
  label: string;
  count?: ReactNode;
}

interface DropdownProps<K extends string> {
  options: DropdownOption<K>[];
  value: K;
  onChange: (key: K) => void;
  /** Text shown before the value, e.g. "Skill: " or "Request type:" */
  prefix?: string;
  /** Show prefix in muted style and the value bold (Approvals request type). */
  emphasizeValue?: boolean;
  align?: 'left' | 'right';
  ariaLabel?: string;
  minWidth?: number;
  showCheck?: boolean;
}

export function Dropdown<K extends string>({
  options,
  value,
  onChange,
  prefix,
  emphasizeValue,
  align = 'left',
  ariaLabel,
  minWidth,
  showCheck,
}: DropdownProps<K>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.key === value);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={styles.dropdown} ref={ref}>
      <button
        type="button"
        className={cx(styles.dropdownButton, open && styles.dropdownButtonOpen)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        style={minWidth ? { minWidth } : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        {emphasizeValue ? (
          <>
            {prefix && <span className={styles.dropdownPrefix}>{prefix}</span>}
            <span className={styles.dropdownValue}>{current?.label}</span>
            <span className="spacer" />
          </>
        ) : (
          <span>
            {prefix}
            {current?.label}
          </span>
        )}
        <span className={styles.dropdownCaret} aria-hidden>
          ▾
        </span>
      </button>
      {open && (
        <div className={cx(styles.menu, align === 'right' && styles.menuRight)} role="listbox">
          {options.map((opt) => (
            <button
              key={opt.key}
              type="button"
              role="option"
              aria-selected={opt.key === value}
              className={cx(styles.menuItem, opt.key === value && styles.menuItemActive)}
              onClick={() => {
                onChange(opt.key);
                setOpen(false);
              }}
            >
              {showCheck && opt.key === value ? `✓ ${opt.label}` : opt.label}
              {opt.count !== undefined && <span className={styles.menuCount}>{opt.count}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Notes and warning banner                                            */
/* ------------------------------------------------------------------ */
export function Note({ children, muted, className }: { children: ReactNode; muted?: boolean; className?: string }) {
  return <div className={cx(styles.note, muted && styles.noteMuted, className)}>{children}</div>;
}

export function WarningBanner({ title, body, action }: { title: ReactNode; body: ReactNode; action?: ReactNode }) {
  return (
    <div className={styles.banner} role="alert">
      <span className={styles.bannerIcon} aria-hidden>
        !
      </span>
      <div className={styles.bannerText}>
        <span className={styles.bannerTitle}>{title}</span>
        <span className={styles.bannerBody}>{body}</span>
      </div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Detail (key / value) list                                           */
/* ------------------------------------------------------------------ */
export interface DetailItem {
  label: ReactNode;
  value: ReactNode;
}

export function DetailList({
  items,
  variant = 'bordered',
}: {
  items: DetailItem[];
  variant?: 'bordered' | 'plain' | 'roomy';
}) {
  return (
    <dl
      className={cx(styles.details, variant === 'plain' && styles.detailsPlain, variant === 'roomy' && styles.detailsRoomy)}
      style={{ margin: 0 }}
    >
      {items.map((item, i) => (
        <div className={styles.detailRow} key={i}>
          <dt className={styles.detailLabel}>{item.label}</dt>
          <dd className={styles.detailValue} style={{ margin: 0 }}>
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* ------------------------------------------------------------------ */
/* Steps                                                               */
/* ------------------------------------------------------------------ */
export interface StepItem {
  title: ReactNode;
  hint?: ReactNode;
}

export function Steps({
  steps,
  done,
  current,
  vertical,
}: {
  steps: StepItem[];
  /** Number of completed steps. */
  done: number;
  /** Index of the current step (highlighted orange); defaults to none. */
  current?: number;
  vertical?: boolean;
}) {
  return (
    <ol
      className={vertical ? styles.stepsV : styles.stepsH}
      style={{ margin: 0, padding: 0, listStyle: 'none', ['--steps' as string]: steps.length }}
    >
      {steps.map((step, i) => {
        const isDone = i < done;
        const isCurrent = current === i && !isDone;
        return (
          <li key={i} className={cx(styles.step, isDone && styles.stepDone, isCurrent && styles.stepCurrent)}>
            <span className={styles.stepDot}>{isDone ? '✓' : i + 1}</span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className={styles.stepTitle}>{step.title}</span>
              {step.hint && <span className={styles.stepHint}>{step.hint}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* Pagination                                                          */
/* ------------------------------------------------------------------ */
export function Pagination({
  page,
  pageSize,
  total,
  noun,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  noun: string;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <nav className={styles.pagination} aria-label="Pagination">
      <span className={styles.pageInfo}>
        Showing {from}–{to} of {total.toLocaleString('en-IN')} {noun}
      </span>
      <button
        type="button"
        className={cx(styles.tab)}
        disabled={page <= 1}
        style={page <= 1 ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
        onClick={() => onPage(page - 1)}
      >
        Previous
      </button>
      <button
        type="button"
        className={cx(styles.tab)}
        disabled={page >= pages}
        style={page >= pages ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
        onClick={() => onPage(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* Empty state                                                         */
/* ------------------------------------------------------------------ */
export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className={styles.empty}>
      <span className={styles.emptyTitle}>{title}</span>
      {body && <span className={styles.emptyBody}>{body}</span>}
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Star score (horoscope)                                              */
/* ------------------------------------------------------------------ */
export function StarScore({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className={styles.stars} role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} of 5`}
          className={cx(styles.star, n <= value && styles.starOn)}
          onClick={() => onChange(n)}
        >
          ★
        </button>
      ))}
    </div>
  );
}
