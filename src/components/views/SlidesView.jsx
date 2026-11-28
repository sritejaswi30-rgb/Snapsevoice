import { Film, Play, Clock3 } from 'lucide-react'

/** PDF & Video tab: the four narration slides the video is built from. */
export default function SlidesView({ slides = [], title = 'Study kit' }) {
  if (slides.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-white/12 bg-white/[0.02] px-5 py-10 text-center text-sm text-slate-400">
        No slides were returned for this input. Try generating again with more detail.
      </p>
    )
  }

  return (
    <div className="animate-fade-up space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
        <p className="flex items-center gap-2 text-sm text-slate-300">
          <Film className="h-4 w-4 text-indigo-300" />
          <span className="font-medium text-white">Video storyboard</span>
          <span className="text-slate-500">· {slides.length} slides ready</span>
        </p>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-xs text-slate-500">
          <Clock3 className="h-3.5 w-3.5" />
          PDF &amp; video export comes next
        </span>
      </div>

      <ol className="space-y-3">
        {slides.map((slide, index) => (
          <li
            key={`${slide.title}-${index}`}
            className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:flex-row sm:items-start sm:p-5"
          >
            <div className="flex h-24 w-full shrink-0 flex-col justify-between rounded-xl border border-white/10 bg-gradient-to-br from-indigo-500/20 via-sky-500/10 to-transparent p-3 sm:w-40">
              <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-indigo-300/80">
                <Play className="h-3 w-3" />
                Slide {index + 1}
              </span>
              <p className="text-sm font-semibold leading-snug text-white">{slide.visualKeyword || title}</p>
            </div>

            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-semibold text-white">{slide.title}</h4>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{slide.narration}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
