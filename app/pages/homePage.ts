import { emptyState } from '../components/emptyState.ts'
import { thoughtActivityMarkup } from '../components/thoughtActivity.ts'
import { notice, type View } from '../components/layout.ts'
import { site } from '../content/site.ts'
import { errorMessage, escapeHtml } from '../lib/html.ts'
import { summarizeThoughtActivity } from '../models/thoughtActivity.ts'
import type { Thought } from '../models/thought.ts'
import {
  createThought,
  deleteThought,
  listRecentThoughts,
  listThoughtCreatedAts,
  searchThoughts,
  updateThought,
} from '../repositories/thoughtRepository.ts'
import { href, navigate } from '../router.ts'

function heroMarkup(actions = ''): string {
  return `
    <section class="hero-section">
      <div class="hero-copy">
        <span class="eyebrow">${escapeHtml(site.eyebrow)}</span>
        <h1>${escapeHtml(site.tagline)}</h1>
        <p>${escapeHtml(site.heroBody)}</p>
        ${actions}
      </div>
      <div class="hero-orbit" aria-hidden="true">
        <span class="orbit-ring orbit-ring-one"></span>
        <span class="orbit-ring orbit-ring-two"></span>
        <span class="orbit-dot"></span>
        <span class="orbit-label">${escapeHtml(site.established)}</span>
      </div>
    </section>
  `
}

function startOfLocalDay(value: Date): number {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime()
}

function dayLabel(iso: string): string {
  const date = new Date(iso)
  const day = startOfLocalDay(date)
  const today = startOfLocalDay(new Date())
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)

  if (day === today) {
    return 'Today'
  }
  if (day === startOfLocalDay(yesterday)) {
    return 'Yesterday'
  }

  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}

function timeLabel(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}

function thoughtMarkup(thought: Thought): string {
  return `
    <article class="thought" data-thought-id="${escapeHtml(thought.id)}">
      <p class="thought-body">${escapeHtml(thought.body)}</p>
      <form class="thought-edit" data-thought-edit hidden>
        <label>
          <span class="eyebrow">Edit</span>
          <textarea name="body" rows="5">${escapeHtml(thought.body)}</textarea>
        </label>
        <p class="thought-status" data-edit-status></p>
        <div class="thought-edit-actions">
          <button class="button" type="submit">Save</button>
          <button class="button button-ghost" type="button" data-cancel-edit>Cancel</button>
        </div>
      </form>
      <div class="thought-meta">
        <time datetime="${escapeHtml(thought.created_at)}">${escapeHtml(timeLabel(thought.created_at))}</time>
        <button type="button" data-edit>Edit</button>
        <button type="button" data-delete>Delete</button>
      </div>
    </article>
  `
}

function thoughtList(thoughts: Thought[]): string {
  const groups: { label: string; items: Thought[] }[] = []

  for (const thought of thoughts) {
    const label = dayLabel(thought.created_at)
    const current = groups[groups.length - 1]
    if (current?.label === label) {
      current.items.push(thought)
    } else {
      groups.push({ label, items: [thought] })
    }
  }

  return groups
    .map(
      (group) => `
        <section class="thought-day">
          <h2 class="thought-day-label">${escapeHtml(group.label)}</h2>
          ${group.items.map((thought) => thoughtMarkup(thought)).join('')}
        </section>
      `,
    )
    .join('')
}

function reloadPage(): void {
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

function showStatus(element: Element | null, message: string): void {
  if (!(element instanceof HTMLElement)) {
    return
  }
  element.textContent = message
}

export async function renderHomePage(
  isSignedIn: boolean,
  query: string | null,
): Promise<View> {
  if (!isSignedIn) {
    const intro = site.introduction
      .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
      .join('')

    return {
      title: site.title,
      html: `
        <div class="page-container home-page">
          ${heroMarkup(`
            <div class="hero-actions">
              ${intro}
              <a class="button" href="${href({ name: 'sign-in', next: '/' })}">Sign in</a>
            </div>
          `)}
        </div>
      `,
    }
  }

  const searchValue = query ?? ''

  try {
    const [thoughts, createdAts] = await Promise.all([
      query ? searchThoughts(query) : listRecentThoughts(),
      listThoughtCreatedAts(),
    ])
    const activity = thoughtActivityMarkup(summarizeThoughtActivity(createdAts))

    const results =
      thoughts.length > 0
        ? thoughtList(thoughts)
        : query
          ? emptyState({
              eyebrow: 'Search',
              title: 'Nothing matches.',
              description: 'Try a different word from the thought itself.',
            })
          : emptyState({
              eyebrow: 'A blank page',
              title: 'Nothing written yet.',
              description: 'The next thought you keep will show up here.',
            })

    return {
      title: site.title,
      html: `
        <div class="page-container thought-page">
          <form class="thought-search" data-thought-search>
            <label>
              <span class="eyebrow">Search</span>
              <input
                type="search"
                name="q"
                value="${escapeHtml(searchValue)}"
                placeholder="Find a thought"
                autocomplete="off"
              />
            </label>
          </form>
          <form class="thought-compose" data-thought-compose>
            <label>
              <span class="eyebrow">A thought</span>
              <textarea name="body" rows="5" placeholder="Write it down."></textarea>
            </label>
            <p class="thought-status" data-compose-status></p>
            <div class="thought-compose-actions">
              <button class="button" type="submit">Save</button>
            </div>
          </form>
          ${activity}
          <div class="thought-list">${results}</div>
        </div>
      `,
      bind(root) {
        const searchForm = root.querySelector<HTMLFormElement>('[data-thought-search]')
        searchForm?.addEventListener('submit', (event) => {
          event.preventDefault()
          const data = new FormData(searchForm)
          const nextQuery = String(data.get('q') ?? '').trim()
          navigate({ name: 'home', query: nextQuery || null })
        })

        const composeForm = root.querySelector<HTMLFormElement>('[data-thought-compose]')
        const composeStatus = root.querySelector('[data-compose-status]')
        const composeBody = composeForm?.querySelector<HTMLTextAreaElement>('textarea')

        composeBody?.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault()
            composeForm?.requestSubmit()
          }
        })

        composeForm?.addEventListener('submit', (event) => {
          event.preventDefault()
          if (!composeForm || !composeBody) {
            return
          }

          const body = composeBody.value
          if (!body.trim()) {
            showStatus(composeStatus, 'Write something first.')
            return
          }

          const submit = composeForm.querySelector<HTMLButtonElement>('button[type="submit"]')
          if (submit) {
            submit.disabled = true
          }
          showStatus(composeStatus, '')

          void createThought(body)
            .then(() => {
              reloadPage()
            })
            .catch((error: unknown) => {
              showStatus(composeStatus, errorMessage(error))
              if (submit) {
                submit.disabled = false
              }
            })
        })

        root.querySelectorAll<HTMLElement>('[data-thought-id]').forEach((article) => {
          const id = article.dataset.thoughtId
          if (!id) {
            return
          }

          const body = article.querySelector<HTMLElement>('.thought-body')
          const meta = article.querySelector<HTMLElement>('.thought-meta')
          const editForm = article.querySelector<HTMLFormElement>('[data-thought-edit]')
          const editStatus = article.querySelector('[data-edit-status]')
          const editBody = editForm?.querySelector<HTMLTextAreaElement>('textarea')

          const setEditing = (editing: boolean) => {
            body?.toggleAttribute('hidden', editing)
            meta?.toggleAttribute('hidden', editing)
            editForm?.toggleAttribute('hidden', !editing)
            if (editing) {
              editBody?.focus()
            }
          }

          article.querySelector('[data-edit]')?.addEventListener('click', () => {
            setEditing(true)
          })

          article.querySelector('[data-cancel-edit]')?.addEventListener('click', () => {
            if (editBody && body) {
              editBody.value = body.textContent ?? ''
            }
            showStatus(editStatus, '')
            setEditing(false)
          })

          editBody?.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              editForm?.requestSubmit()
            }
          })

          editForm?.addEventListener('submit', (event) => {
            event.preventDefault()
            if (!editBody) {
              return
            }
            if (!editBody.value.trim()) {
              showStatus(editStatus, 'Write something first.')
              return
            }

            const submit = editForm.querySelector<HTMLButtonElement>('button[type="submit"]')
            if (submit) {
              submit.disabled = true
            }

            void updateThought(id, editBody.value)
              .then(() => {
                reloadPage()
              })
              .catch((error: unknown) => {
                showStatus(editStatus, errorMessage(error))
                if (submit) {
                  submit.disabled = false
                }
              })
          })

          article.querySelector('[data-delete]')?.addEventListener('click', () => {
            if (!window.confirm('Delete this thought?')) {
              return
            }

            void deleteThought(id)
              .then(() => {
                reloadPage()
              })
              .catch((error: unknown) => {
                showStatus(composeStatus, errorMessage(error))
              })
          })
        })
      },
    }
  } catch (error) {
    return {
      title: site.title,
      html: `
        <div class="page-container thought-page">
          ${notice(errorMessage(error), 'error')}
        </div>
      `,
    }
  }
}
