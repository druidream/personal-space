export const THOUGHT_REVIEW_MODES = [
  { id: 'language', label: 'Language' },
  { id: 'thinking', label: 'Thinking' },
  { id: 'counter', label: 'Counter' },
  { id: 'expand', label: 'Expand' },
] as const

export type ThoughtReviewMode = (typeof THOUGHT_REVIEW_MODES)[number]['id']

const CHATGPT_HOME = 'https://chatgpt.com/'
const CHATGPT_URL_LIMIT = 2000

const MODE_TITLES: Record<ThoughtReviewMode, string> = {
  language: 'Language review',
  thinking: 'Critical thinking',
  counter: 'Counterargument',
  expand: 'Expand ideas',
}

const MODE_INSTRUCTIONS: Record<ThoughtReviewMode, string> = {
  language:
    'Review the language of the text below. Comment on naturalness, grammar, and expression. Quote each phrase that sounds unnatural or unclear, and give a revised wording for it. Preserve the meaning and the tone. Do not add new ideas.',
  thinking:
    'Read the note below as an argument. State the main claim, the assumptions it leaves unsaid, and the specific points where the reasoning is weak or incomplete. Stay with this note. Do not rewrite it.',
  counter:
    'Read the note below and argue against it from a serious, different position. Give the strongest objections, not a list of minor complaints. If a part of the note already holds up, say so in one sentence and move on.',
  expand:
    'Read the note below. Offer a few directions that are worth thinking about next. For each one, say what in the note it comes from and what question it opens. Do not turn the note into tasks or advice.',
}

export function isThoughtReviewMode(value: string): value is ThoughtReviewMode {
  return THOUGHT_REVIEW_MODES.some((mode) => mode.id === value)
}

/** Language review may name the visible version. The other modes review the original text. */
export function thoughtReviewPrompt(
  mode: ThoughtReviewMode,
  text: string,
  languageLabel: string | null,
): string {
  const lines = [MODE_TITLES[mode], '', MODE_INSTRUCTIONS[mode]]
  if (mode === 'language' && languageLabel) {
    lines.push('', `The text is written in ${languageLabel}.`)
  }
  lines.push('', '---', text, '---')
  return lines.join('\n')
}

export function chatGptHref(prompt: string): string {
  const href = `${CHATGPT_HOME}?q=${encodeURIComponent(prompt)}`
  return href.length <= CHATGPT_URL_LIMIT ? href : CHATGPT_HOME
}
