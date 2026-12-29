import { notFound } from 'next/navigation'
import PreviewAccount from '../PreviewAccount'

export const metadata = { robots: { index: false, follow: false } }

export default async function PreviewPage({ params }: { params: Promise<{ path?: string[] }> }) {
  if (process.env.VERCEL_ENV !== 'preview') notFound()
  const { path = [] } = await params
  if (path.length > 1) notFound()
  return <PreviewAccount key={path[0] ?? 'home'} view={path[0]} />
}
