import type { Database } from '../types/database.types.ts'

export type Thought = Database['public']['Tables']['thoughts']['Row']
export type ThoughtInsert = Database['public']['Tables']['thoughts']['Insert']
export type ThoughtUpdate = Database['public']['Tables']['thoughts']['Update']

export const THOUGHT_LIST_LIMIT = 50
