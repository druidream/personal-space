import { emptyState } from '../components/emptyState.ts'
import { thoughtActivityMarkup } from '../components/thoughtActivity.ts'
import {
  bindThoughtConnections,
  linksUnavailable,
  thoughtLinksMarkup,
  type ThoughtConnectionView,
} from '../components/thoughtConnections.ts'
import { notice, type View } from '../components/layout.ts'
import { site } from '../content/site.ts'
import { errorMessage, escapeHtml } from '../lib/html.ts'
import { setWritingGuard } from '../lib/writingGuard.ts'
import { parseLocalDayKey, summarizeThoughtActivity } from '../models/thoughtActivity.ts'
import { writingCountLabel } from '../models/writingCount.ts'
import {
  THOUGHT_REVIEW_MODES,
  chatGptHref,
  isThoughtReviewMode,
  thoughtReviewPrompt,
  type ThoughtReviewMode,
} from '../models/thoughtReview.ts'
import {
  THOUGHT_LANGUAGES,
  isThoughtLanguage,
  languageToShow,
  parseThoughtVersions,
  thoughtLanguageLabel,
  type Thought,
  type ThoughtLanguage,
  type ThoughtVersions,
} from '../models/thought.ts'
import { listThoughtLinks } from '../repositories/thoughtLinkRepository.ts'
import {
  createThought,
  deleteThought,
  listRecentThoughts,
  listThoughtCreatedAts,
  listThoughtsByIds,
  listThoughtsOnLocalDay,
  searchThoughts,
  updateThought,
  updateThoughtVersions,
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

const rememberedLanguage = new Map<string, ThoughtLanguage | ''>()
const thoughtCopies = new Map<string, { body: string; versions: ThoughtVersions }>()

type WritingDraft = {
  mode: 'compose' | 'edit' | 'add'
  thoughtId: string | null
  language: string | null
  text: string
  baseline: string
  focused: boolean
}

let writingDraft: WritingDraft | null = null

function clearWritingDraft(): void {
  writingDraft = null
  document.body.classList.remove('is-writing')
}

function thoughtMarkup(
  thought: Thought,
  query: string | null,
  connections: ThoughtConnectionView[] | null,
): string {
  const versions = parseThoughtVersions(thought.versions)
  thoughtCopies.set(thought.id, { body: thought.body, versions })
  const visible = languageToShow(thought.body, versions, query, rememberedLanguage.get(thought.id))
  const text = visible ? (versions[visible] ?? thought.body) : thought.body
  const written = THOUGHT_LANGUAGES.filter((language) => versions[language.code])
  const canAdd = written.length < THOUGHT_LANGUAGES.length

  const languageButtons = written
    .map(
      (language) => `
        <button type="button" data-show-language="${language.code}" aria-pressed="${visible === language.code}">
          ${escapeHtml(language.label)}
        </button>
      `,
    )
    .join('')

  const options = THOUGHT_LANGUAGES.filter((language) => !versions[language.code])
    .map(
      (language) =>
        `<option value="${language.code}">${escapeHtml(language.label)}</option>`,
    )
    .join('')

  return `
    <article class="thought" data-thought-id="${escapeHtml(thought.id)}" data-visible-language="${visible ?? ''}">
      <div class="thought-languages" data-language-count="${written.length}"${written.length === 0 ? ' hidden' : ''}>
        <button type="button" data-show-language="" aria-pressed="${visible ? 'false' : 'true'}">Original</button>
        ${languageButtons}
        <button type="button" data-add-language${canAdd ? '' : ' hidden'}>Add language</button>
      </div>
      <p class="thought-body">${escapeHtml(text)}</p>
      <form class="thought-edit" data-thought-edit hidden>
        <label>
          <span class="eyebrow">Edit</span>
          <textarea name="body" rows="5">${escapeHtml(text)}</textarea>
        </label>
        <p class="thought-status" data-edit-status></p>
        <div class="thought-edit-actions">
          <button class="button" type="submit">Save</button>
          <button class="button button-ghost" type="button" data-cancel-edit>Cancel</button>
          <button class="button button-ghost" type="button" data-focus>Focus</button>
        </div>
      </form>
      <form class="thought-language-add" data-thought-language-add hidden>
        <label>
          <span class="eyebrow">Language</span>
          <select name="language">${options}</select>
        </label>
        <label>
          <span class="eyebrow">Version</span>
          <textarea name="body" rows="5"></textarea>
        </label>
        <p class="thought-status" data-add-status></p>
        <div class="thought-edit-actions">
          <button class="button" type="submit">Save</button>
          <button class="button button-ghost" type="button" data-cancel-add>Cancel</button>
          <button class="button button-ghost" type="button" data-focus>Focus</button>
        </div>
        </form>
      ${connections ? thoughtLinksMarkup(connections) : ''}
      <div class="thought-meta">
        <time datetime="${escapeHtml(thought.created_at)}">${escapeHtml(timeLabel(thought.created_at))}</time>
        <button type="button" data-edit>Edit</button>
        <button type="button" data-review aria-expanded="false">Review</button>
        <button type="button" data-remove-language${visible ? '' : ' hidden'}>Remove language</button>
        <button type="button" data-add-language${written.length === 0 && canAdd ? '' : ' hidden'}>Add language</button>
        <button type="button" data-delete>Delete</button>
      </div>
      <div class="thought-review" data-thought-review hidden>
        <div class="thought-review-modes">
          ${THOUGHT_REVIEW_MODES.map(
            (mode) =>
              `<button type="button" data-review-mode="${mode.id}" aria-pressed="false">${escapeHtml(mode.label)}</button>`,
          ).join('')}
        </div>
        <pre class="thought-review-prompt" data-review-prompt hidden></pre>
        <div class="thought-review-actions" data-review-actions hidden>
          <button type="button" data-review-copy>Copy</button>
          <a data-review-open href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT</a>
        </div>
        <p class="thought-review-note" data-review-status></p>
      </div>
    </article>
  `
}

function thoughtList(
  thoughts: Thought[],
  query: string | null,
  showDayLabels = true,
  connections: Map<string, ThoughtConnectionView[]> | null = null,
): string {
  const markup = (thought: Thought) =>
    thoughtMarkup(
      thought,
      query,
      connections ? (connections.get(thought.id) ?? []) : null,
    )

  if (!showDayLabels) {
    return thoughts.map((thought) => markup(thought)).join('')
  }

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
          ${group.items.map((thought) => markup(thought)).join('')}
        </section>
      `,
    )
    .join('')
}

function reloadPage(): void {
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

async function loadConnections(
  thoughts: Thought[],
): Promise<Map<string, ThoughtConnectionView[]> | null> {
  if (thoughts.length === 0) {
    return new Map()
  }

  try {
    const links = await listThoughtLinks(thoughts.map((thought) => thought.id))
    const known = new Map<string, Pick<Thought, 'id' | 'body' | 'versions' | 'created_at'>>(
      thoughts.map((thought) => [thought.id, thought]),
    )
    const missing = new Set<string>()
    for (const link of links) {
      if (!known.has(link.thought_a)) {
        missing.add(link.thought_a)
      }
      if (!known.has(link.thought_b)) {
        missing.add(link.thought_b)
      }
    }
    if (missing.size > 0) {
      for (const thought of await listThoughtsByIds([...missing])) {
        known.set(thought.id, thought)
      }
    }

    const byThought = new Map<string, ThoughtConnectionView[]>(
      thoughts.map((thought) => [thought.id, []]),
    )
    for (const link of links) {
      for (const id of [link.thought_a, link.thought_b]) {
        const views = byThought.get(id)
        if (!views) {
          continue
        }
        const otherId = id === link.thought_a ? link.thought_b : link.thought_a
        const other = known.get(otherId)
        if (!other) {
          continue
        }
        views.push({
          id: other.id,
          body: other.body,
          versions: parseThoughtVersions(other.versions),
          createdAt: other.created_at,
          timeLabel: timeLabel(other.created_at),
          linkedAt: link.created_at,
        })
      }
    }
    for (const views of byThought.values()) {
      views.sort((left, right) => right.linkedAt.localeCompare(left.linkedAt) || left.id.localeCompare(right.id))
    }
    return byThought
  } catch (error) {
    if (linksUnavailable(error)) {
      return null
    }
    throw error
  }
}

function showStatus(element: Element | null, message: string): void {
  if (!(element instanceof HTMLElement)) {
    return
  }
  element.textContent = message
}

function daySelection(day: string, count: number): string {
  const noun = count === 1 ? 'thought' : 'thoughts'
  const label = dayLabel(new Date(`${day}T12:00:00`).toISOString())
  return `
    <div class="thought-day-nav">
      <div>
        <h2 class="thought-day-label">${escapeHtml(label)}</h2>
        <p class="thought-day-count">${count} ${noun}</p>
      </div>
      <a href="${href({ name: 'home', query: null, day: null })}">Timeline</a>
    </div>
  `
}

export async function renderHomePage(
  isSignedIn: boolean,
  query: string | null,
  day: string | null,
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

  const selectedDay = day && parseLocalDayKey(day) ? day : null
  const searchValue = selectedDay ? '' : (query ?? '')

  try {
    const [thoughts, createdAts] = await Promise.all([
      selectedDay
        ? listThoughtsOnLocalDay(selectedDay)
        : query
          ? searchThoughts(query)
          : listRecentThoughts(),
      listThoughtCreatedAts(),
    ])
    const connections = await loadConnections(thoughts)
    const activity = thoughtActivityMarkup(
      summarizeThoughtActivity(createdAts),
      selectedDay,
    )

    const results = selectedDay
      ? `${daySelection(selectedDay, thoughts.length)}${
          thoughts.length > 0
            ? thoughtList(thoughts, null, false, connections)
            : emptyState({
                eyebrow: 'That day',
                title: 'Nothing written.',
                description: 'The timeline shows the latest thoughts.',
              })
        }`
      : thoughts.length > 0
        ? thoughtList(thoughts, query, true, connections)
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
              <button class="button button-ghost" type="button" data-focus>Focus</button>
            </div>
          </form>
          <section class="thought-focus" data-thought-focus hidden>
            <div class="thought-focus-bar">
              <p class="thought-focus-context" data-focus-context>A thought</p>
              <p class="thought-focus-count" data-focus-count>0 words</p>
            </div>
            <textarea data-focus-body rows="16" placeholder="Write it down." aria-label="Focus writing"></textarea>
            <p class="thought-status" data-focus-status></p>
            <div class="thought-focus-actions">
              <button class="button" type="button" data-focus-save>Save</button>
              <button class="button button-ghost" type="button" data-focus-quick>Quick</button>
            </div>
          </section>
          ${activity}
          <p class="thought-writing-entry">
            <a href="${href({ name: 'writing' })}">Writing</a>
            <a href="${href({ name: 'sky' })}">Sky</a>
          </p>
          <div class="thought-list">${results}</div>
        </div>
      `,
      bind(root) {
        bindThoughtConnections(root, reloadPage)
        const searchForm = root.querySelector<HTMLFormElement>('[data-thought-search]')
        searchForm?.addEventListener('submit', (event) => {
          event.preventDefault()
          const data = new FormData(searchForm)
          const nextQuery = String(data.get('q') ?? '').trim()
          navigate({ name: 'home', query: nextQuery || null, day: null })
        })

        const composeForm = root.querySelector<HTMLFormElement>('[data-thought-compose]')
        const composeStatus = root.querySelector('[data-compose-status]')
        const composeBody = composeForm?.querySelector<HTMLTextAreaElement>('textarea')
        const focusPanel = root.querySelector<HTMLElement>('[data-thought-focus]')
        const focusBody = root.querySelector<HTMLTextAreaElement>('[data-focus-body]')
        const focusContext = root.querySelector<HTMLElement>('[data-focus-context]')
        const focusCount = root.querySelector<HTMLElement>('[data-focus-count]')
        const focusStatus = root.querySelector('[data-focus-status]')
        const focusSave = root.querySelector<HTMLButtonElement>('[data-focus-save]')
        let focusSource: HTMLTextAreaElement | null = null
        let savingFocus = false

        setWritingGuard(
          () => writingDraft !== null && writingDraft.text !== writingDraft.baseline,
          clearWritingDraft,
          () => {
            if (writingDraft && writingDraft.text === writingDraft.baseline) {
              clearWritingDraft()
            }
          },
        )

        const updateCount = () => {
          if (focusCount && focusBody) {
            focusCount.textContent = writingCountLabel(focusBody.value)
          }
        }

        const showFocus = (source: HTMLTextAreaElement, context: string) => {
          if (!focusPanel || !focusBody) {
            return
          }
          focusSource = source
          focusBody.value = source.value
          if (focusContext) {
            focusContext.textContent = context
          }
          updateCount()
          showStatus(focusStatus, '')
          focusPanel.hidden = false
          document.body.classList.add('is-writing')
          if (writingDraft) {
            writingDraft.focused = true
            writingDraft.text = source.value
          }
          focusBody.focus()
          const end = focusBody.value.length
          focusBody.setSelectionRange(end, end)
        }

        const closeFocus = () => {
          if (!focusBody || savingFocus) {
            return
          }
          if (writingDraft) {
            writingDraft.focused = false
            writingDraft.text = focusBody.value
          }
          if (focusSource) {
            focusSource.value = focusBody.value
          }
          if (focusPanel) {
            focusPanel.hidden = true
          }
          document.body.classList.remove('is-writing')
          focusSource?.focus()
        }

        const writingContext = (
          mode: WritingDraft['mode'],
          article: HTMLElement | null,
          language: string | null,
        ): string => {
          if (mode === 'compose' || !article) {
            return 'A thought'
          }
          const when =
            article.closest('.thought-day')?.querySelector('.thought-day-label')?.textContent?.trim() ||
            root.querySelector('.thought-day-nav .thought-day-label')?.textContent?.trim() ||
            ''
          const name =
            language && isThoughtLanguage(language) ? thoughtLanguageLabel(language) : 'Original'
          return when ? `${when} · ${name}` : name
        }

        const sameDraft = (
          mode: WritingDraft['mode'],
          thoughtId: string | null,
          language: string | null,
        ): boolean => {
          if (!writingDraft || writingDraft.mode !== mode || writingDraft.thoughtId !== thoughtId) {
            return false
          }
          return mode === 'add' || writingDraft.language === language
        }

        const enterFocus = (form: HTMLFormElement) => {
          const source = form.querySelector('textarea')
          if (!(source instanceof HTMLTextAreaElement)) {
            return
          }
          const article = form.closest<HTMLElement>('[data-thought-id]')
          const mode: WritingDraft['mode'] = form.hasAttribute('data-thought-compose')
            ? 'compose'
            : form.hasAttribute('data-thought-edit')
              ? 'edit'
              : 'add'
          const thoughtId = article?.dataset.thoughtId ?? null
          const language =
            mode === 'edit'
              ? (article?.dataset.visibleLanguage ?? '')
              : mode === 'add'
                ? (form.querySelector('select')?.value ?? '')
                : null

          if (
            writingDraft &&
            writingDraft.text !== writingDraft.baseline &&
            !sameDraft(mode, thoughtId, language)
          ) {
            if (!window.confirm('Leave without saving?')) {
              return
            }
          }

          const baseline = sameDraft(mode, thoughtId, language)
            ? (writingDraft?.baseline ?? '')
            : mode === 'edit'
              ? (article?.querySelector('.thought-body')?.textContent ?? '')
              : ''

          writingDraft = {
            mode,
            thoughtId,
            language,
            text: source.value,
            baseline,
            focused: true,
          }
          showFocus(source, writingContext(mode, article, language))
        }

        const saveFocus = async () => {
          if (!writingDraft || !focusBody || savingFocus) {
            return
          }
          const text = focusBody.value
          writingDraft.text = text
          if (focusSource) {
            focusSource.value = text
          }
          if (!text.trim()) {
            showStatus(focusStatus, 'Write something first.')
            return
          }

          savingFocus = true
          if (focusSave) {
            focusSave.disabled = true
          }
          showStatus(focusStatus, '')

          try {
            if (writingDraft.mode === 'compose') {
              await createThought(text)
            } else if (writingDraft.mode === 'edit' && writingDraft.thoughtId) {
              const copy = thoughtCopies.get(writingDraft.thoughtId)
              if (!copy) {
                throw new Error('Something went wrong.')
              }
              const visible = writingDraft.language ?? ''
              if (visible && isThoughtLanguage(visible)) {
                await updateThoughtVersions(writingDraft.thoughtId, {
                  ...copy.versions,
                  [visible]: text.trim(),
                })
                rememberedLanguage.set(writingDraft.thoughtId, visible)
              } else {
                await updateThought(writingDraft.thoughtId, text)
                rememberedLanguage.set(writingDraft.thoughtId, '')
              }
            } else if (writingDraft.mode === 'add' && writingDraft.thoughtId) {
              const copy = thoughtCopies.get(writingDraft.thoughtId)
              const code = writingDraft.language ?? ''
              if (!copy || !isThoughtLanguage(code) || copy.versions[code]) {
                showStatus(focusStatus, 'Choose a language.')
                return
              }
              await updateThoughtVersions(writingDraft.thoughtId, {
                ...copy.versions,
                [code]: text.trim(),
              })
              rememberedLanguage.set(writingDraft.thoughtId, code)
            }
            clearWritingDraft()
            reloadPage()
          } catch (error: unknown) {
            showStatus(focusStatus, errorMessage(error))
          } finally {
            savingFocus = false
            if (focusSave) {
              focusSave.disabled = false
            }
          }
        }

        composeBody?.addEventListener('input', () => {
          if (writingDraft?.mode === 'compose' && composeBody) {
            writingDraft.text = composeBody.value
          }
        })

        focusBody?.addEventListener('input', () => {
          if (!focusBody) {
            return
          }
          if (writingDraft) {
            writingDraft.text = focusBody.value
          }
          if (focusSource) {
            focusSource.value = focusBody.value
          }
          updateCount()
        })

        focusBody?.addEventListener('keydown', (event) => {
          if (event.key === 'Escape' && !event.isComposing) {
            event.preventDefault()
            closeFocus()
            return
          }
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault()
            void saveFocus()
          }
        })

        focusSave?.addEventListener('click', () => {
          void saveFocus()
        })

        root.querySelector('[data-focus-quick]')?.addEventListener('click', () => {
          closeFocus()
        })

        root.querySelectorAll<HTMLButtonElement>('[data-focus]').forEach((button) => {
          button.addEventListener('click', () => {
            const form = button.closest('form')
            if (form) {
              enterFocus(form)
            }
          })
        })

        if (writingDraft?.mode === 'compose' && composeBody) {
          composeBody.value = writingDraft.text
          if (writingDraft.focused) {
            showFocus(composeBody, 'A thought')
          }
        }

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
              if (writingDraft?.mode === 'compose') {
                clearWritingDraft()
              }
              reloadPage()
            })
            .catch((error: unknown) => {
              showStatus(composeStatus, errorMessage(error))
              if (submit) {
                submit.disabled = false
              }
            })
        })

        root.querySelectorAll<HTMLButtonElement>('[data-day]').forEach((button) => {
          button.addEventListener('click', () => {
            const next = button.dataset.day
            if (!next) {
              return
            }
            navigate({
              name: 'home',
              query: null,
              day: next === selectedDay ? null : next,
            })
          })
        })

        root.querySelectorAll<HTMLElement>('[data-thought-id]').forEach((article) => {
          const id = article.dataset.thoughtId
          if (!id) {
            return
          }

          const copy = thoughtCopies.get(id)
          const body = article.querySelector<HTMLElement>('.thought-body')
          const meta = article.querySelector<HTMLElement>('.thought-meta')
          const languages = article.querySelector<HTMLElement>('.thought-languages')
          const editForm = article.querySelector<HTMLFormElement>('[data-thought-edit]')
          const editStatus = article.querySelector('[data-edit-status]')
          const editBody = editForm?.querySelector<HTMLTextAreaElement>('textarea')
          const addForm = article.querySelector<HTMLFormElement>('[data-thought-language-add]')
          const addStatus = article.querySelector('[data-add-status]')
          const addBody = addForm?.querySelector<HTMLTextAreaElement>('textarea')
          const removeButton = article.querySelector<HTMLButtonElement>('[data-remove-language]')
          const review = article.querySelector<HTMLElement>('[data-thought-review]')
          const reviewButton = article.querySelector<HTMLButtonElement>('[data-review]')
          const reviewPrompt = article.querySelector<HTMLElement>('[data-review-prompt]')
          const reviewActions = article.querySelector<HTMLElement>('[data-review-actions]')
          const reviewStatus = article.querySelector<HTMLElement>('[data-review-status]')
          const reviewOpen = article.querySelector<HTMLAnchorElement>('[data-review-open]')
          const languageCount = Number(languages?.dataset.languageCount ?? '0')
          const links = article.querySelector<HTMLElement>('[data-thought-links]')
          let reviewPromptText = ''

          const setReading = () => {
            body?.toggleAttribute('hidden', false)
            meta?.toggleAttribute('hidden', false)
            languages?.toggleAttribute('hidden', languageCount === 0)
            links?.toggleAttribute('hidden', false)
            editForm?.toggleAttribute('hidden', true)
            addForm?.toggleAttribute('hidden', true)
          }

          const closeReview = () => {
            review?.toggleAttribute('hidden', true)
            reviewButton?.setAttribute('aria-expanded', 'false')
          }

          const setEditing = (editing: boolean) => {
            if (!editing) {
              setReading()
              return
            }
            closeReview()
            body?.toggleAttribute('hidden', true)
            meta?.toggleAttribute('hidden', true)
            languages?.toggleAttribute('hidden', true)
            links?.toggleAttribute('hidden', true)
            addForm?.toggleAttribute('hidden', true)
            editForm?.toggleAttribute('hidden', false)
            editBody?.focus()
          }

          const setAdding = (adding: boolean) => {
            if (!adding) {
              setReading()
              return
            }
            closeReview()
            body?.toggleAttribute('hidden', true)
            meta?.toggleAttribute('hidden', true)
            languages?.toggleAttribute('hidden', true)
            links?.toggleAttribute('hidden', true)
            editForm?.toggleAttribute('hidden', true)
            addForm?.toggleAttribute('hidden', false)
            addBody?.focus()
          }

          const applyReview = (mode: ThoughtReviewMode) => {
            const visible = article.dataset.visibleLanguage ?? ''
            const text =
              mode === 'language' ? (body?.textContent ?? '') : (copy?.body ?? '')
            const languageLabel =
              mode === 'language' && isThoughtLanguage(visible)
                ? thoughtLanguageLabel(visible)
                : null
            reviewPromptText = thoughtReviewPrompt(mode, text, languageLabel)
            if (reviewPrompt) {
              reviewPrompt.textContent = reviewPromptText
              reviewPrompt.hidden = false
            }
            reviewActions?.toggleAttribute('hidden', false)
            if (reviewOpen) {
              reviewOpen.href = chatGptHref(reviewPromptText)
            }
            if (reviewStatus) {
              reviewStatus.textContent = ''
              reviewStatus.removeAttribute('data-failed')
            }
            article.querySelectorAll<HTMLButtonElement>('[data-review-mode]').forEach((button) => {
              button.setAttribute('aria-pressed', String(button.dataset.reviewMode === mode))
            })
          }

          const showLanguage = (code: ThoughtLanguage | null) => {
            const versions = copy?.versions ?? {}
            const text = code ? (versions[code] ?? copy?.body ?? '') : (copy?.body ?? '')
            if (body) {
              body.textContent = text
            }
            if (editBody) {
              editBody.value = text
            }
            article.dataset.visibleLanguage = code ?? ''
            rememberedLanguage.set(id, code ?? '')
            removeButton?.toggleAttribute('hidden', !code)
            article.querySelectorAll<HTMLButtonElement>('[data-show-language]').forEach((button) => {
              button.setAttribute('aria-pressed', String((button.dataset.showLanguage ?? '') === (code ?? '')))
            })
            const activeReview = article.querySelector<HTMLButtonElement>(
              '[data-review-mode][aria-pressed="true"]',
            )
            if (activeReview?.dataset.reviewMode === 'language') {
              applyReview('language')
            }
          }

          reviewButton?.addEventListener('click', () => {
            const open = review?.hasAttribute('hidden') ?? true
            review?.toggleAttribute('hidden', !open)
            reviewButton.setAttribute('aria-expanded', String(open))
          })

          article.querySelectorAll<HTMLButtonElement>('[data-review-mode]').forEach((button) => {
            button.addEventListener('click', () => {
              const mode = button.dataset.reviewMode ?? ''
              if (isThoughtReviewMode(mode)) {
                applyReview(mode)
              }
            })
          })

          article.querySelector('[data-review-copy]')?.addEventListener('click', () => {
            if (!reviewPromptText || !reviewStatus) {
              return
            }
            void navigator.clipboard.writeText(reviewPromptText).then(
              () => {
                reviewStatus.textContent = 'Copied.'
                reviewStatus.removeAttribute('data-failed')
              },
              () => {
                reviewStatus.textContent = 'Could not copy.'
                reviewStatus.setAttribute('data-failed', '')
              },
            )
          })

          article.querySelectorAll<HTMLButtonElement>('[data-show-language]').forEach((button) => {
            button.addEventListener('click', () => {
              const code = button.dataset.showLanguage ?? ''
              showLanguage(code && isThoughtLanguage(code) ? code : null)
            })
          })

          article.querySelectorAll<HTMLButtonElement>('[data-add-language]').forEach((button) => {
            button.addEventListener('click', () => {
              setAdding(true)
            })
          })

          article.querySelector('[data-cancel-add]')?.addEventListener('click', () => {
            if (writingDraft?.mode === 'add' && writingDraft.thoughtId === id) {
              clearWritingDraft()
            }
            showStatus(addStatus, '')
            setAdding(false)
          })

          addBody?.addEventListener('input', () => {
            if (writingDraft?.mode === 'add' && writingDraft.thoughtId === id && addBody) {
              writingDraft.text = addBody.value
            }
          })

          addForm?.querySelector('select')?.addEventListener('change', (event) => {
            const value = event.target instanceof HTMLSelectElement ? event.target.value : ''
            if (writingDraft?.mode === 'add' && writingDraft.thoughtId === id) {
              writingDraft.language = value
            }
          })

          addBody?.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              addForm?.requestSubmit()
            }
          })

          addForm?.addEventListener('submit', (event) => {
            event.preventDefault()
            if (!addForm || !addBody || !copy) {
              return
            }
            const data = new FormData(addForm)
            const code = String(data.get('language') ?? '')
            if (!isThoughtLanguage(code) || copy.versions[code]) {
              showStatus(addStatus, 'Choose a language.')
              return
            }
            if (!addBody.value.trim()) {
              showStatus(addStatus, 'Write something first.')
              return
            }

            const submit = addForm.querySelector<HTMLButtonElement>('button[type="submit"]')
            if (submit) {
              submit.disabled = true
            }
            showStatus(addStatus, '')

            void updateThoughtVersions(id, { ...copy.versions, [code]: addBody.value.trim() })
              .then(() => {
                if (writingDraft?.mode === 'add' && writingDraft.thoughtId === id) {
                  clearWritingDraft()
                }
                rememberedLanguage.set(id, code)
                reloadPage()
              })
              .catch((error: unknown) => {
                showStatus(addStatus, errorMessage(error))
                if (submit) {
                  submit.disabled = false
                }
              })
          })

          article.querySelector('[data-edit]')?.addEventListener('click', () => {
            if (editBody && body) {
              editBody.value = body.textContent ?? ''
            }
            setEditing(true)
          })

          article.querySelector('[data-cancel-edit]')?.addEventListener('click', () => {
            if (writingDraft?.mode === 'edit' && writingDraft.thoughtId === id) {
              clearWritingDraft()
            }
            if (editBody && body) {
              editBody.value = body.textContent ?? ''
            }
            showStatus(editStatus, '')
            setEditing(false)
          })

          editBody?.addEventListener('input', () => {
            if (writingDraft?.mode === 'edit' && writingDraft.thoughtId === id && editBody) {
              writingDraft.text = editBody.value
            }
          })

          editBody?.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              editForm?.requestSubmit()
            }
          })

          editForm?.addEventListener('submit', (event) => {
            event.preventDefault()
            if (!editBody || !copy) {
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
            showStatus(editStatus, '')

            const visible = article.dataset.visibleLanguage ?? ''
            const save =
              visible && isThoughtLanguage(visible)
                ? updateThoughtVersions(id, {
                    ...copy.versions,
                    [visible]: editBody.value.trim(),
                  })
                : updateThought(id, editBody.value)

            void save
              .then(() => {
                if (writingDraft?.mode === 'edit' && writingDraft.thoughtId === id) {
                  clearWritingDraft()
                }
                rememberedLanguage.set(id, visible && isThoughtLanguage(visible) ? visible : '')
                reloadPage()
              })
              .catch((error: unknown) => {
                showStatus(editStatus, errorMessage(error))
                if (submit) {
                  submit.disabled = false
                }
              })
          })

          removeButton?.addEventListener('click', () => {
            const visible = article.dataset.visibleLanguage ?? ''
            if (!copy || !isThoughtLanguage(visible)) {
              return
            }
            const label = thoughtLanguageLabel(visible)
            if (!window.confirm(`Remove the ${label} version?`)) {
              return
            }
            const next = { ...copy.versions }
            delete next[visible]
            void updateThoughtVersions(id, next)
              .then(() => {
                rememberedLanguage.set(id, '')
                reloadPage()
              })
              .catch((error: unknown) => {
                showStatus(composeStatus, errorMessage(error))
              })
          })

          article.querySelector('[data-delete]')?.addEventListener('click', () => {
            if (!window.confirm('Delete this thought?')) {
              return
            }

            void deleteThought(id)
              .then(() => {
                if (writingDraft?.thoughtId === id) {
                  clearWritingDraft()
                }
                reloadPage()
              })
              .catch((error: unknown) => {
                showStatus(composeStatus, errorMessage(error))
              })
          })

          if (writingDraft?.thoughtId === id && editBody && addBody && addForm) {
            if (writingDraft.mode === 'edit') {
              if (writingDraft.language && isThoughtLanguage(writingDraft.language)) {
                showLanguage(writingDraft.language)
              } else {
                showLanguage(null)
              }
              editBody.value = writingDraft.text
              setEditing(true)
              if (writingDraft.focused) {
                showFocus(editBody, writingContext('edit', article, writingDraft.language))
              }
            }
            if (writingDraft.mode === 'add') {
              setAdding(true)
              const select = addForm.querySelector<HTMLSelectElement>('select')
              if (select && writingDraft.language) {
                select.value = writingDraft.language
              }
              addBody.value = writingDraft.text
              if (writingDraft.focused) {
                showFocus(addBody, writingContext('add', article, writingDraft.language))
              }
            }
          }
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
