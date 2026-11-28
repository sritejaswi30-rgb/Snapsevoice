import { useState } from 'react'
import { Layers, RotateCcw, Sparkles } from 'lucide-react'

/** Flashcards tab: tap-to-reveal recall cards. */
export default function FlashcardsView({ flashcards = [] }) {
  const [revealed, setRevealed] = useState(() => new Set())

  const toggle = (index) => {
    setRevealed((current) => {
      const next = new Set(current)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }

  if (flashcards.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-white/12 bg-white/[0.02] px-5 py-10 text-center text-sm text-slate-400">
        The model did not return flashcards for this input. Try generating again with more detail.
      </p>
    )
  }

  return (
    <div className="animate-fade-up space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-2.5 py-0.5 font-medium text-indigo-200">
            <Layers className="h-3.5 w-3.5" />
            {flashcards.length} cards
          </span>
          <span>Tap a card to reveal the answer</span>
        </p>
        {revealed.size > 0 && (
          <button
            type="button"
            onClick={() => setRevealed(new Set())}
            className="ghost-btn px-2.5 py-1.5 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Hide all
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {flashcards.map((card, index) => {
          const isOpen = revealed.has(index)
          return (
            <button
              key={`${card.front}-${index}`}
              type="button"
              onClick={() => toggle(index)}
              aria-pressed={isOpen}
              className={`group flex min-h-[148px] flex-col rounded-2xl border p-4 text-left transition ${
                isOpen
                  ? 'border-indigo-400/40 bg-indigo-500/[0.12]'
                  : 'border-white/10 bg-white/[0.03] hover:border-indigo-400/30 hover:bg-white/[0.05]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wide text-slate-500">
                <span>Card {index + 1}</span>
                <span className={isOpen ? 'text-indigo-300' : 'text-slate-500'}>
                  {isOpen ? 'Answer' : 'Question'}
                </span>
              </div>

              <p className={`mt-2 text-sm font-medium leading-relaxed ${isOpen ? 'text-slate-300' : 'text-white'}`}>
                {card.front}
              </p>

              <div className="mt-auto pt-3">
                {isOpen ? (
                  <p className="animate-fade-up border-t border-white/10 pt-2.5 text-sm leading-relaxed text-indigo-100">
                    {card.back}
                  </p>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 group-hover:text-indigo-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    Reveal answer
                  </span>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
