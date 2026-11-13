import type { IconName } from './Icon';
import { Icon } from './Icon';

type StatTone = 'teal' | 'blue' | 'amber' | 'red' | 'violet';

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon: IconName;
  tone?: StatTone;
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'teal',
}: StatCardProps) {
  return (
    <article className={`stat-card stat-${tone}`}>
      <div className="stat-top">
        <span className="stat-icon">
          <Icon name={icon} size={20} />
        </span>
        <span className="stat-label">{label}</span>
      </div>
      <strong className="stat-value">{value}</strong>
      {hint ? <span className="stat-hint">{hint}</span> : null}
    </article>
  );
}
