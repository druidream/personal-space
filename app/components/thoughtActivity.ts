import { escapeHtml } from '../lib/html.ts'
import {
  heatLevel,
  localDayKey,
  type ThoughtActivity,
  type ThoughtDayCount,
} from '../models/thoughtActivity.ts'

const monthFormat = new Intl.DateTimeFormat('en', { month: 'short' })
const dayFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })

export function thoughtActivityMarkup(
  activity: ThoughtActivity,
  selectedDay: string | null = null,
): string {
  const shown = activity.weeks.reduce(
    (sum, week) => sum + week.reduce((weekSum, day) => weekSum + day.count, 0),
    0,
  )
  const summary = `${shown} ${shown === 1 ? 'thought' : 'thoughts'} in the past year`

  return `
    <section class="thought-activity" aria-label="Activity">
      <div class="thought-activity-stats">
        ${stat(activity.currentStreak, 'Current streak')}
        ${stat(activity.longestStreak, 'Longest streak')}
        ${stat(activity.total, 'Total thoughts')}
      </div>
      <div class="thought-heatmap" role="group" aria-label="${escapeHtml(summary)}">
        <div class="thought-heatmap-months" aria-hidden="true">${monthLabels(activity.weeks)}</div>
        <div class="thought-heatmap-body">
          <div class="thought-heatmap-dow" aria-hidden="true">
            <span></span><span>M</span><span></span><span>W</span><span></span><span>F</span><span></span>
          </div>
          <div class="thought-heatmap-grid">
            ${activity.weeks.map((week) => week.map((day) => cell(day, selectedDay)).join('')).join('')}
          </div>
        </div>
        <div class="thought-heatmap-legend" aria-hidden="true">
          <span>Less</span>
          <span class="thought-heat thought-heat-0"></span>
          <span class="thought-heat thought-heat-1"></span>
          <span class="thought-heat thought-heat-2"></span>
          <span class="thought-heat thought-heat-3"></span>
          <span class="thought-heat thought-heat-4"></span>
          <span>More</span>
        </div>
      </div>
    </section>
  `
}

function stat(value: number, label: string): string {
  return `
    <p class="thought-activity-stat">
      <span class="thought-activity-value">${value}</span>
      <span class="eyebrow">${escapeHtml(label)}</span>
    </p>
  `
}

function monthLabels(weeks: ThoughtDayCount[][]): string {
  let labeled = false
  return weeks
    .map((week) => {
      const firstOfMonth = week.find((day) => day.date.getDate() === 1)
      const labelDay = firstOfMonth ?? (!labeled ? week[0] : undefined)
      if (!labelDay) {
        return '<span></span>'
      }
      labeled = true
      return `<span>${escapeHtml(monthFormat.format(labelDay.date))}</span>`
    })
    .join('')
}

function cell(day: ThoughtDayCount, selectedDay: string | null): string {
  const count = day.count
  const noun = count === 1 ? 'thought' : 'thoughts'
  const key = localDayKey(day.date)
  const label = `${dayFormat.format(day.date)}: ${count} ${noun}`
  const selected = key === selectedDay
  return `<button type="button" class="thought-heat thought-heat-${heatLevel(count)}${selected ? ' is-selected' : ''}" data-day="${key}" aria-pressed="${selected}" title="${escapeHtml(label)}"></button>`
}
