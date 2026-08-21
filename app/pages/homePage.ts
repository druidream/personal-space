import { bookCardList } from '../components/bookCard.ts'
import { emptyState } from '../components/emptyState.ts'
import { notice, type View } from '../components/layout.ts'
import { RECENTLY_FINISHED_LIMIT, site } from '../content/site.ts'
import { errorMessage, escapeHtml } from '../lib/html.ts'
import {
  listCurrentlyReading,
  listRecentlyFinished,
} from '../repositories/bookRepository.ts'
import { href } from '../router.ts'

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

function sectionHeading(options: {
  eyebrow: string
  title: string
  href: string
  linkLabel: string
}): string {
  return `
    <div class="section-heading">
      <div>
        <span class="eyebrow">${escapeHtml(options.eyebrow)}</span>
        <h2>${escapeHtml(options.title)}</h2>
      </div>
      <a href="${options.href}" class="text-link">${escapeHtml(options.linkLabel)} <span>↗</span></a>
    </div>
  `
}

export async function renderHomePage(isSignedIn: boolean): Promise<View> {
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
              <a class="button" href="${href({ name: 'sign-in', next: '/books' })}">Sign in</a>
            </div>
          `)}
        </div>
      `,
    }
  }

  try {
    const [reading, finished] = await Promise.all([
      listCurrentlyReading(),
      listRecentlyFinished(RECENTLY_FINISHED_LIMIT),
    ])

    const readingSection =
      reading.length > 0
        ? bookCardList(reading, {
            featured: true,
            gridClass: 'book-grid book-grid-reading',
          })
        : emptyState({
            eyebrow: 'A blank page',
            title: 'Nothing open right now.',
            description: 'When a new book finds its way in, it will appear here.',
            actionHref: href({ name: 'book-search' }),
            actionLabel: 'Add a book',
          })

    const finishedSection =
      finished.length > 0
        ? bookCardList(finished, { gridClass: 'book-grid book-grid-finished' })
        : emptyState({
            eyebrow: 'Room to remember',
            title: 'Your finished books will live here.',
            description:
              'A small shelf for stories, ideas, and the marks they leave behind.',
          })

    return {
      title: site.title,
      html: `
        <div class="page-container home-page">
          ${heroMarkup()}
          <section class="content-section">
            ${sectionHeading({
              eyebrow: 'The current chapter',
              title: 'Currently reading',
              href: href({ name: 'books', status: 'reading' }),
              linkLabel: 'See all',
            })}
            ${readingSection}
          </section>
          <section class="content-section section-divider">
            ${sectionHeading({
              eyebrow: 'Recently closed',
              title: 'Finished lately',
              href: href({ name: 'books', status: 'finished' }),
              linkLabel: 'Browse finished',
            })}
            ${finishedSection}
          </section>
        </div>
      `,
    }
  } catch (error) {
    return {
      title: site.title,
      html: `
        <div class="page-container home-page">
          ${heroMarkup()}
          ${notice(errorMessage(error), 'error')}
        </div>
      `,
    }
  }
}
