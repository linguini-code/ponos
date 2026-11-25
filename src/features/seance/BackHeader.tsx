export function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" className="btn-ghost -ml-3 mb-1" onClick={onBack}>
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M15 6l-6 6 6 6" />
      </svg>
      Retour
    </button>
  )
}
