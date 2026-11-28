import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateStudyKit, getActiveModel, probeGemini, StudyKitError } from './studyKit.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const distDir = path.join(__dirname, '..', 'dist')
const PORT = Number(process.env.PORT) || 3000

const app = express()
app.disable('x-powered-by')

// Audio arrives as base64 JSON, so the default 100kb body limit is far too small.
app.use('/api', express.json({ limit: '25mb' }))

app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.json({
    status: 'ok',
    service: 'synapsevoice',
    version: '0.2.0',
    model: getActiveModel(),
    requestedModel: 'gemini-2.5-flash',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
  })
})

/**
 * GET /api/diagnostics/gemini
 * Reports whether the configured key can authenticate and generate.
 * Returns sanitised upstream detail only — never the key.
 */
app.get('/api/diagnostics/gemini', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  try {
    res.json(await probeGemini())
  } catch (error) {
    res.status(500).json({ ok: false, message: String(error?.message || error) })
  }
})

/**
 * POST /api/generate-study-kit
 * Body: { text } | { audioBase64, mimeType }
 * Returns: { studyKit, processingTimeMs, inputMode }
 */
app.post('/api/generate-study-kit', async (req, res) => {
  const startedAt = Date.now()
  res.setHeader('Cache-Control', 'no-store')

  try {
    const { studyKit, inputMode } = await generateStudyKit(req.body)
    res.json({
      studyKit,
      processingTimeMs: Date.now() - startedAt,
      inputMode,
      model: getActiveModel(),
    })
  } catch (error) {
    const status = error instanceof StudyKitError ? error.status : 500
    const code = error instanceof StudyKitError ? error.code : 'internal_error'
    const message =
      error instanceof StudyKitError
        ? error.message
        : 'Unexpected server error while generating the study kit.'

    // Log every failure so upstream causes are visible in the runtime logs.
    if (error instanceof StudyKitError) {
      console.error(`[generate-study-kit] ${code} (${status}): ${message}`)
    } else {
      console.error('[generate-study-kit] unhandled error:', error)
    }

    res.status(status).json({ error: { code, message } })
  }
})

// Malformed/oversized JSON bodies get a JSON error instead of Express' HTML page.
app.use('/api', (error, _req, res, _next) => {
  const status = error?.status || error?.statusCode || 500
  const code = error?.type === 'entity.too.large' ? 'payload_too_large' : 'invalid_request'
  const message =
    error?.type === 'entity.too.large'
      ? 'The uploaded audio is too large. Record a shorter clip.'
      : 'The request body could not be parsed as JSON.'
  res.status(status >= 400 && status < 600 ? status : 400).json({ error: { code, message } })
})

app.use(
  express.static(distDir, {
    index: false,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache')
      } else {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
      }
    },
  }),
)

// SPA fallback for any non-API route.
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api/')) return next()
  res.setHeader('Cache-Control', 'no-cache')
  res.sendFile(path.join(distDir, 'index.html'))
})

app.listen(PORT, '0.0.0.0', () => {
  console.log(`SynapseVoice listening on http://0.0.0.0:${PORT}`)
})
