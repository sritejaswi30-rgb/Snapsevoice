import { useEffect, useId, useState } from 'react'
import { Workflow, TriangleAlert } from 'lucide-react'

/** Flowchart tab: renders the model's Mermaid string with the mermaid library. */
export default function FlowchartView({ diagram }) {
  const reactId = useId()
  const [svg, setSvg] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    const renderId = `mermaid-${reactId.replace(/[^a-zA-Z0-9]/g, '')}`

    async function render() {
      setFailed(false)
      setSvg('')
      try {
        // Loaded on demand so mermaid stays out of the initial bundle.
        const mermaid = (await import('mermaid')).default
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'dark',
          fontFamily: 'inherit',
          themeVariables: {
            background: 'transparent',
            primaryColor: '#1e293b',
            primaryTextColor: '#e2e8f0',
            primaryBorderColor: '#6366f1',
            lineColor: '#818cf8',
            secondaryColor: '#312e81',
            tertiaryColor: '#0f172a',
          },
          flowchart: { curve: 'basis', htmlLabels: false, padding: 12 },
        })
        const { svg: markup } = await mermaid.render(renderId, diagram)
        if (!cancelled) setSvg(markup)
      } catch {
        if (!cancelled) setFailed(true)
      }
    }

    if (diagram) render()
    return () => {
      cancelled = true
    }
  }, [diagram, reactId])

  if (failed) {
    return (
      <div className="animate-fade-up rounded-2xl border border-amber-400/25 bg-amber-400/10 p-5">
        <p className="flex items-center gap-2 text-sm font-medium text-amber-200">
          <TriangleAlert className="h-4 w-4" />
          The diagram could not be rendered
        </p>
        <pre className="mt-3 overflow-x-auto rounded-xl border border-white/10 bg-ink-900 p-4 text-xs text-slate-300">
          {diagram}
        </pre>
      </div>
    )
  }

  return (
    <div className="animate-fade-up rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-2 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-2.5 py-0.5 font-medium text-indigo-200">
          <Workflow className="h-3.5 w-3.5" />
          Concept map
        </span>
        <span>Mermaid flowchart · top-down</span>
      </div>

      {svg ? (
        <div
          className="mermaid-canvas overflow-x-auto rounded-xl border border-white/5 bg-ink-900/60 p-4"
          // Mermaid output is sanitised by securityLevel: 'strict'.
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="flex min-h-[240px] items-center justify-center rounded-xl border border-white/5 bg-ink-900/60">
          <span className="inline-flex items-center gap-2 text-sm text-slate-500">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-400/40 border-t-indigo-300" />
            Drawing diagram…
          </span>
        </div>
      )}
    </div>
  )
}
