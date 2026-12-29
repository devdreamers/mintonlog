import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function DELETE(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return new Response(null, { status: 403 })
  }
  const body = await request.json().catch(() => null)
  if (body?.confirmed !== true) return new Response(null, { status: 400 })

  const client = await createClient()
  const { data: { user }, error } = await client.auth.getUser()
  if (error || !user) return new Response(null, { status: 401 })
  // Refuse stale dialogs after an account switch in another tab.
  if (body.accountId !== user.id) return new Response(null, { status: 409 })

  const admin = createServiceClient()
  let previous: string | undefined
  try {
    // Read the first batch again after each removal so pagination never skips files.
    while (true) {
      const { data, error } = await admin.rpc('account_screenshots', { account_id: user.id })
      if (error || !Array.isArray(data)) throw new Error('Storage lookup failed')
      if (!data.length) break
      const paths = data.map(row => row.name)
      if (paths[0] === previous) throw new Error('Storage cleanup stalled')
      previous = paths[0]
      const removed = await admin.storage.from('screenshots').remove(paths)
      if (removed.error) throw removed.error
    }
    // Hard deletion cascades to owned records in the same database transaction.
    const result = await admin.auth.admin.deleteUser(user.id)
    if (result.error) throw result.error
  } catch {
    return new Response(null, { status: 500 })
  }
  // Deletion has succeeded even if the auth server already revoked the session.
  await client.auth.signOut({ scope: 'local' }).catch(() => {})
  return new Response(null, { status: 204 })
}
