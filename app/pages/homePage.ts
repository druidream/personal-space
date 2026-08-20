import { bookCardList } from '../components/bookCard.ts'
import { notice, pageHeader, type View } from '../components/layout.ts'
import { RECENTLY_FINISHED_LIMIT, site } from '../content/site.ts'
import { errorMessage, escapeHtml } from '../lib/html.ts'
import {
  listCurrentlyReading,
  listRecentlyFinished,
} from '../repositories/bookRepository.ts'
import { href } from '../router.ts'

export async function renderHomePage(isSignedIn: boolean): Promise<View> {
  const intro = site.introduction
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join('')

  if (!isSignedIn) {
    return {
      title: site.title,
      html: `
        <section class="intro">
          <p class="eyebrow">${escapeHtml(site.ownerName)}</p>
          <h1>${escapeHtml(site.title)}</h1>
          <p class="lede">${escapeHtml(site.tagline)}</p>
          ${intro}
          ${notice('Sign in to see currently reading and recently finished books.')}
          <p><a class="button" href="${href({ name: 'sign-in', next: '/books' })}">Sign in</a></p>
        </section>
      `,
    }
  }

  try {
    const [reading, finished] = await Promise.all([
      listCurrentlyReading(),
      listRecentlyFinished(RECENTLY_FINISHED_LIMIT),
    ])

    return {
      title: site.title,
      html: `
        <section class="intro">
          <p class="eyebrow">${escapeHtml(site.ownerName)}</p>
          <h1>${escapeHtml(site.title)}</h1>
          <p class="lede">${escapeHtml(site.tagline)}</p>
          ${intro}
        </section>
        <section>
          ${pageHeader('Currently reading')}
          ${bookCardList(reading)}
        </section>
        <section>
          ${pageHeader('Recently finished')}
          ${bookCardList(finished)}
        </section>
      `,
    }
  } catch (error) {
    return {
      title: site.title,
      html: `
        <section class="intro">
          <p class="eyebrow">${escapeHtml(site.ownerName)}</p>
          <h1>${escapeHtml(site.title)}</h1>
          <p class="lede">${escapeHtml(site.tagline)}</p>
          ${intro}
        </section>
        ${notice(errorMessage(error), 'error')}
      `,
    }
  }
}
