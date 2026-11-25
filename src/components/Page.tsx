import type { ReactNode } from 'react'

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-lg px-4 pb-24" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
      <h1 className="mb-4 text-2xl font-bold tracking-tight">{title}</h1>
      {children}
    </main>
  )
}
