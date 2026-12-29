import { PendingPage, RouteLoading } from '@/components/RouteLoading'
import type { Metadata, Viewport } from 'next'
import { Suspense, type ReactNode } from 'react'
import './globals.css'
import NavBar from '@/components/NavBar'
import tabIcon from '../public/minton-192.png'
import touchIcon from '../public/apple-touch-icon.png'

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#1a1a2e' },
    { media: '(prefers-color-scheme: dark)', color: '#161625' },
  ],
}

export const metadata: Metadata = {
  applicationName: 'Minton Log',
  icons: {
    apple: { url: touchIcon.src, sizes: '180x180', type: 'image/png' },
    icon: { url: tabIcon.src, sizes: '192x192', type: 'image/png' },
  },
  title: 'Minton Log — 배드민턴 대회 이력',
  description: '나의 배드민턴 대회 이력과 수상 결과를 한 곳에서 관리',
  openGraph: {
    title: 'Minton Log',
    description: '배드민턴 대회 이력 관리',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: ReactNode
}) {
  return (
    <html lang="ko">
      <body className="bg-canvas min-h-screen overflow-x-hidden">
        <RouteLoading>
          <Suspense fallback={<PendingPage />}>
            <NavBar />
          </Suspense>
          {children}
        </RouteLoading>
      </body>
    </html>
  )
}
