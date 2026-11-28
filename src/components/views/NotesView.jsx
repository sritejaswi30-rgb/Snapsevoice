import { useState } from 'react'
import { BookOpen, ImageOff, Lightbulb, Microscope, Atom, FlaskConical, Globe2, Sigma } from 'lucide-react'

const SECTION_ICONS = [Lightbulb, Microscope, Atom, FlaskConical, Globe2, Sigma]

/** Renders **bold** spans inside a bullet without pulling in a markdown lib. */
function InlineText({ text }) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g)
  return (
    <>
      {parts.map((part, index) =>
        part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
          <strong key={index} className="font-semibold text-white">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  )
}

function DiagramCard({ heading, index }) {
  const Icon = SECTION_ICONS[index % SECTION_ICONS.length]
  return (
    <div className="relative flex h-full min-h-[132px] flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-indigo-500/15 via-sky-500/10 to-transparent p-4">
      <div
        className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-indigo-400/10 blur-2xl"
        aria-hidden="true"
      />
      <span className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/[0.06] text-indigo-200">
        <Icon className="h-4.5 w-4.5" strokeWidth={1.8} />
      </span>
      <div>
        <p className="text-xs uppercase tracking-wide text-indigo-300/80">Visual</p>
        <p className="mt-0.5 text-sm font-medium leading-snug text-slate-200">{heading}</p>
      </div>
    </div>
  )
}

function SectionImage({ section, index }) {
  const [failed, setFailed] = useState(false)

  if (!section.imageUrl || failed) {
    return <DiagramCard heading={section.heading} index={index} />
  }

  return (
    <figure className="group relative h-full min-h-[132px] overflow-hidden rounded-xl border border-white/10 bg-ink-900">
      <img
        src={section.imageUrl}
        alt={section.imageTitle || section.heading}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
      />
      <figcaption className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-t from-ink-950 via-ink-950/70 to-transparent px-3 pb-2 pt-6 text-[10px] text-slate-400">
        <ImageOff className="hidden" aria-hidden="true" />
        <span className="truncate">{section.imageTitle || section.heading}</span>
        <span className="ml-auto shrink-0 text-slate-500">Wikipedia</span>
      </figcaption>
    </figure>
  )
}

/** Notes tab: title, summary and image-backed sections with bullet points. */
export default function NotesView({ studyKit }) {
  const { title, summary, notes = [] } = studyKit
  const pointCount = notes.reduce((total, section) => total + section.points.length, 0)

  return (
    <div className="animate-fade-up space-y-5">
      <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-transparent p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-2.5 py-0.5 font-medium text-indigo-200">
            <BookOpen className="h-3.5 w-3.5" />
            Study notes
          </span>
          <span>{notes.length} sections</span>
          <span aria-hidden="true">·</span>
          <span>{pointCount} key points</span>
        </div>
        <h3 className="mt-3 text-xl font-bold tracking-tight text-white sm:text-2xl">{title}</h3>
        {summary && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">{summary}</p>}
      </div>

      <div className="space-y-4">
        {notes.map((section, index) => (
          <article
            key={`${section.heading}-${index}`}
            className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5"
          >
            <div className="flex flex-col gap-4 sm:flex-row">
              <div className="min-w-0 flex-1">
                <h4 className="flex items-center gap-2.5 text-base font-semibold text-white">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-indigo-500/20 text-xs font-bold text-indigo-200">
                    {index + 1}
                  </span>
                  {section.heading}
                </h4>
                <ul className="mt-3 space-y-2">
                  {section.points.map((point, pointIndex) => (
                    <li key={pointIndex} className="flex gap-2.5 text-sm leading-relaxed text-slate-300">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400/70"
                        aria-hidden="true"
                      />
                      <span>
                        <InlineText text={point} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="w-full shrink-0 sm:w-48 lg:w-56">
                <SectionImage section={section} index={index} />
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
