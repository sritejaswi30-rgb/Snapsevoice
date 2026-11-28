import { useCallback, useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import Header from './components/Header.jsx'
import InputCard from './components/InputCard.jsx'
import StudyOutput from './components/StudyOutput.jsx'
import { generateStudyKit } from './lib/api.js'

/** "gemini-3.8-flash" → "Gemini 3.8 Flash" for the footer label. */
function prettifyModel(id) {
  if (!id) return 'Gemini 2.5 Flash'
  return id
    .replace(/^gemini-/i, 'Gemini ')
    .replace(/-/g, ' ')
    .replace(/\bflash\b/gi, 'Flash')
    .replace(/\bpro\b/gi, 'Pro')
    .trim()
}

export default function App() {
  const [responseTimeMs, setResponseTimeMs] = useState(0)
  const [studyKit, setStudyKit] = useState(null)
  const [inputMode, setInputMode] = useState('text')
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState(null)
  const [model, setModel] = useState('')

  const handleGenerate = useCallback(async (payload) => {
    setError(null)
    setIsGenerating(true)
    try {
      const data = await generateStudyKit({
        mode: payload.mode,
        text: payload.text,
        audio: payload.audio,
        mimeType: payload.mimeType,
      })
      setStudyKit(data.studyKit)
      setInputMode(data.inputMode ?? payload.mode)
      setResponseTimeMs(Math.round(Number(data.processingTimeMs) || 0))
      setModel(data.model || '')
    } catch (err) {
      setError({ message: err?.message || 'Generation failed. Please try again.', code: err?.code })
    } finally {
      setIsGenerating(false)
    }
  }, [])

  return (
    <div className="flex min-h-screen flex-col">
      <Header responseTimeMs={responseTimeMs} isGenerating={isGenerating} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <InputCard onGenerate={handleGenerate} isGenerating={isGenerating} />

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-3 rounded-2xl border border-rose-400/25 bg-rose-400/10 px-4 py-3.5 text-sm text-rose-100"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            <div className="flex-1">
              <p className="font-medium text-rose-200">Study kit generation failed</p>
              <p className="mt-0.5 text-rose-100/80">{error.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="rounded-lg p-1 text-rose-200/70 transition hover:bg-rose-400/10 hover:text-rose-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <StudyOutput studyKit={studyKit} isGenerating={isGenerating} inputMode={inputMode} />
      </main>

      <footer className="border-t border-white/5 px-4 py-5 text-center text-xs text-slate-600">
        SynapseVoice · {prettifyModel(model)} · voice &amp; text study kits
      </footer>
    </div>
  )
}
