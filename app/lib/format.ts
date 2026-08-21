export function formatDate(isoDate: string | null): string {
  if (!isoDate) {
    return '—'
  }

  const [year, month, day] = isoDate.split('-').map(Number)
  if (!year || !month || !day) {
    return isoDate
  }

  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
    new Date(year, month - 1, day),
  )
}

export function formatRating(rating: number | null): string {
  if (rating == null) {
    return 'Not rated'
  }

  return `${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}`
}
