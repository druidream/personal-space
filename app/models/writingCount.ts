/** Words, with each CJK character counted as one. */
export function writingCount(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) {
    return 0
  }

  const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu
  const words = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu
  return (trimmed.match(cjk)?.length ?? 0) + (trimmed.replace(cjk, ' ').match(words)?.length ?? 0)
}

export function writingCountLabel(text: string): string {
  const count = writingCount(text)
  return `${count} ${count === 1 ? 'word' : 'words'}`
}
