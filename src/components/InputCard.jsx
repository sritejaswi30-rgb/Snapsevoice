import { useState } from 'react'
import { Mic, Keyboard, Sparkles, Loader2 } from 'lucide-react'
import VoiceRecorder, { formatDuration } from './VoiceRecorder.jsx'
import TextInput from './TextInput.jsx'

const MODES = [
  { id: 'voice', label: 'Voice Input', icon: Mic },
  { id: 'text', label: 'Text Input', icon: Keyboard },
]

/**
 * Capture card: mode switch, per-mode input surface, and the generate action.
 * Calls onGenerate({ mode, text, audio, durationSeconds }) when the input is usable.
 */
export default function InputCard({ onGenerate, isGenerating = false }) {
  const [mode, setMode] = useState('voice')
  const [text, setText] = useState('')
  const [recording, setRecording] = useState(null)
  const [error, setError] = useState('')

  const canGenerate =
    mode === 'text' ? text.trim().length > 0 : Boolean(recording)

  const handleGenerate = () => {
    if (isGenerating) return
    if (mode === 'text' && !text.trim()) {
      setError('Paste some study notes or pick a sample topic first.')
      return
    }
    if (mode === 'voice' && !recording) {
      setError('Record a short explanation with the mic first.')
      return
    }
    setError('')
    onGenerate?.({
      mode,
      text: mode === 'text' ? text.trim() : '',
      audio: mode === 'voice' ? recording?.blob ?? null : null,
      durationSeconds: mode === 'voice' ? recording?.durationSeconds ?? 0 : 0,
      mimeType: mode === 'voice' ? recording?.mimeType ?? '' : '',
    })
  }

  return (
    <section className="surface p-5 sm:p-7" aria-labelledby="input-heading">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="input-heading" className="text-base font-semibold text-white sm:text-lg">
            Add your study material
          </h2>
          <p className="mt-0.5 text-sm text-slate-400">
            Record yourself explaining a topic, or paste your notes.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Input mode"
          className="flex items-center gap-1 rounded-xl border border-white/10 bg-ink-900/80 p-1"
        >
          {MODES.map(({ id, label, icon: Icon }) => {
            const active = mode === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setMode(id)
                  setError('')
                }}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'bg-indigo-500 text-white shadow-[0_8px_24px_-12px_rgba(99,102,241,1)]'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden xs:inline sm:inline">{label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div role="tabpanel" aria-label={mode === 'voice' ? 'Voice Input' : 'Text Input'}>
        {mode === 'voice' ? (
          <VoiceRecorder onRecordingChange={setRecording} />
        ) : (
          <TextInput value={text} onChange={setText} disabled={isGenerating} />
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-rose-400/25 bg-rose-400/10 px-3.5 py-2.5 text-sm text-rose-200">
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          {mode === 'voice'
            ? recording
              ? `Voice note ready · ${formatDuration(recording.durationSeconds)}`
              : 'No audio captured yet'
            : text.trim()
              ? `${text.trim().split(/\s+/).length} words ready`
              : 'No notes pasted yet'}
        </p>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={isGenerating || !canGenerate}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-indigo-500 to-sky-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_40px_-18px_rgba(79,70,229,1)] transition hover:from-indigo-400 hover:via-indigo-400 hover:to-sky-400 disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Generate Study Kit
            </>
          )}
        </button>
      </div>
    </section>
  )
}
