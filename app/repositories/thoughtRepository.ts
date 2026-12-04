import { THOUGHT_LIST_LIMIT, type Thought } from '../models/thought.ts'
import { getSupabase } from '../services/supabase.ts'

const TABLE = 'thoughts'

function trimmedBody(body: string): string {
  const trimmed = body.trim()
  if (!trimmed) {
    throw new Error('Write something first.')
  }
  return trimmed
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
