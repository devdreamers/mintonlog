import { createClient, createServiceClient } from '@/lib/supabase/server'
import { isShareToken } from '@/lib/shareToken'
import { notFound } from 'next/navigation'
import { decodeImportPayload } from '@/lib/import'
import ImportForm from '@/components/ImportForm'

export default async function ImportPage({
  params,
}: {
  params: Promise<{ data: string }>
}) {
  const { data } = await params
  if (!isShareToken(data)) notFound()
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) notFound()
  const { data: link, error } = await createServiceClient().from('share_links')
    .select('payload').eq('token', data).gt('expires_at', 'now').maybeSingle()
  if (error) throw error
  if (!link?.payload) notFound()
  const payload = decodeImportPayload(link.payload)
  if (!payload) notFound()

  return (
    <main className="mx-auto max-w-lg px-5 pb-24 pt-6">
      <div className="mb-5">
        <h1 className="text-lg font-bold text-heading">대회 기록 가져오기</h1>
        <p className="mt-1 text-sm text-muted">
          파트너가 공유한 대회예요. 파트너 이름만 수정하고 저장하세요.
        </p>
      </div>
      <ImportForm payload={payload} />
    </main>
  )
}
