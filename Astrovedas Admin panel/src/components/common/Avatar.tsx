import { cx, initial } from '../../utils/format';
import styles from './Avatar.module.css';

interface AvatarProps {
  name: string;
  letter?: string;
  size?: number;
  square?: boolean;
  className?: string;
}

export function Avatar({ name, letter, size = 32, square, className }: AvatarProps) {
  return (
    <span
      className={cx(styles.avatar, square && styles.square, className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
      aria-hidden
      title={name}
    >
      {letter ?? initial(name)}
    </span>
  );
}
