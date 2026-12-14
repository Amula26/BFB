import type { ReactNode } from 'react';
import styles from './FormField.module.css';

interface FormFieldProps {
  id: string;
  label: string;
  optional?: boolean;
  optionalTag?: string;
  helpText?: string;
  error?: string;
  children: (controlProps: {
    id: string;
    className: string;
    'aria-invalid': boolean;
    'aria-describedby': string | undefined;
  }) => ReactNode;
  isTextarea?: boolean;
}

export function FormField({
  id,
  label,
  optional = false,
  optionalTag = '(optional)',
  helpText,
  error,
  children,
  isTextarea = false,
}: FormFieldProps) {
  const helpId = helpText ? `${id}-help` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, helpId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
        {optional ? <span className={styles.optionalTag}> {optionalTag}</span> : null}
      </label>
      {children({
        id,
        className: [styles.control, isTextarea ? styles.textarea : ''].filter(Boolean).join(' '),
        'aria-invalid': Boolean(error),
        'aria-describedby': describedBy,
      })}
      {error ? (
        <span id={errorId} className={styles.error} role="alert">
          {error}
        </span>
      ) : null}
      {helpText ? (
        <span id={helpId} className={styles.help}>
          {helpText}
        </span>
      ) : null}
    </div>
  );
}
