import { useRef, useState } from 'react'
import { FileText, Workflow, Layers, ListChecks, Film, Construction } from 'lucide-react'

export const OUTPUT_TABS = [
  {
    id: 'notes',
    label: 'Notes',
    icon: FileText,
    heading: 'Structured notes',
    description: 'Clean, sectioned notes with key terms and summaries will be rendered here.',
    hint: 'Headings, bullet points and highlighted definitions from your input.',
  },
  {
    id: 'flowchart',
    label: 'Flowchart',
    icon: Workflow,
    heading: 'Concept flowchart',
    description: 'A step-by-step visual map of how the ideas in your notes connect.',
    hint: 'Nodes, arrows and decision points generated from the topic flow.',
  },
  {
    id: 'flashcards',
    label: 'Flashcards',
    icon: Layers,
    heading: 'Flashcards',
    description: 'Flip-through question and answer cards for active recall.',
    hint: 'Front/back cards with "tap to reveal" answers.',
  },
  {
    id: 'quiz',
    label: 'Quiz',
    icon: ListChecks,
    heading: 'Practice quiz',
    description: 'Multiple-choice questions with instant answer checking.',
    hint: 'Scored questions with explanations for each answer.',
  },
  {
    id: 'media',
    label: 'PDF & Video',
    icon: Film,
    heading: 'PDF & video export',
    description: 'Download your study kit as a PDF and a narrated video summary.',
    hint: 'Downloadable PDF and playable video walkthrough.',
  },
]

function EmptyState({ tab }) {
  const Icon = tab.icon
  return (
    <div className="animate-fade-up flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-14 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-indigo-500/10 text-indigo-300">
        <Icon className="h-6 w-6" />
      </span>
      <h3 className="mt-4 text-base font-semibold text-white">{tab.heading}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-400">{tab.description}</p>
      <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-slate-500">
        <Construction className="h-3.5 w-3.5" />
        {tab.hint}
      </p>
      <p className="mt-5 text-xs text-slate-600">Waiting on the Node.js generation API</p>
    </div>
  )
}

/** Five-tab study output area. Content is intentionally empty until the API exists. */
export default function StudyOutput({ lastRequest }) {
  const [active, setActive] = useState(OUTPUT_TABS[0].id)
  const tabRefs = useRef([])
  const activeTab = OUTPUT_TABS.find((tab) => tab.id === active) ?? OUTPUT_TABS[0]

  const handleKeyDown = (event, index) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End']
    if (!keys.includes(event.key)) return
    event.preventDefault()
    let next = index
    if (event.key === 'ArrowRight') next = (index + 1) % OUTPUT_TABS.length
    if (event.key === 'ArrowLeft') next = (index - 1 + OUTPUT_TABS.length) % OUTPUT_TABS.length
    if (event.key === 'Home') next = 0
    if (event.key === 'End') next = OUTPUT_TABS.length - 1
    setActive(OUTPUT_TABS[next].id)
    tabRefs.current[next]?.focus()
  }

  return (
    <section className="surface mt-6 p-5 sm:p-7" aria-labelledby="output-heading">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="output-heading" className="text-base font-semibold text-white sm:text-lg">
            Study output
          </h2>
          <p className="mt-0.5 text-sm text-slate-400">
            Five formats generated from a single input.
          </p>
        </div>
        <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-slate-500">
          Empty state · no kit generated
        </span>
      </div>

      {lastRequest && (
        <p className="mb-5 rounded-xl border border-indigo-400/25 bg-indigo-500/10 px-3.5 py-2.5 text-sm text-indigo-100">
          Captured {lastRequest.mode === 'voice' ? 'a voice note' : 'text notes'} —{' '}
          {lastRequest.mode === 'voice'
            ? `${lastRequest.durationSeconds}s of audio`
            : `${lastRequest.wordCount} words`}
          . Generation wires up in the next step (Node.js API), so the tabs below stay as placeholders.
        </p>
      )}

      <div
        role="tablist"
        aria-label="Study kit outputs"
        className="flex gap-1.5 overflow-x-auto rounded-xl border border-white/10 bg-ink-900/70 p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {OUTPUT_TABS.map((tab, index) => {
          const Icon = tab.icon
          const selected = tab.id === active
          return (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[index] = node
              }}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={`inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                selected
                  ? 'bg-white/10 text-white shadow-inner shadow-white/5'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
              }`}
            >
              <Icon className={`h-4 w-4 ${selected ? 'text-indigo-300' : 'text-slate-500'}`} />
              {tab.label}
            </button>
          )
        })}
      </div>

      <div
        role="tabpanel"
        id={`panel-${activeTab.id}`}
        aria-labelledby={`tab-${activeTab.id}`}
        className="mt-5"
      >
        <EmptyState tab={activeTab} />
      </div>
    </section>
  )
}
