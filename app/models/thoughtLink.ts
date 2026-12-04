export type ThoughtLinkPair = {
  thought_a: string
  thought_b: string
}

export type RelatedThoughtDraft = {
  id: string
  body: string
}

export type RelatedThoughtSave =
  | { kind: 'invalid' }
  | { kind: 'create' }
  | { kind: 'link'; id: string }
  | { kind: 'revise'; id: string }

/** Lesser id first, so either direction is the same connection. */
export function orderedPair(a: string, b: string): ThoughtLinkPair {
  const thoughtA = a.trim().toLowerCase()
  const thoughtB = b.trim().toLowerCase()
  if (!thoughtA || !thoughtB || thoughtA === thoughtB) {
    throw new Error('A thought cannot connect to itself.')
  }

  return thoughtA < thoughtB
    ? { thought_a: thoughtA, thought_b: thoughtB }
    : { thought_a: thoughtB, thought_b: thoughtA }
}

/**
 * A failed connection keeps the thought that was just created.
 * The next save links that same thought instead of creating another.
 */
export function relatedThoughtSave(
  draft: RelatedThoughtDraft | null,
  text: string,
): RelatedThoughtSave {
  const body = text.trim()
  if (!body) {
    return { kind: 'invalid' }
  }
  if (!draft) {
    return { kind: 'create' }
  }
  if (draft.body === body) {
    return { kind: 'link', id: draft.id }
  }
  return { kind: 'revise', id: draft.id }
}
