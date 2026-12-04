import { localDayRange } from '../models/thoughtActivity.ts'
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

/** Every thought's text, so writing stats and the sky are not limited to the home list. */
export async function listThoughtWriting(): Promise<
  Pick<Thought, 'id' | 'body' | 'versions' | 'created_at'>[]
> {
  const thoughts: Pick<Thought, 'id' | 'body' | 'versions' | 'created_at'>[] = []
  let from = 0

  while (true) {
    const { data, error } = await getSupabase()
      .from(TABLE)
      .select('id, body, versions, created_at')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + CREATED_AT_PAGE_SIZE - 1)

    if (error) {
      throw error
    }

    const rows = data ?? []
    thoughts.push(...rows)

    if (rows.length < CREATED_AT_PAGE_SIZE) {
      return thoughts
    }

    from += CREATED_AT_PAGE_SIZE
  }
}

/** Every thought from one local calendar day, newest first. Not limited to the home list. */
export async function listThoughtsOnLocalDay(day: string): Promise<Thought[]> {
  const range = localDayRange(day)
  if (!range) {
    return []
  }

  const thoughts: Thought[] = []
  let from = 0

  while (true) {
    const { data, error } = await getSupabase()
      .from(TABLE)
      .select('*')
      .gte('created_at', range.start)
      .lt('created_at', range.end)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + CREATED_AT_PAGE_SIZE - 1)

    if (error) {
      throw error
    }

    const rows = data ?? []
    thoughts.push(...rows)

    if (rows.length < CREATED_AT_PAGE_SIZE) {
      return thoughts
    }

    from += CREATED_AT_PAGE_SIZE
  }
}

export async function listThoughtsByIds(
  ids: string[],
): Promise<Pick<Thought, 'id' | 'body' | 'versions' | 'created_at'>[]> {
  if (ids.length === 0) {
    return []
  }

  const { data, error } = await getSupabase()
    .from(TABLE)
    .select('id, body, versions, created_at')
    .in('id', ids)

  if (error) {
    throw error
  }

  return data ?? []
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
