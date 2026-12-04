import type { Database } from '../types/database.types.ts'

export type Thought = Database['public']['Tables']['thoughts']['Row']
export type ThoughtInsert = Database['public']['Tables']['thoughts']['Insert']
export type ThoughtUpdate = Database['public']['Tables']['thoughts']['Update']

export const THOUGHT_LIST_LIMIT = 50

export const THOUGHT_LANGUAGES = [
  { code: 'zh', label: '中文' },
  { code: 'ja', label: '日本語' },
  { code: 'en', label: 'English' },
  { code: 'ko', label: '한국어' },
  { code: 'de', label: 'Deutsch' },
] as const

export type ThoughtLanguage = (typeof THOUGHT_LANGUAGES)[number]['code']
export type ThoughtVersions = Partial<Record<ThoughtLanguage, string>>

const LANGUAGE_CODES = new Set<string>(THOUGHT_LANGUAGES.map((language) => language.code))

export function isThoughtLanguage(value: string): value is ThoughtLanguage {
  return LANGUAGE_CODES.has(value)
}

export function parseThoughtVersions(value: unknown): ThoughtVersions {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {}
  }

  const versions: ThoughtVersions = {}
  for (const [key, body] of Object.entries(value)) {
    if (!isThoughtLanguage(key) || typeof body !== 'string') {
      continue
    }
    const trimmed = body.trim()
    if (trimmed) {
      versions[key] = trimmed
    }
  }
  return versions
}

export function thoughtLanguageLabel(code: ThoughtLanguage): string {
  return THOUGHT_LANGUAGES.find((language) => language.code === code)?.label ?? code
}

/** Empty string remembers the original text. Search chooses only when nothing is remembered. */
export function languageToShow(
  body: string,
  versions: ThoughtVersions,
  query: string | null,
  remembered: ThoughtLanguage | '' | undefined,
): ThoughtLanguage | null {
  if (remembered === '') {
    return null
  }
  if (remembered && versions[remembered]) {
    return remembered
  }

  const trimmed = query?.trim() ?? ''
  if (!trimmed || includesQuery(body, trimmed)) {
    return null
  }

  for (const language of THOUGHT_LANGUAGES) {
    const text = versions[language.code]
    if (text && includesQuery(text, trimmed)) {
      return language.code
    }
  }
  return null
}

function includesQuery(text: string, query: string): boolean {
  return text.toLocaleLowerCase('en').includes(query.toLocaleLowerCase('en'))
}
