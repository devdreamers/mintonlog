import { cache } from 'react'
import { createClient } from './supabase/server'

// React scopes this cache to a single server render, never across accounts or requests.
export const currentUser = cache(async () => {
  const client = await createClient()
  const { data } = await client.auth.getUser()
  return data.user
})
