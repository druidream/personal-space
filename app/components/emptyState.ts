import { escapeHtml } from '../lib/html.ts'

export function emptyState(options: {
  eyebrow: string
  title: string
  description: string
  actionHref?: string
  actionLabel?: string
}): string {
  const action =
    options.actionHref && options.actionLabel
      ? `<a class="button button-secondary" href="${options.actionHref}">${escapeHtml(options.actionLabel)}</a>`
      : ''

  return `
    <div class="empty-state">
      <span class="empty-mark" aria-hidden="true">✳</span>
      <span class="eyebrow">${escapeHtml(options.eyebrow)}</span>
      <h3>${escapeHtml(options.title)}</h3>
      <p>${escapeHtml(options.description)}</p>
      ${action}
    </div>
  `
}
