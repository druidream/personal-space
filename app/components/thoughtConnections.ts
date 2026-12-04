import { errorMessage, escapeHtml } from '../lib/html.ts'
import { relatedThoughtSave, type RelatedThoughtDraft } from '../models/thoughtLink.ts'
import {
  THOUGHT_LANGUAGES,
  parseThoughtVersions,
  type ThoughtVersions,
} from '../models/thought.ts'
import {
  createThoughtLink,
  deleteThoughtLink,
} from '../repositories/thoughtLinkRepository.ts'
import {
  createThought,
  listRecentThoughts,
  searchThoughts,
  updateThought,
} from '../repositories/thoughtRepository.ts'

export type ThoughtConnectionView = {
  id: string
  body: string
  versions: ThoughtVersions
  createdAt: string
  timeLabel: string
  linkedAt: string
}

const PREVIEW_LENGTH = 80

export function connectionPreview(body: string): string {
  const line = body.replace(/\s+/g, ' ').trim()
  if (line.length <= PREVIEW_LENGTH) {
    return line
  }
  return `${line.slice(0, PREVIEW_LENGTH)}…`
}

function readingMarkup(connection: ThoughtConnectionView): string {
  const versions = parseThoughtVersions(connection.versions)
  const written = THOUGHT_LANGUAGES.filter((language) => versions[language.code])
  const originalLabel = written.length
    ? '<p class="thought-links-label">Original</p>'
    : ''
  const versionMarkup = written
    .map(
      (language) => `
        <div class="thought-link-passage">
          <p class="thought-links-label">${escapeHtml(language.label)}</p>
          <p class="thought-body">${escapeHtml(versions[language.code] ?? '')}</p>
        </div>
      `,
    )
    .join('')

  return `
    <div class="thought-link-reading" data-connection-reading hidden>
      <time class="thought-links-label" datetime="${escapeHtml(connection.createdAt)}">${escapeHtml(connection.timeLabel)}</time>
      <div class="thought-link-passage">
        ${originalLabel}
        <p class="thought-body">${escapeHtml(connection.body)}</p>
      </div>
      ${versionMarkup}
      <button type="button" data-disconnect>Disconnect</button>
    </div>
  `
}

export function thoughtLinksMarkup(connections: ThoughtConnectionView[]): string {
  const lines = connections
    .map(
      (connection) => `
        <li>
          <button type="button" class="thought-link" data-connection="${escapeHtml(connection.id)}" aria-expanded="false">${escapeHtml(connectionPreview(connection.body))}</button>
          ${readingMarkup(connection)}
        </li>
      `,
    )
    .join('')

  const withLabel =
    connections.length > 0
      ? `<p class="thought-links-label">With</p><ul class="thought-links-list">${lines}</ul>`
      : ''

  return `
    <div class="thought-links" data-thought-links>
      ${withLabel}
      <button type="button" data-connect>Connect</button>
      <form class="thought-connect" data-thought-connect hidden>
        <label>
          <span class="eyebrow">Find</span>
          <input type="search" name="find" placeholder="Find a thought" autocomplete="off" />
        </label>
        <div class="thought-connect-results" data-connect-results></div>
        <label>
          <span class="eyebrow">Write</span>
          <textarea name="body" rows="3" placeholder="A related thought"></textarea>
        </label>
        <p class="thought-status" data-connect-status></p>
        <div class="thought-connect-actions">
          <button class="button" type="submit">Save</button>
          <button class="button button-ghost" type="button" data-cancel-connect>Cancel</button>
        </div>
      </form>
    </div>
  `
}

type Candidate = { id: string; body: string }

function excludedIds(article: HTMLElement): Set<string> {
  const ids = new Set<string>()
  const source = article.dataset.thoughtId
  if (source) {
    ids.add(source)
  }
  article.querySelectorAll<HTMLElement>('[data-connection]').forEach((button) => {
    if (button.dataset.connection) {
      ids.add(button.dataset.connection)
    }
  })
  return ids
}

function renderCandidates(results: HTMLElement, candidates: Candidate[]): void {
  results.replaceChildren(
    ...candidates.map((candidate) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'thought-link'
      button.dataset.connectChoice = candidate.id
      button.textContent = connectionPreview(candidate.body)
      return button
    }),
  )
}

export function linksUnavailable(error: unknown): boolean {
  if (!error || typeof error !== 'object' || !('code' in error)) {
    return false
  }
  const code = String(error.code)
  return code === 'PGRST205' || code === '42P01'
}

export function bindThoughtConnections(root: ParentNode, reload: () => void): void {
  const articles = root.querySelectorAll<HTMLElement>('[data-thought-id]')

  const closeOtherConnects = (current: HTMLElement) => {
    articles.forEach((article) => {
      if (article === current) {
        return
      }
      article.querySelector('[data-thought-connect]')?.toggleAttribute('hidden', true)
      article.querySelectorAll('[data-connection-reading]').forEach((reading) => {
        reading.toggleAttribute('hidden', true)
      })
      article.querySelectorAll<HTMLButtonElement>('[data-connection]').forEach((button) => {
        button.setAttribute('aria-expanded', 'false')
      })
    })
  }

  articles.forEach((article) => {
    const sourceId = article.dataset.thoughtId
    const connectButton = article.querySelector<HTMLButtonElement>('[data-connect]')
    const form = article.querySelector<HTMLFormElement>('[data-thought-connect]')
    const findInput = form?.querySelector<HTMLInputElement>('input[name="find"]')
    const writeBody = form?.querySelector<HTMLTextAreaElement>('textarea')
    const results = article.querySelector<HTMLElement>('[data-connect-results]')
    const status = article.querySelector('[data-connect-status]')
    if (!sourceId || !connectButton || !form || !findInput || !writeBody || !results) {
      return
    }

    let draft: RelatedThoughtDraft | null = null
    let saving = false
    let searchTimer = 0

    const showStatus = (message: string) => {
      if (status instanceof HTMLElement) {
        status.textContent = message
      }
    }

    const showCandidates = async (query: string) => {
      const excluded = excludedIds(article)
      const trimmed = query.trim()
      try {
        const found = trimmed ? await searchThoughts(trimmed) : await listRecentThoughts()
        renderCandidates(
          results,
          found
            .filter((thought) => !excluded.has(thought.id))
            .slice(0, trimmed ? found.length : 5)
            .map((thought) => ({ id: thought.id, body: thought.body })),
        )
      } catch (error: unknown) {
        showStatus(errorMessage(error))
      }
    }

    connectButton.addEventListener('click', () => {
      const opening = form.hasAttribute('hidden')
      closeOtherConnects(article)
      form.toggleAttribute('hidden', !opening)
      if (opening) {
        article.querySelectorAll('[data-connection-reading]').forEach((reading) => {
          reading.toggleAttribute('hidden', true)
        })
        article.querySelectorAll<HTMLButtonElement>('[data-connection]').forEach((button) => {
          button.setAttribute('aria-expanded', 'false')
        })
        void showCandidates(findInput.value)
        findInput.focus()
      }
    })

    findInput.addEventListener('input', () => {
      window.clearTimeout(searchTimer)
      searchTimer = window.setTimeout(() => {
        void showCandidates(findInput.value)
      }, 200)
    })

    findInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault()
        window.clearTimeout(searchTimer)
        void showCandidates(findInput.value)
      }
    })

    results.addEventListener('click', (event) => {
      const choice = event.target instanceof HTMLButtonElement ? event.target.dataset.connectChoice : ''
      if (!choice || saving) {
        return
      }
      saving = true
      void createThoughtLink(sourceId, choice)
        .then(() => {
          reload()
        })
        .catch((error: unknown) => {
          showStatus(errorMessage(error))
          saving = false
        })
    })

    form.addEventListener('submit', (event) => {
      event.preventDefault()
      if (document.activeElement === findInput) {
        window.clearTimeout(searchTimer)
        void showCandidates(findInput.value)
        return
      }
      if (saving) {
        return
      }

      const plan = relatedThoughtSave(draft, writeBody.value)
      if (plan.kind === 'invalid') {
        showStatus('Write something first.')
        return
      }

      const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')
      saving = true
      if (submit) {
        submit.disabled = true
      }
      showStatus('')

      const finish = () => {
        saving = false
        if (submit) {
          submit.disabled = false
        }
      }

      const linkExisting = (id: string, body: string) => {
        draft = { id, body }
        return createThoughtLink(sourceId, id)
          .then(() => {
            draft = null
            reload()
          })
          .catch(() => {
            showStatus('Could not connect them.')
            finish()
          })
      }

      if (plan.kind === 'link') {
        void linkExisting(plan.id, draft?.body ?? writeBody.value.trim())
        return
      }

      if (plan.kind === 'revise') {
        const body = writeBody.value.trim()
        void updateThought(plan.id, body)
          .then(() => linkExisting(plan.id, body))
          .catch((error: unknown) => {
            showStatus(errorMessage(error))
            finish()
          })
        return
      }

      void createThought(writeBody.value)
        .then((created) => linkExisting(created.id, created.body))
        .catch((error: unknown) => {
          showStatus(errorMessage(error))
          finish()
        })
    })

    form.querySelector('[data-cancel-connect]')?.addEventListener('click', () => {
      draft = null
      writeBody.value = ''
      findInput.value = ''
      results.replaceChildren()
      showStatus('')
      form.toggleAttribute('hidden', true)
    })

    article.querySelectorAll<HTMLButtonElement>('[data-connection]').forEach((button) => {
      button.addEventListener('click', () => {
        const reading = button.parentElement?.querySelector<HTMLElement>('[data-connection-reading]')
        if (!reading) {
          return
        }
        const opening = reading.hasAttribute('hidden')
        closeOtherConnects(article)
        article.querySelectorAll<HTMLElement>('[data-connection-reading]').forEach((other) => {
          other.toggleAttribute('hidden', other !== reading || !opening)
        })
        article.querySelectorAll<HTMLButtonElement>('[data-connection]').forEach((other) => {
          other.setAttribute('aria-expanded', String(other === button && opening))
        })
      })
    })

    article.querySelectorAll<HTMLButtonElement>('[data-disconnect]').forEach((button) => {
      button.addEventListener('click', () => {
        const id = button
          .closest('li')
          ?.querySelector<HTMLElement>('[data-connection]')
          ?.dataset.connection
        if (!id || saving) {
          return
        }
        saving = true
        void deleteThoughtLink(sourceId, id)
          .then(() => {
            reload()
          })
          .catch((error: unknown) => {
            showStatus(errorMessage(error))
            saving = false
          })
      })
    })
  })
}
