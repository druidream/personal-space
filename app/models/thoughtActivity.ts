/** Weeks shown in the heatmap, ending today. Matches a GitHub-style year. */
export const THOUGHT_ACTIVITY_WEEKS = 52

export type ThoughtDayCount = {
  date: Date
  count: number
}

export type ThoughtActivity = {
  total: number
  currentStreak: number
  longestStreak: number
  weeks: ThoughtDayCount[][]
}

/**
 * Current streak counts back from today when today has a thought, otherwise
 * from yesterday. A day is a local calendar day, not a UTC date.
 */
export function summarizeThoughtActivity(
  createdAts: readonly string[],
  now: Date = new Date(),
): ThoughtActivity {
  const counts = new Map<string, number>()

  for (const iso of createdAts) {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) {
      continue
    }
    const key = localDayKey(date)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  const today = startOfLocalDay(now)
  const windowStart = addLocalDays(today, -(THOUGHT_ACTIVITY_WEEKS * 7 - 1))
  const gridStart = addLocalDays(windowStart, -windowStart.getDay())
  const weeks: ThoughtDayCount[][] = []

  for (let cursor = gridStart; cursor.getTime() <= today.getTime(); ) {
    const week: ThoughtDayCount[] = []
    for (let weekday = 0; weekday < 7 && cursor.getTime() <= today.getTime(); weekday += 1) {
      week.push({
        date: cursor,
        count: counts.get(localDayKey(cursor)) ?? 0,
      })
      cursor = addLocalDays(cursor, 1)
    }
    weeks.push(week)
  }

  return {
    total: [...counts.values()].reduce((sum, count) => sum + count, 0),
    currentStreak: currentStreak(counts, today),
    longestStreak: longestStreak(counts, today),
    weeks,
  }
}

export function heatLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) {
    return 0
  }
  if (count === 1) {
    return 1
  }
  if (count === 2) {
    return 2
  }
  if (count <= 4) {
    return 3
  }
  return 4
}

function currentStreak(counts: Map<string, number>, today: Date): number {
  const start = (counts.get(localDayKey(today)) ?? 0) > 0 ? today : addLocalDays(today, -1)
  if ((counts.get(localDayKey(start)) ?? 0) === 0) {
    return 0
  }

  let streak = 0
  for (
    let cursor = start;
    (counts.get(localDayKey(cursor)) ?? 0) > 0;
    cursor = addLocalDays(cursor, -1)
  ) {
    streak += 1
  }
  return streak
}

function longestStreak(counts: Map<string, number>, today: Date): number {
  const firstKey = [...counts.keys()].sort()[0]
  if (!firstKey) {
    return 0
  }

  let longest = 0
  let run = 0
  for (
    let cursor = dateFromKey(firstKey);
    cursor.getTime() <= today.getTime();
    cursor = addLocalDays(cursor, 1)
  ) {
    if ((counts.get(localDayKey(cursor)) ?? 0) > 0) {
      run += 1
      if (run > longest) {
        longest = run
      }
    } else {
      run = 0
    }
  }
  return longest
}

function startOfLocalDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate())
}

function addLocalDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export function localDayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function dateFromKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1)
}

const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/

/** A real local calendar day, or null when the text is not one. */
export function parseLocalDayKey(value: string): Date | null {
  const match = DAY_KEY.exec(value)
  if (!match) {
    return null
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }
  return date
}

/** Local midnight inclusive, next local midnight exclusive, as timestamps. */
export function localDayRange(key: string): { start: string; end: string } | null {
  const start = parseLocalDayKey(key)
  if (!start) {
    return null
  }
  return {
    start: start.toISOString(),
    end: addLocalDays(start, 1).toISOString(),
  }
}
