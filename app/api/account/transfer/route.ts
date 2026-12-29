import { createClient, createServiceClient } from '@/lib/supabase/server'
import { backup, MAX_BACKUP_BYTES } from '@/lib/dataTransfer'

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return new Response(null, { status: 403 })
  }
  const client = await createClient()
  const { data: { user }, error } = await client.auth.getUser()
  if (error || !user) return new Response(null, { status: 401 })
  if (user.app_metadata?.data_transfer !== true || request.headers.get('x-account-id') !== user.id) {
    return new Response(null, { status: 403 })
  }

  const action = new URL(request.url).searchParams.get('action')
  let records = null
  if (action === 'import') {
    const file = await request.blob()
    if (file.size > MAX_BACKUP_BYTES) return new Response(null, { status: 413 })
    const parsed = backup.safeParse(await file.text().then(text => JSON.parse(text)).catch(() => null))
    if (!parsed.success) return new Response(null, { status: 400 })
    records = parsed.data
  } else if (action !== 'export') {
    return new Response(null, { status: 400 })
  }

  const result = await createServiceClient().rpc('transfer_records', { account_id: user.id, records })
  if (result.error) return new Response(null, { status: result.error.code === '42501' ? 403 : 500 })
  if (records) return new Response(null, { status: 204 })
  if (!Array.isArray(result.data)) return new Response(null, { status: 500 })
  if (!result.data.length) return new Response(null, { status: 204 })
  const json = JSON.stringify(result.data)
  if (Buffer.byteLength(json) > MAX_BACKUP_BYTES) return new Response(null, { status: 413 })
  return new Response(json, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } })
}
