import type { View } from '../components/layout.ts'
import { errorMessage, escapeHtml } from '../lib/html.ts'
import { placeStars, type SkyStar } from '../models/constellation.ts'
import { THOUGHT_LANGUAGES, thoughtLanguageLabel } from '../models/thought.ts'
import { listThoughtWriting } from '../repositories/thoughtRepository.ts'
import { href } from '../router.ts'

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })

export async function renderConstellationPage(): Promise<View> {
  try {
    const rows = await listThoughtWriting()
    const stars = placeStars(
      rows.map((row) => ({
        id: row.id,
        body: row.body,
        versions: row.versions,
        createdAt: row.created_at,
      })),
    )

    return {
      title: 'Sky',
      html: `
        <div class="sky">
          <a class="sky-return" href="${href({ name: 'home', query: null, day: null })}">Timeline</a>
          ${
            stars.length === 0
              ? '<p class="sky-empty">Nothing written yet.</p>'
              : `<svg class="sky-field" role="group" aria-label="Each star is a thought">${starMarkup(stars)}</svg>
                 <aside class="sky-reading" data-sky-reading hidden>
                   <time class="sky-reading-when" data-sky-when></time>
                   <div data-sky-passages></div>
                 </aside>`
          }
        </div>
      `,
      bind(root) {
        document.body.classList.add('is-sky')
        const byId = new Map(stars.map((star) => [star.id, star]))
        const reading = root.querySelector<HTMLElement>('[data-sky-reading]')
        const when = root.querySelector<HTMLTimeElement>('[data-sky-when]')
        const passages = root.querySelector<HTMLElement>('[data-sky-passages]')
        let chosen: string | null = null

        const close = () => {
          chosen = null
          reading?.setAttribute('hidden', '')
          root.querySelectorAll('.sky-star.is-chosen').forEach((star) => {
            star.classList.remove('is-chosen')
          })
        }

        const open = (id: string) => {
          const star = byId.get(id)
          if (!star || !reading || !when || !passages) {
            return
          }
          chosen = id
          root.querySelectorAll('.sky-star').forEach((node) => {
            node.classList.toggle('is-chosen', node.getAttribute('data-id') === id)
          })
          when.textContent = skyDate(star.createdAt)
          when.dateTime = star.createdAt
          passages.replaceChildren()
          const versions = THOUGHT_LANGUAGES.flatMap((language) => {
            const text = star.versions[language.code]
            return text ? [{ label: thoughtLanguageLabel(language.code), text }] : []
          })
          passages.append(passage(versions.length > 0 ? 'Original' : null, star.body))
          for (const version of versions) {
            passages.append(passage(version.label, version.text))
          }
          reading.removeAttribute('hidden')
        }

        root.querySelectorAll<SVGGElement>('.sky-star').forEach((star) => {
          const id = star.dataset.id
          if (!id) {
            return
          }
          const show = () => {
            open(id)
            star.focus()
          }
          star.addEventListener('click', (event) => {
            event.stopPropagation()
            show()
          })
          star.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              show()
            }
          })
        })

        root.querySelector('.sky-field')?.addEventListener('click', () => {
          if (chosen) {
            close()
          }
        })

        root.addEventListener('keydown', (event) => {
          if (event.key === 'Escape') {
            close()
          }
        })
      },
    }
  } catch (error) {
    return {
      title: 'Sky',
      html: `
        <div class="sky">
          <a class="sky-return" href="${href({ name: 'home', query: null, day: null })}">Timeline</a>
          <p class="sky-empty">${escapeHtml(errorMessage(error))}</p>
        </div>
      `,
      bind() {
        document.body.classList.add('is-sky')
      },
    }
  }
}

function starMarkup(stars: SkyStar[]): string {
  const defs = `
    <defs>
      <radialGradient id="sky-halo-plain">
        <stop offset="0%" stop-color="#f6f1e6" stop-opacity="0.72" />
        <stop offset="38%" stop-color="#f6f1e6" stop-opacity="0.16" />
        <stop offset="100%" stop-color="#f6f1e6" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="sky-halo-language">
        <stop offset="0%" stop-color="#e4f0e7" stop-opacity="0.8" />
        <stop offset="36%" stop-color="#9bb5a4" stop-opacity="0.2" />
        <stop offset="100%" stop-color="#9bb5a4" stop-opacity="0" />
      </radialGradient>
    </defs>
  `
  const marks = stars
    .map((star) => {
      const kind = star.multilingual ? 'language' : 'plain'
      const when = skyDate(star.createdAt)
      const label = star.multilingual ? `${when}. Has language versions.` : `${when}. Original only.`
      const delay = `${(-star.phase * 9).toFixed(2)}s`
      const at = `cx="${(star.x * 100).toFixed(4)}%" cy="${(star.y * 100).toFixed(4)}%"`
      return `
        <g
          class="sky-star sky-star-${kind}"
          data-id="${escapeHtml(star.id)}"
          role="button"
          tabindex="0"
          aria-label="${escapeHtml(label)}"
        >
          <circle class="sky-halo" fill="url(#sky-halo-${kind})" style="animation-delay: ${delay}" ${at} r="${star.halo.toFixed(2)}" />
          <circle class="sky-core" ${at} r="${star.radius.toFixed(2)}" />
          <circle class="sky-ring" ${at} r="${(star.radius + 5).toFixed(2)}" />
        </g>
      `
    })
    .join('')
  return defs + marks
}

function passage(label: string | null, text: string): HTMLElement {
  const block = document.createElement('div')
  block.className = 'sky-passage'
  if (label) {
    const name = document.createElement('p')
    name.className = 'sky-passage-label'
    name.textContent = label
    block.append(name)
  }
  const body = document.createElement('p')
  body.className = 'sky-passage-text'
  body.textContent = text
  block.append(body)
  return block
}

function skyDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return dateFormat.format(date)
}
