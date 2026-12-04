import { emptyState } from '../components/emptyState.ts'
import { notice, pageIntro, type View } from '../components/layout.ts'
import { errorMessage, escapeHtml } from '../lib/html.ts'
import {
  WRITING_TREND_WEEKS,
  multilingualPercent,
  summarizeWriting,
  type WritingStatistics,
  type WritingWeek,
} from '../models/writingStats.ts'
import { listThoughtWriting } from '../repositories/thoughtRepository.ts'

const numberFormat = new Intl.NumberFormat('en')
const weekFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' })
const monthFormat = new Intl.DateTimeFormat('en', { month: 'short' })

export async function renderWritingPage(): Promise<View> {
  try {
    const rows = await listThoughtWriting()
    const stats = summarizeWriting(
      rows.map((row) => ({
        body: row.body,
        versions: row.versions,
        createdAt: row.created_at,
      })),
    )

    return {
      title: 'Writing',
      html: `
        <div class="page-container writing-page">
          ${pageIntro({
            eyebrow: 'Writing',
            title: 'So far',
            description:
              'Characters in the original text, and in each language version beside it.',
          })}
          ${stats.thoughts === 0 ? emptyWriting() : writingMarkup(stats)}
        </div>
      `,
    }
  } catch (error) {
    return {
      title: 'Writing',
      html: `
        <div class="page-container writing-page">
          ${pageIntro({ eyebrow: 'Writing', title: 'So far' })}
          ${notice(errorMessage(error), 'error')}
        </div>
      `,
    }
  }
}

function emptyWriting(): string {
  return emptyState({
    eyebrow: 'A blank page',
    title: 'Nothing written yet.',
    description: 'Characters and language versions will gather here.',
  })
}

function writingMarkup(stats: WritingStatistics): string {
  const characters = stats.originalCharacters + stats.versionCharacters
  const share = multilingualPercent(stats.thoughts, stats.multilingual)
  const widest = Math.max(
    stats.originalCharacters,
    ...stats.languages.map((language) => language.characters),
    1,
  )

  return `
    <section class="writing-totals" aria-label="Writing totals">
      ${total(characters, 'Characters')}
      ${total(stats.versionCount, 'Language versions')}
      ${total(share, 'Multilingual', '%')}
    </section>
    <section class="writing-languages" aria-label="Characters by text">
      <h2>Original and languages</h2>
      ${languageRow('Original', stats.originalCharacters, widest)}
      ${stats.languages
        .map((language) => languageRow(language.label, language.characters, widest))
        .join('')}
    </section>
    <section class="writing-trend" aria-label="Characters over recent weeks">
      <h2>Recent weeks</h2>
      <p class="writing-legend">
        <span><i class="writing-swatch writing-swatch-original" aria-hidden="true"></i> Original</span>
        <span><i class="writing-swatch writing-swatch-versions" aria-hidden="true"></i> Language versions</span>
      </p>
      <div class="writing-weeks">${stats.weeks.map((week) => weekColumn(week, stats.weeks)).join('')}</div>
      <div class="writing-week-months" aria-hidden="true">${monthLabels(stats.weeks)}</div>
      <p class="writing-note">Characters on thoughts from each of the last ${WRITING_TREND_WEEKS} weeks.</p>
    </section>
  `
}

function total(value: number, label: string, suffix = ''): string {
  return `
    <p class="writing-total">
      <span class="writing-total-value">${numberFormat.format(value)}${suffix}</span>
      <span class="writing-total-label">${escapeHtml(label)}</span>
    </p>
  `
}

function languageRow(label: string, characters: number, widest: number): string {
  const width = characters === 0 ? 0 : Math.max(2, Math.round((characters / widest) * 100))
  return `
    <div class="writing-language">
      <span class="writing-language-name">${escapeHtml(label)}</span>
      <span class="writing-language-track" aria-hidden="true">
        <span class="writing-language-fill" style="width: ${width}%"></span>
      </span>
      <span class="writing-language-count">${numberFormat.format(characters)}</span>
    </div>
  `
}

function weekColumn(week: WritingWeek, weeks: WritingWeek[]): string {
  const max = Math.max(...weeks.map((item) => item.originalCharacters + item.versionCharacters), 0)
  const original = barShare(week.originalCharacters, max)
  const versions = barShare(week.versionCharacters, max)
  const total = week.originalCharacters + week.versionCharacters
  const noun = total === 1 ? 'character' : 'characters'
  const label = `Week of ${weekFormat.format(week.start)}: ${numberFormat.format(total)} ${noun}`
  return `
    <div
      class="writing-week"
      style="--original: ${original}%; --versions: ${versions}%"
      title="${escapeHtml(label)}"
    >
      <span class="writing-week-fill"></span>
    </div>
  `
}

function barShare(part: number, max: number): number {
  if (part <= 0 || max <= 0) {
    return 0
  }
  return Math.max(4, Math.round((part / max) * 100))
}

function monthLabels(weeks: WritingWeek[]): string {
  let previous = ''
  return weeks
    .map((week) => {
      const month = monthFormat.format(week.start)
      if (month === previous) {
        return '<span></span>'
      }
      previous = month
      return `<span>${escapeHtml(month)}</span>`
    })
    .join('')
}
