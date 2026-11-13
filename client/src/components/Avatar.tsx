import { initials } from '../lib/format';

const COLORS = ['#0f766e', '#1d4ed8', '#7c3aed', '#b45309', '#be123c', '#0369a1'];

interface AvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg';
}

export function Avatar({ name, size = 'md' }: AvatarProps) {
  const index = name
    .split('')
    .reduce((total, char) => total + char.charCodeAt(0), 0);
  const color = COLORS[index % COLORS.length];

  return (
    <span
      className={`avatar avatar-${size}`}
      style={{ backgroundColor: `${color}14`, color }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
