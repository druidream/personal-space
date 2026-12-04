import {
  THOUGHT_LIST_LIMIT,
  type Thought,
  type ThoughtVersions,
} from '../models/thought.ts'
import { getSupabase } from '../services/supabase.ts'

const TABLE = 'thoughts'

function trimmedBody(body: string): string {
  const trimmed = body.trim()
  if (!trimmed) {
    throw new Error('Write something first.')
  }
  return trimmed
}

const CREATED_AT_PAGE_SIZE = 1000

/** Every thought timestamp, in pages, so activity is not limited to the home list. */
export async function listThoughtCreatedAts(): Promise<string[]> {
  const createdAts: string[] = []
  let from = 0

  while (true) {
    const { data, error } = await getSupabase()
      .from(TABLE)
      .select('created_at')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + CREATED_AT_PAGE_SIZE - 1)

    if (error) {
      throw error
    }

    const rows = data ?? []
    for (const row of rows) {
      createdAts.push(row.created_at)
    }

    if (rows.length < CREATED_AT_PAGE_SIZE) {
      return createdAts
    }

    from += CREATED_AT_PAGE_SIZE
  }
}

export async function listRecentThoughts(): Promise<Thought[]> {
  const { data, error } = await getSupabase()
    .from(TABLE)
    .select('*')
    .order('created_at', { ascending: false })
    .limit(THOUGHT_LIST_LIMIT)

  if (error) {
    throw error
  }

  return data
}

export async function searchThoughts(query: string): Promise<Thought[]> {
  const trimmed = query.trim()
  if (!trimmed) {
    return []
  }

  const { data, error } = await getSupabase().rpc('search_thoughts', {
    query: trimmed,
    result_limit: THOUGHT_LIST_LIMIT,
  })

  if (error) {
    throw error
  }

  return data
}

export async function createThought(body: string): Promise<Thought> {
  const { data, error } = await getSupabase()
    .from(TABLE)
    .insert({ body: trimmedBody(body) })
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}

export async function updateThoughtVersions(
  id: string,
  versions: ThoughtVersions,
): Promise<Thought> {
  const { data, error } = await getSupabase()
    .from(TABLE)
    .update({ versions })
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}

export async function updateThought(id: string, body: string): Promise<Thought> {
  const { data, error } = await getSupabase()
    .from(TABLE)
    .update({ body: trimmedBody(body) })
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}

export async function deleteThought(id: string): Promise<void> {
  const { error } = await getSupabase().from(TABLE).delete().eq('id', id)

  if (error) {
    throw error
  }
}
