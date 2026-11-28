import { FileText, Sparkles, Eraser } from 'lucide-react'

export const SAMPLE_TOPICS = [
  {
    id: 'photosynthesis',
    label: 'Photosynthesis',
    text:
      'Photosynthesis is the process plants use to convert light energy into chemical energy. ' +
      'Chlorophyll in chloroplasts absorbs sunlight, water is split through photolysis releasing oxygen, ' +
      'and the Calvin cycle fixes carbon dioxide into glucose. It happens in two stages: the light-dependent ' +
      'reactions in the thylakoid membranes and the light-independent Calvin cycle in the stroma.',
  },
  {
    id: 'newtons-laws',
    label: "Newton's Laws",
    text:
      "Newton's three laws of motion describe how forces change motion. The first law states an object stays " +
      'at rest or in uniform motion unless acted on by a net force (inertia). The second law relates force, ' +
      'mass and acceleration as F = ma. The third law states every action has an equal and opposite reaction, ' +
      'which explains momentum transfer in collisions and rocket propulsion.',
  },
]

/** Text capture panel: notes textarea plus quick sample topic fillers. */
export default function TextInput({ value, onChange, disabled = false }) {
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0

  return (
    <div className="animate-fade-up space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="study-notes" className="flex items-center gap-2 text-sm font-medium text-slate-200">
            <FileText className="h-4 w-4 text-indigo-300" />
            Paste your study notes
          </label>
          <span className="text-xs tabular-nums text-slate-500">{wordCount} words</span>
        </div>
        <textarea
          id="study-notes"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          rows={7}
          placeholder="Paste lecture notes, a chapter summary, or any topic you want turned into notes, a flowchart, flashcards and a quiz…"
          className="w-full resize-y rounded-2xl border border-white/10 bg-ink-900/70 px-4 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 transition focus:border-indigo-400/60 focus:bg-ink-900 disabled:opacity-60"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
          <Sparkles className="h-3.5 w-3.5" />
          Try a sample
        </span>
        {SAMPLE_TOPICS.map((topic) => (
          <button
            key={topic.id}
            type="button"
            onClick={() => onChange(topic.text)}
            disabled={disabled}
            className="ghost-btn px-3 py-1.5 text-xs hover:border-indigo-400/40 hover:bg-indigo-500/15 hover:text-white disabled:opacity-50"
          >
            {topic.label}
          </button>
        ))}
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => onChange('')}
            disabled={disabled}
            className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-medium text-slate-500 transition hover:text-slate-200 disabled:opacity-50"
          >
            <Eraser className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>
    </div>
  )
}
