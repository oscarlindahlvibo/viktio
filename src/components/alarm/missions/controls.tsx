import styles from './missions.module.css';
import type { ButtonHTMLAttributes } from 'react';

export function MissionButton({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={className ? `${styles.primaryButton} ${className}` : styles.primaryButton} {...props} />;
}

export const fieldClass = styles.field;
export const secondaryClass = styles.secondary;
