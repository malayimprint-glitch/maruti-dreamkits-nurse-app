import {
  AlertCircle,
  CheckCircle2,
  Info,
  LoaderCircle,
  TriangleAlert,
} from 'lucide-react';
import type { InputHTMLAttributes, ReactNode } from 'react';

export type DesignTone = 'info' | 'success' | 'warning' | 'error';

const toneIcons = {
  info: Info,
  success: CheckCircle2,
  warning: TriangleAlert,
  error: AlertCircle,
} satisfies Record<DesignTone, typeof Info>;

export function DesignInput({
  label,
  value,
  onChange,
  testId,
  type = 'text',
  placeholder,
  autoComplete,
  inputMode,
  min,
  max,
  step,
  hint,
  error,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  testId: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: InputHTMLAttributes<HTMLInputElement>['inputMode'];
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  error?: string;
  required?: boolean;
}) {
  const descriptionId = `${testId}-description`;

  return (
    <label className="field ds-field">
      <span>
        {label}
        {required && (
          <>
            {' '}
            <b className="required-mark" aria-label="required">
              *
            </b>
          </>
        )}
      </span>
      <input
        className="input ds-control"
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        min={min}
        max={max}
        step={step}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? descriptionId : undefined}
        data-testid={testId}
      />
      {(error || hint) && (
        <small
          id={descriptionId}
          className={error ? 'ds-field-message ds-field-error' : 'ds-field-message'}
        >
          {error || hint}
        </small>
      )}
    </label>
  );
}

export function DesignSelect({
  label,
  value,
  onChange,
  options,
  testId,
  hint,
  compact = false,
  error,
  required = false,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { label: string; value: string }[];
  testId: string;
  hint?: string;
  compact?: boolean;
  error?: string;
  required?: boolean;
  autoComplete?: string;
}) {
  const descriptionId = `${testId}-description`;

  return (
    <label className={`field ds-field${compact ? ' ds-field-compact' : ''}`}>
      <span>
        {label}
        {required && (
          <>
            {' '}
            <b className="required-mark" aria-label="required">
              *
            </b>
          </>
        )}
      </span>
      <select
        className="input ds-control ds-select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? descriptionId : undefined}
        data-testid={testId}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {(error || hint) && (
        <small
          id={descriptionId}
          className={error ? 'ds-field-message ds-field-error' : 'ds-field-message'}
        >
          {error || hint}
        </small>
      )}
    </label>
  );
}

export function DesignCheckbox({
  checked,
  onChange,
  label,
  testId,
  disabled = false,
  error,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  testId: string;
  disabled?: boolean;
  error?: string;
}) {
  const errorId = `${testId}-error`;

  return (
    <div className="ds-checkbox-field">
      <label className="check-label ds-choice">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          data-testid={testId}
        />
        <span>{label}</span>
      </label>
      {error && (
        <small id={errorId} className="ds-field-message ds-field-error">
          {error}
        </small>
      )}
    </div>
  );
}

export function DesignRadio({
  checked,
  onChange,
  label,
  name,
  value,
  testId,
}: {
  checked: boolean;
  onChange: (value: string) => void;
  label: ReactNode;
  name: string;
  value: string;
  testId: string;
}) {
  return (
    <label className={`ds-radio-card${checked ? ' is-selected' : ''}`}>
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        data-testid={testId}
      />
      <span className="ds-radio-indicator" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}

export function StatusBadge({ value }: { value: string }) {
  const key = value.toLowerCase().replaceAll(' ', '-');

  return (
    <span
      className={`status status-${key}`}
      data-testid={`status-${key}`}
      role="status"
    >
      {value}
    </span>
  );
}

export function ProgressBar({
  value,
  label,
  helperText,
  testId = 'progress-profile',
}: {
  value: number;
  label: string;
  helperText?: string;
  testId?: string;
}) {
  const progress = Math.max(0, Math.min(100, value));

  return (
    <div className="ds-progress-wrap">
      <div className="ds-progress-label">
        <span>{label}</span>
        <span>{progress}%</span>
      </div>
      <div
        className="progress-line ds-progress"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        data-testid={testId}
      >
        <span style={{ width: `${progress}%` }} />
      </div>
      {helperText && <small className="ds-field-message">{helperText}</small>}
    </div>
  );
}

export function AlertMessage({
  tone = 'info',
  title,
  children,
  testId = 'alert-message',
}: {
  tone?: DesignTone;
  title: string;
  children: ReactNode;
  testId?: string;
}) {
  const Icon = toneIcons[tone];

  return (
    <aside
      className={`ds-alert ds-alert-${tone}`}
      role={tone === 'error' ? 'alert' : 'status'}
      data-testid={testId}
    >
      <Icon size={19} aria-hidden="true" />
      <div>
        <b>{title}</b>
        <div className="ds-alert-content">{children}</div>
      </div>
    </aside>
  );
}

export function EmptyState({
  title,
  children,
  icon,
  testId = 'empty-state',
}: {
  title: string;
  children: ReactNode;
  icon?: ReactNode;
  testId?: string;
}) {
  return (
    <section className="empty-state ds-empty-state" data-testid={testId}>
      <span className="empty-icon">{icon}</span>
      <h3>{title}</h3>
      <p>{children}</p>
    </section>
  );
}

export function LoadingState({
  label = 'Loading',
  testId = 'loading-state',
}: {
  label?: string;
  testId?: string;
}) {
  return (
    <div
      className="ds-loading-state"
      role="status"
      aria-live="polite"
      data-testid={testId}
    >
      <LoaderCircle size={20} className="ds-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
