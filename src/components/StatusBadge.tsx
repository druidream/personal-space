import type { BookStatus } from '../models/book';

type StatusBadgeProps = {
  status: BookStatus;
  compact?: boolean;
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  return (
    <span className={`status-badge status-${status.toLowerCase().replace(/ /g, '-')}${compact ? ' status-compact' : ''}`}>
      <span className="status-dot" />
      {status}
    </span>
  );
}