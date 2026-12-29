import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ParseError, parseScreenshot } from '@/lib/parse'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let file: File | null = null
  try {
    const formData = await request.formData()
    file = formData.get('file') as File | null
  } catch {
    return NextResponse.json({ error: 'Invalid form data' }, { status: 400 })
  }

  if (!file || file.size === 0) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 })
  }

  const MAX_BYTES = 10 * 1024 * 1024
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'File too large. Max 10 MB.' }, { status: 413 })
  }

  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
  if (!allowedTypes.includes(file.type)) {
    return NextResponse.json(
      { error: 'Unsupported file type. Use JPEG, PNG, GIF, or WebP.' },
      { status: 415 }
    )
  }

  const bytes = await file.arrayBuffer()
  const base64 = Buffer.from(bytes).toString('base64')

  try {
    const result = await parseScreenshot(base64, file.type)
    if (!result) {
      return NextResponse.json(
        { error: '대회 정보를 찾지 못했어요. 결과가 선명하게 보이는 스크린샷을 올려주세요.' },
        { status: 422 }
      )
    }
    return NextResponse.json(result)
  } catch (error) {
    if (!(error instanceof ParseError)) throw error
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
}
