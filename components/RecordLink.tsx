'use client'

import Link from 'next/link'
import { createContext, useContext, type ComponentProps } from 'react'

export const PreviewMode = createContext(false)

export default function RecordLink({ href, ...props }: Omit<ComponentProps<typeof Link>, 'href'> & { href: string }) {
  const preview = useContext(PreviewMode)
  return <Link {...props} href={preview ? '/preview' + href : href} />
}
