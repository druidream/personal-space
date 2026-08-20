import type { Session } from '@supabase/supabase-js'
import { getSupabase } from './supabase.ts'

export function subscribeToAuth(
  onChange: (session: Session | null) => void,
): () => void {
  const { data } = getSupabase().auth.onAuthStateChange((_event, session) => {
    onChange(session)
  })

  return () => {
    data.subscription.unsubscribe()
  }
}

export async function signInWithPassword(
  email: string,
  password: string,
): Promise<void> {
  const { error } = await getSupabase().auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    throw error
  }
}

export async function signOut(): Promise<void> {
  const { error } = await getSupabase().auth.signOut()
  if (error) {
    throw error
  }
}
