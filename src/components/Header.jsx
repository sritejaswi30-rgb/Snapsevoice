import { AudioLines, Activity, Sparkles, Loader2 } from 'lucide-react'

/**
 * Top bar: app identity on the left, live status badge on the right.
 * `responseTimeMs` is the last measured server-side generation latency.
 */
export default function Header({ responseTimeMs = 0, isGenerating = false }) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-ink-950/70 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <span className="relative grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-sky-500 shadow-glow">
            <AudioLines className="h-5 w-5 text-white" strokeWidth={2.2} />
          </span>
          <div className="leading-tight">
            <h1 className="flex items-center gap-2 text-lg font-bold tracking-tight text-white sm:text-xl">
              SynapseVoice
              <Sparkles className="h-4 w-4 text-indigo-300/80" />
            </h1>
            <p className="hidden text-xs text-slate-400 sm:block">
              Voice &amp; text study kits, generated in one pass
            </p>
          </div>
        </div>

        <div
          className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition sm:px-4 sm:text-sm ${
            isGenerating
              ? 'border-indigo-400/30 bg-indigo-500/10 text-indigo-200'
              : 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
          }`}
          aria-live="polite"
          aria-label={`Response Time: ${responseTimeMs} milliseconds`}
        >
          {isGenerating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Activity className="h-3.5 w-3.5" />
          )}
          <span className="whitespace-nowrap">
            Response Time:{' '}
            <span className={`font-semibold ${isGenerating ? 'text-indigo-100' : 'text-emerald-200'}`}>
              {isGenerating ? '…' : `${responseTimeMs}ms`}
            </span>
          </span>
        </div>
      </div>
    </header>
  )
}
