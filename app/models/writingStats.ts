import {
  THOUGHT_LANGUAGES,
  parseThoughtVersions,
  type ThoughtLanguage,
} from './thought.ts'

/** Recent weeks on the writing page. The heatmap already covers the year in days. */
export const WRITING_TREND_WEEKS = 12

export type WritingSource = {
  body: string
  versions: unknown
  createdAt: string
}

export type LanguageWriting = {
  code: ThoughtLanguage
  label: string
  versions: number
  characters: number
}

export type WritingWeek = {
  start: Date
  originalCharacters: number
  versionCharacters: number
}

export type WritingStatistics = {
  thoughts: number
  multilingual: number
  versionCount: number
  originalCharacters: number
  versionCharacters: number
  languages: LanguageWriting[]
  weeks: WritingWeek[]
}

/** Unicode characters, including spaces. The original text is not treated as a language. */
export function characterCount(text: string): number {
  return Array.from(text).length
}

export function multilingualPercent(thoughts: number, multilingual: number): number {
  if (thoughts <= 0) {
    return 0
  }
  return Math.round((multilingual / thoughts) * 100)
}

export function summarizeWriting(
  rows: readonly WritingSource[],
  now: Date = new Date(),
): WritingStatistics {
  const languages = new Map<ThoughtLanguage, LanguageWriting>(
    THOUGHT_LANGUAGES.map((language) => [
      language.code,
      { code: language.code, label: language.label, versions: 0, characters: 0 },
    ]),
  )
  const weeks = recentWeeks(now)
  const firstWeek = localDayNumber(weeks[0]?.start ?? startOfLocalWeek(now))

  let thoughts = 0
  let multilingual = 0
  let versionCount = 0
  let originalCharacters = 0
  let versionCharacters = 0

  for (const row of rows) {
    if (typeof row.body !== 'string') {
      continue
    }
    thoughts += 1
    const original = characterCount(row.body)
    originalCharacters += original

    const versions = parseThoughtVersions(row.versions)
    const codes = THOUGHT_LANGUAGES.map((language) => language.code).filter(
      (code) => versions[code],
    )
    let versionChars = 0
    if (codes.length > 0) {
      multilingual += 1
    }
    for (const code of codes) {
      const text = versions[code] ?? ''
      const characters = characterCount(text)
      const language = languages.get(code)
      if (!language) {
        continue
      }
      language.versions += 1
      language.characters += characters
      versionCount += 1
      versionChars += characters
      versionCharacters += characters
    }

    const created = new Date(row.createdAt)
    if (Number.isNaN(created.getTime())) {
      continue
    }
    const index = Math.round((localDayNumber(startOfLocalWeek(created)) - firstWeek) / 7)
    const week = weeks[index]
    if (!week) {
      continue
    }
    week.originalCharacters += original
    week.versionCharacters += versionChars
  }

  return {
    thoughts,
    multilingual,
    versionCount,
    originalCharacters,
    versionCharacters,
    languages: [...languages.values()].filter((language) => language.versions > 0),
    weeks,
  }
}

function recentWeeks(now: Date): WritingWeek[] {
  const thisWeek = startOfLocalWeek(now)
  const first = addLocalDays(thisWeek, -(WRITING_TREND_WEEKS - 1) * 7)
  return Array.from({ length: WRITING_TREND_WEEKS }, (_, index) => ({
    start: addLocalDays(first, index * 7),
    originalCharacters: 0,
    versionCharacters: 0,
  }))
}

function startOfLocalWeek(date: Date): Date {
  const day = startOfLocalDay(date)
  return addLocalDays(day, -day.getDay())
}

function startOfLocalDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate())
}

function addLocalDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

/** Local calendar day as a UTC day number, so week math ignores DST. */
function localDayNumber(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000
}
