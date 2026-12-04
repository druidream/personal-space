import { orderedPair } from '../models/thoughtLink.ts'
import { getSupabase } from '../services/supabase.ts'

export type ThoughtLink = {
  thought_a: string
  thought_b: string
  created_at: string
}

const TABLE = 'thought_links'

export async function listThoughtLinks(ids: string[]): Promise<ThoughtLink[]> {
  if (ids.length === 0) {
    return []
  }

  const list = ids.join(',')
  const { data, error } = await getSupabase()
    .from(TABLE)
    .select('thought_a, thought_b, created_at')
    .or(`thought_a.in.(${list}),thought_b.in.(${list})`)

  if (error) {
    throw error
  }

  return data ?? []
}

export async function createThoughtLink(a: string, b: string): Promise<void> {
  const { error } = await getSupabase().from(TABLE).insert(orderedPair(a, b))
  if (error && error.code !== '23505') {
    throw error
  }
}

export async function deleteThoughtLink(a: string, b: string): Promise<void> {
  const pair = orderedPair(a, b)
  const { error } = await getSupabase()
    .from(TABLE)
    .delete()
    .eq('thought_a', pair.thought_a)
    .eq('thought_b', pair.thought_b)

  if (error) {
    throw error
  }
}
