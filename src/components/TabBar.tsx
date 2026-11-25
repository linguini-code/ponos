export type TabId = 'seance' | 'journal' | 'profil'

export const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'seance', label: 'Séance', icon: 'M4 10v4M20 10v4M7 7v10M17 7v10M7 12h10' },
  { id: 'journal', label: 'Journal', icon: 'M6 3v8a3 3 0 0 0 6 0V3M9 3v18M17 3c-2 2-2 6 0 8v10' },
  { id: 'profil', label: 'Profil', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0' },
]

type Props = { active: TabId; onChange: (id: TabId) => void; badges?: Partial<Record<TabId, string>> }

export function TabBar({ active, onChange, badges }: Props) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-stone-50/95 backdrop-blur dark:border-stone-800 dark:bg-stone-950/95"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="mx-auto flex max-w-lg">
        {TABS.map((t) => {
          const selected = t.id === active
          return (
            <li key={t.id} className="flex-1">
              <button
                type="button"
                onClick={() => onChange(t.id)}
                aria-current={selected ? 'page' : undefined}
                className={`flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-xs font-medium ${
                  selected ? 'text-accent-strong dark:text-accent' : 'text-stone-500 dark:text-stone-400'
                }`}
              >
                <span className="relative">
                  {badges?.[t.id] && <span className="absolute -right-1 -top-0.5 size-2.5 rounded-full bg-red-500 ring-2 ring-stone-50 dark:ring-stone-950" title={badges[t.id]} />}
                <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={t.icon} />
                </svg>
                </span>
                {t.label}
                {badges?.[t.id] && <span className="sr-only"> ({badges[t.id]})</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
