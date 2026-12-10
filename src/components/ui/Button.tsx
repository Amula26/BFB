import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet';

interface BaseProps {
  variant?: ButtonVariant;
  fullWidth?: boolean;
  children: ReactNode;
  className?: string;
}

type ActionButtonProps = BaseProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    to?: undefined;
  };

type RouterLinkButtonProps = BaseProps &
  Omit<LinkProps, 'className'> & {
    to: string;
  };

export function Button({
  variant = 'primary',
  fullWidth = false,
  className = '',
  children,
  ...rest
}: ActionButtonProps | RouterLinkButtonProps) {
  const classes = [styles.btn, styles[variant], fullWidth ? styles.btnFull : '', className]
    .filter(Boolean)
    .join(' ');

  if ('to' in rest && rest.to !== undefined) {
    const { to, ...linkProps } = rest as RouterLinkButtonProps;
    return (
      <Link to={to} className={classes} {...linkProps}>
        {children}
      </Link>
    );
  }

  const buttonProps = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button type={buttonProps.type ?? 'button'} className={classes} {...buttonProps}>
      {children}
    </button>
  );
}
