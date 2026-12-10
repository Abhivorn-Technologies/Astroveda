import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cx } from '../../utils/format';
import styles from './Field.module.css';

interface FieldShellProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  success?: ReactNode;
  htmlFor: string;
  children: ReactNode;
  className?: string;
}

export function FieldShell({ label, hint, error, success, htmlFor, children, className }: FieldShellProps) {
  return (
    <div className={cx(styles.field, className)}>
      {label && (
        <label className={styles.label} htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
      {error ? (
        <span className={styles.error} role="alert" id={`${htmlFor}-error`}>
          {error}
        </span>
      ) : success ? (
        <span className={styles.success}>{success}</span>
      ) : (
        hint && <span className={styles.hint}>{hint}</span>
      )}
    </div>
  );
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'prefix'> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  success?: ReactNode;
  prefix?: ReactNode;
  suffix?: ReactNode;
  value: string;
  onChange?: (value: string) => void;
  /** Adds a Show/Hide toggle for password fields. */
  revealable?: boolean;
  fieldClassName?: string;
}

export function TextField({
  label,
  hint,
  error,
  success,
  prefix,
  suffix,
  value,
  onChange,
  revealable,
  readOnly,
  type = 'text',
  id,
  fieldClassName,
  ...rest
}: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [reveal, setReveal] = useState(false);
  const inputType = revealable ? (reveal ? 'text' : 'password') : type;
  return (
    <FieldShell label={label} hint={hint} error={error} success={success} htmlFor={inputId} className={fieldClassName}>
      <div className={cx(styles.control, readOnly && styles.readOnly, error && styles.invalid)}>
        {prefix && <span className={styles.prefix}>{prefix}</span>}
        <input
          id={inputId}
          className={styles.input}
          type={inputType}
          value={value}
          readOnly={readOnly}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          onChange={(e) => onChange?.(e.target.value)}
          {...rest}
        />
        {revealable && (
          <button
            type="button"
            className={styles.suffixButton}
            onClick={() => setReveal((r) => !r)}
            aria-label={reveal ? 'Hide password' : 'Show password'}
            title={reveal ? 'Hide password' : 'Show password'}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 4 }}
          >
            {reveal ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            )}
          </button>
        )}
        {suffix && <span className={styles.suffix}>{suffix}</span>}
      </div>
    </FieldShell>
  );
}

interface TextAreaFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  counter?: number;
}

export function TextAreaField({ label, hint, error, value, onChange, counter, id, rows = 2, ...rest }: TextAreaFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <FieldShell
      label={label}
      hint={counter ? `${value.length} / ${counter} characters` : hint}
      error={error}
      htmlFor={inputId}
    >
      <div className={cx(styles.control, styles.textareaControl, error && styles.invalid)}>
        <textarea
          id={inputId}
          className={styles.textarea}
          value={value}
          rows={rows}
          maxLength={counter}
          aria-invalid={!!error || undefined}
          onChange={(e) => onChange(e.target.value)}
          {...rest}
        />
      </div>
    </FieldShell>
  );
}

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<string | { value: string; label: string }>;
}

export function SelectField({ label, hint, error, value, onChange, options, id, ...rest }: SelectFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <FieldShell label={label} hint={hint} error={error} htmlFor={inputId}>
      <div className={cx(styles.control, error && styles.invalid)}>
        <select id={inputId} className={styles.select} value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
          {options.map((opt) => {
            const o = typeof opt === 'string' ? { value: opt, label: opt } : opt;
            return (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            );
          })}
        </select>
        <span className={styles.caret} aria-hidden>
          ▾
        </span>
      </div>
    </FieldShell>
  );
}

/** A label above arbitrary content (chip groups, toggles…). */
export function FieldGroup({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className={styles.field}>
      <span className={styles.label}>{label}</span>
      {children}
      {hint && <span className={styles.hint}>{hint}</span>}
    </div>
  );
}
