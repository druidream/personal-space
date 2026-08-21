type EmptyStateProps = {
  eyebrow: string;
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
};

export function EmptyState({
  eyebrow,
  title,
  description,
  actionHref,
  actionLabel,
}: EmptyStateProps) {
  return (
    <div className="empty-state">
      <span className="empty-mark">✳</span>
      <span className="eyebrow">{eyebrow}</span>
      <h3>{title}</h3>
      <p>{description}</p>
      {actionHref && actionLabel && (
        <a className="button button-secondary" href={actionHref}>
          {actionLabel}
        </a>
      )}
    </div>
  );
}