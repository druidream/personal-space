import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { readEnv } from '../env.ts'
import type { Database } from '../types/database.types.ts'

let client: SupabaseClient<Database> | null = null

export function getSupabase(): SupabaseClient<Database> {
  if (client) {
    return client
  }

  const env = readEnv()
  client = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey)
  return client
}
