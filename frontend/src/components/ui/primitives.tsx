"use client";

import Link from "next/link";
import {
  useId,
  useState,
  type ButtonHTMLAttributes,
  type ComponentProps,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { Icon } from "./Icon";

export type M3ButtonVariant =
  | "filled"
  | "tonal"
  | "outlined"
  | "surface"
  | "text"
  | "destructive"
  | "fab";

export type M3ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: M3ButtonVariant;
  loading?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
};

export function M3Button({
  variant = "filled",
  loading = false,
  leadingIcon,
  trailingIcon,
  disabled,
  className = "",
  children,
  ...props
}: M3ButtonProps) {
  return (
    <button
      {...props}
      className={`ui-button ui-button--${variant} ${className}`.trim()}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? (
        <span className="ui-button__spinner" aria-hidden="true" />
      ) : (
        leadingIcon
      )}
      {children}
      {!loading && trailingIcon}
    </button>
  );
}

export type M3LinkButtonProps = Omit<
  ComponentProps<typeof Link>,
  "className"
> &
  Readonly<{
    variant?: Exclude<M3ButtonVariant, "fab">;
    leadingIcon?: ReactNode;
    trailingIcon?: ReactNode;
    className?: string;
  }>;

export function M3LinkButton({
  variant = "filled",
  leadingIcon,
  trailingIcon,
  className = "",
  children,
  ...props
}: M3LinkButtonProps) {
  return (
    <Link
      {...props}
      className={`ui-button ui-button--${variant} ${className}`.trim()}
    >
      {leadingIcon}
      {children}
      {trailingIcon}
    </Link>
  );
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  id?: string;
  label: string;
  helperText?: string;
  helperTone?: "neutral" | "warning";
  error?: string;
  invalid?: boolean;
  trailingIcon?: ReactNode;
  inputClassName?: string;
};

function Field({
  id: providedId,
  label,
  helperText,
  helperTone = "neutral",
  error,
  invalid = false,
  trailingIcon,
  inputClassName = "",
  className = "",
  ...inputProps
}: FieldProps) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const helperId = helperText ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy =
    [helperId, errorId].filter(Boolean).join(" ") || undefined;
  const isInvalid = Boolean(error) || invalid;

  return (
    <div className={`ui-field ${className}`.trim()}>
      <div
        className={`ui-field__control ${isInvalid ? "ui-field__control--error" : ""}`}
      >
        <input
          {...inputProps}
          id={id}
          className={`ui-field__input ${inputClassName}`.trim()}
          placeholder=" "
          aria-invalid={isInvalid ? true : undefined}
          aria-describedby={describedBy}
        />
        <label className="ui-field__label" htmlFor={id}>
          {label}
        </label>
        {trailingIcon && (
          <span className="ui-field__trailing">{trailingIcon}</span>
        )}
      </div>
      {helperText && (
        <span
          className={`ui-field__helper ${
            helperTone === "warning" ? "ui-field__helper--warning" : ""
          }`.trim()}
          id={helperId}
          data-tone={helperTone}
        >
          {helperTone === "warning" && <Icon name="info" />}
          <span>{helperText}</span>
        </span>
      )}
      {error && (
        <span
          className="ui-field__error"
          id={errorId}
          role="alert"
          data-state="error"
        >
          <Icon name="error" />
          <span>{error}</span>
        </span>
      )}
    </div>
  );
}

export type M3TextFieldProps = FieldProps;

export function M3TextField(props: M3TextFieldProps) {
  return <Field {...props} />;
}

export type PasswordFieldProps = Omit<FieldProps, "type" | "trailingIcon"> & {
  showPasswordLabel: string;
  hidePasswordLabel: string;
};

export function PasswordField({
  showPasswordLabel,
  hidePasswordLabel,
  ...props
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const label = visible ? hidePasswordLabel : showPasswordLabel;

  return (
    <Field
      {...props}
      type={visible ? "text" : "password"}
      autoComplete={props.autoComplete ?? "current-password"}
      trailingIcon={
        <button
          type="button"
          aria-label={label}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className="ui-icon-button"
        >
          <Icon name={visible ? "visibility_off" : "visibility"} />
        </button>
      }
    />
  );
}

export type NumberFieldProps = Omit<FieldProps, "type">;

export function NumberField(props: NumberFieldProps) {
  return <Field {...props} type="number" inputMode="decimal" />;
}

export type DateTimeFieldProps = Omit<FieldProps, "type">;

export function DateTimeField(props: DateTimeFieldProps) {
  return <Field {...props} type="datetime-local" />;
}

export type M3SelectOption = Readonly<{ value: string; label: string }>;

export type M3SelectProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "id"
> &
  Readonly<{
    id?: string;
    label: string;
    options: readonly M3SelectOption[];
    helperText?: string;
    error?: string;
    placeholder?: string;
  }>;

export function M3Select({
  id: providedId,
  label,
  options,
  helperText,
  error,
  placeholder,
  className = "",
  ...props
}: M3SelectProps) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const helperId = helperText ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy =
    [helperId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={`ui-field ${className}`.trim()}>
      <label className="ui-field__label" htmlFor={id}>
        {label}
      </label>
      <select
        {...props}
        id={id}
        className="ui-field__control ui-select"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option value={option.value} key={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {helperText && (
        <span className="ui-field__helper" id={helperId}>
          {helperText}
        </span>
      )}
      {error && (
        <span
          className="ui-field__error"
          id={errorId}
          role="alert"
          data-state="error"
        >
          <Icon name="error" />
          <span>{error}</span>
        </span>
      )}
    </div>
  );
}

export type ToggleProps = Readonly<{
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  description?: string;
}>;

export function Toggle({
  label,
  checked,
  onCheckedChange,
  disabled = false,
  description,
}: ToggleProps) {
  const id = useId();
  const descriptionId = description ? `${id}-description` : undefined;
  return (
    <div className="ui-toggle">
      <div>
        <div id={id}>{label}</div>
        {description && (
          <div className="ui-field__helper" id={descriptionId}>
            {description}
          </div>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        aria-describedby={descriptionId}
        disabled={disabled}
        className="ui-switch"
        onClick={() => onCheckedChange(!checked)}
      >
        <span className="ui-switch__thumb" />
      </button>
    </div>
  );
}

export type CheckboxProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
> &
  Readonly<{ label: string; helperText?: string; error?: string }>;

export function Checkbox({
  label,
  helperText,
  error,
  id: providedId,
  ...props
}: CheckboxProps) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const helperId = helperText ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="ui-checkbox">
      <input
        {...props}
        id={id}
        type="checkbox"
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [helperId, errorId].filter(Boolean).join(" ") || undefined
        }
      />
      <label htmlFor={id}>{label}</label>
      {helperText && (
        <span className="ui-field__helper" id={helperId}>
          {helperText}
        </span>
      )}
      {error && (
        <span
          className="ui-field__error"
          id={errorId}
          role="alert"
          data-state="error"
        >
          <Icon name="error" />
          <span>{error}</span>
        </span>
      )}
    </div>
  );
}

export type M3CardProps = Readonly<{
  children: ReactNode;
  className?: string;
  as?: "article" | "section" | "div";
}>;

export function M3Card({
  children,
  className = "",
  as: Element = "article",
}: M3CardProps) {
  return (
    <Element className={`ui-card ${className}`.trim()}>{children}</Element>
  );
}

export type M3BannerProps = Readonly<{
  variant?: "info" | "warning" | "error";
  children: ReactNode;
  title?: string;
  className?: string;
}>;

export function M3Banner({
  variant = "info",
  children,
  title,
  className = "",
}: M3BannerProps) {
  return (
    <div
      className={`ui-banner ui-banner--${variant} ${className}`.trim()}
      role={variant === "error" ? "alert" : "status"}
    >
      {title && <strong>{title}</strong>}
      {children}
    </div>
  );
}

export type StatusBadgeProps = Readonly<{
  status: "neutral" | "success" | "warning" | "error";
  children: ReactNode;
}>;

export function StatusBadge({ status, children }: StatusBadgeProps) {
  return <span className={`ui-status ui-status--${status}`}>{children}</span>;
}

export type ChipProps = Readonly<{
  children: ReactNode;
  selected?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
}>;

export function Chip({
  children,
  selected = false,
  onClick,
  onRemove,
  removeLabel,
}: ChipProps) {
  const content = onClick ? (
    <button
      type="button"
      className="ui-chip"
      aria-pressed={selected}
      onClick={onClick}
    >
      {children}
    </button>
  ) : (
    <span className="ui-chip">{children}</span>
  );

  return (
    <span className="ui-chip-container">
      {content}
      {onRemove && removeLabel && (
        <button
          type="button"
          className="ui-icon-button ui-icon-button--compact"
          aria-label={removeLabel}
          onClick={onRemove}
        >
          <Icon name="close" />
        </button>
      )}
    </span>
  );
}

export type SkeletonLoaderProps = Readonly<{
  label: string;
  count?: number;
  className?: string;
}>;

export function SkeletonLoader({
  label,
  count = 1,
  className = "",
}: SkeletonLoaderProps) {
  return (
    <div role="status" aria-label={label} aria-busy="true">
      {Array.from({ length: Math.max(1, count) }, (_, index) => (
        <div
          className={`ui-skeleton ${className}`.trim()}
          key={index}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export type EmptyStateProps = Readonly<{
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}>;

export function EmptyState({
  title,
  description,
  icon,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <section className={`ui-empty-state ${className}`.trim()}>
      {icon}
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </section>
  );
}

export type ProgressBarProps = Readonly<{
  value: number;
  max?: number;
  label: string;
}>;

export function ProgressBar({ value, max = 100, label }: ProgressBarProps) {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  const safeValue = Number.isFinite(value) ? value : 0;
  const percent = Math.min(100, Math.max(0, (safeValue / safeMax) * 100));
  return (
    <div
      className="ui-progress"
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.min(safeMax, Math.max(0, safeValue))}
      aria-valuemin={0}
      aria-valuemax={safeMax}
    >
      <div className="ui-progress__bar" style={{ width: `${percent}%` }} />
    </div>
  );
}

export type TabDefinition = Readonly<{
  id: string;
  label: string;
  content: ReactNode;
  href?: string;
}>;

export type TabsProps = Readonly<{
  tabs: readonly TabDefinition[];
  label: string;
  defaultTab?: string;
  activeTab?: string;
  className?: string;
}>;

export function Tabs({
  tabs,
  label,
  defaultTab,
  activeTab: controlledTab,
  className = "",
}: TabsProps) {
  const tabsId = useId();
  const [localActiveTab, setLocalActiveTab] = useState(
    defaultTab ?? tabs[0]?.id ?? "",
  );
  const activeTab = controlledTab ?? localActiveTab;
  const isRouteTabs =
    tabs.length > 0 && tabs.every((tab) => tab.href !== undefined);

  function moveFocus(currentIndex: number, key: string) {
    if (tabs.length === 0) return;
    let nextIndex = currentIndex;
    if (key === "ArrowRight") nextIndex = (currentIndex + 1) % tabs.length;
    if (key === "ArrowLeft")
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    if (key === "Home") nextIndex = 0;
    if (key === "End") nextIndex = tabs.length - 1;
    const nextTab = tabs[nextIndex];
    if (nextTab && controlledTab === undefined) {
      setLocalActiveTab(nextTab.id);
    }
    document.getElementById(`${tabsId}-tab-${nextTab?.id}`)?.focus();
  }

  const active = tabs.find((tab) => tab.id === activeTab) ?? tabs[0];
  return (
    <div className={className}>
      <div className="ui-tabs" role="tablist" aria-label={label}>
        {tabs.map((tab, index) => {
          return tab.href !== undefined ? (
            <Link
              className="ui-tab"
              id={`${tabsId}-tab-${tab.id}`}
              role="tab"
              key={tab.id}
              href={tab.href}
              aria-selected={tab.id === active?.id}
              aria-current={tab.id === active?.id ? "page" : undefined}
              tabIndex={tab.id === active?.id ? 0 : -1}
              onKeyDown={(event) => {
                if (
                  ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
                ) {
                  event.preventDefault();
                  moveFocus(index, event.key);
                }
              }}
            >
              {tab.label}
            </Link>
          ) : (
            <button
              type="button"
              className="ui-tab"
              id={`${tabsId}-tab-${tab.id}`}
              role="tab"
              key={tab.id}
              aria-selected={tab.id === active?.id}
              aria-controls={`${tabsId}-panel-${tab.id}`}
              tabIndex={tab.id === active?.id ? 0 : -1}
              onClick={() => setLocalActiveTab(tab.id)}
              onKeyDown={(event) => {
                if (
                  ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
                ) {
                  event.preventDefault();
                  moveFocus(index, event.key);
                }
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {!isRouteTabs && active && (
        <div
          role="tabpanel"
          id={`${tabsId}-panel-${active.id}`}
          aria-labelledby={`${tabsId}-tab-${active.id}`}
          tabIndex={0}
        >
          {active.content}
        </div>
      )}
    </div>
  );
}

export type PageHeaderProps = Readonly<{
  title: string;
  description?: string;
  actions?: ReactNode;
}>;

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <header className="ui-page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions}
    </header>
  );
}

export type AuthCardProps = Readonly<{
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}>;

export function AuthCard({
  title,
  description,
  children,
  footer,
}: AuthCardProps) {
  return (
    <M3Card className="ui-auth-card">
      <h1>{title}</h1>
      {description && <p>{description}</p>}
      {children}
      {footer && <footer>{footer}</footer>}
    </M3Card>
  );
}

export type CopyLinkFieldProps = Readonly<{
  label: string;
  value: string;
  copyLabel: string;
  copiedLabel: string;
  copyErrorLabel: string;
}>;

export function CopyLinkField({
  label,
  value,
  copyLabel,
  copiedLabel,
  copyErrorLabel,
}: CopyLinkFieldProps) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function copyValue() {
    if (!navigator.clipboard) {
      setCopied(false);
      setFailed(true);
      return;
    }

    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setFailed(false);
    } catch {
      setCopied(false);
      setFailed(true);
    }
  }

  return (
    <div className="ui-copy-link">
      <M3TextField label={label} value={value} readOnly />
      <M3Button
        type="button"
        variant="outlined"
        onClick={copyValue}
        leadingIcon={<Icon name="content_copy" />}
      >
        {copied ? copiedLabel : copyLabel}
      </M3Button>
      {failed && (
        <span className="ui-field__error" role="alert">
          {copyErrorLabel}
        </span>
      )}
    </div>
  );
}
