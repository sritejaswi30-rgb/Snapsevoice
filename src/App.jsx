import { useState } from 'react'
import Header from './components/Header.jsx'
import InputCard from './components/InputCard.jsx'
import StudyOutput from './components/StudyOutput.jsx'

export default function App() {
  // Measured end-to-end generation latency; wired to the API response in the next step.
  const [responseTimeMs] = useState(0)
  const [lastRequest, setLastRequest] = useState(null)

  const handleGenerate = (payload) => {
    setLastRequest({
      ...payload,
      wordCount: payload.text ? payload.text.trim().split(/\s+/).length : 0,
    })
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header responseTimeMs={responseTimeMs} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <InputCard onGenerate={handleGenerate} />
        <StudyOutput lastRequest={lastRequest} />
      </main>

      <footer className="border-t border-white/5 px-4 py-5 text-center text-xs text-slate-600">
        SynapseVoice · frontend preview · backend generation coming next
      </footer>
    </div>
  )
}
