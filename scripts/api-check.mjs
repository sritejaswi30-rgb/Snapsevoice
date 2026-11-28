/**
 * Regression check for POST /api/generate-study-kit.
 *
 * Boots the real Express server, then verifies the request contract, error codes
 * and — when GEMINI_API_KEY is available in the environment — a live Gemini call
 * with the full study kit shape. Exits non-zero on any failure.
 *
 * Run: node scripts/api-check.mjs
 */
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'

const PORT = Number(process.env.CHECK_PORT) || 3123
const BASE = `http://127.0.0.1:${PORT}`
const hasKey = Boolean(process.env.GEMINI_API_KEY)

const passed = []
const failed = []

function check(name, condition, detail = '') {
  if (condition) passed.push(name)
  else failed.push(`${name}${detail ? ` — ${detail}` : ''}`)
}

async function post(path, body) {
  const response = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const payload = await response.json().catch(() => null)
  return { status: response.status, payload }
}

const server = spawn(process.execPath, ['server/index.js'], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
})

let serverLog = ''
server.stdout.on('data', (chunk) => {
  serverLog += chunk.toString()
})
server.stderr.on('data', (chunk) => {
  serverLog += chunk.toString()
})

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`${BASE}/api/health`)
      if (response.ok) return true
    } catch {
      /* not up yet */
    }
    await delay(250)
  }
  return false
}

try {
  const up = await waitForServer()
  check('server boots and answers /api/health', up, serverLog.slice(0, 300))
  if (!up) throw new Error('server did not start')

  // --- health -----------------------------------------------------------
  const health = await (await fetch(`${BASE}/api/health`)).json()
  check('health reports the Gemini model', health.model === 'gemini-2.5-flash', String(health.model))
  check(
    'health reports key configuration honestly',
    health.geminiConfigured === hasKey,
    `expected ${hasKey}, got ${health.geminiConfigured}`,
  )

  // --- validation -------------------------------------------------------
  const empty = await post('/api/generate-study-kit', {})
  check('empty body → 400', empty.status === 400, `got ${empty.status}`)
  check('empty body → invalid_request code', empty.payload?.error?.code === 'invalid_request', JSON.stringify(empty.payload))

  const shortText = await post('/api/generate-study-kit', { text: 'hi' })
  check('too-short text → 400', shortText.status === 400, `got ${shortText.status}`)

  const badMime = await post('/api/generate-study-kit', {
    audioBase64: 'A'.repeat(200),
    mimeType: 'video/mp4',
  })
  check('non-audio mimeType → 400', badMime.status === 400, `got ${badMime.status}`)
  check('non-audio mimeType → invalid_mime_type', badMime.payload?.error?.code === 'invalid_mime_type', JSON.stringify(badMime.payload))

  const oversized = await post('/api/generate-study-kit', {
    audioBase64: 'A'.repeat(26 * 1024 * 1024),
    mimeType: 'audio/webm',
  })
  check('oversized audio rejected with 413', oversized.status === 413, `got ${oversized.status}`)

  // --- generation -------------------------------------------------------
  const notes =
    'Photosynthesis is the process plants use to convert light energy into chemical energy. ' +
    'Chlorophyll in chloroplasts absorbs sunlight, water is split through photolysis releasing oxygen, ' +
    'and the Calvin cycle fixes carbon dioxide into glucose. It happens in two stages: the light-dependent ' +
    'reactions in the thylakoid membranes and the light-independent Calvin cycle in the stroma.'

  const generation = await post('/api/generate-study-kit', { text: notes })

  if (!hasKey) {
    check('missing GEMINI_API_KEY → 503', generation.status === 503, `got ${generation.status}`)
    check(
      'missing key → missing_api_key code',
      generation.payload?.error?.code === 'missing_api_key',
      JSON.stringify(generation.payload),
    )
  } else {
    check('live generation → 200', generation.status === 200, `got ${generation.status} ${JSON.stringify(generation.payload)?.slice(0, 300)}`)

    const kit = generation.payload?.studyKit
    check('response has processingTimeMs', typeof generation.payload?.processingTimeMs === 'number' && generation.payload.processingTimeMs > 0, String(generation.payload?.processingTimeMs))
    check('response reports inputMode=text', generation.payload?.inputMode === 'text', String(generation.payload?.inputMode))
    check('kit has title', typeof kit?.title === 'string' && kit.title.length > 0)
    check('kit has summary', typeof kit?.summary === 'string' && kit.summary.length > 0)
    check('kit has notes sections', Array.isArray(kit?.notes) && kit.notes.length > 0)
    check(
      'notes sections shaped {heading, points[]}',
      (kit?.notes ?? []).every((s) => typeof s.heading === 'string' && Array.isArray(s.points) && s.points.length > 0),
    )
    check('mermaidDiagram starts with graph TD', /^graph TD/i.test(kit?.mermaidDiagram ?? ''), String(kit?.mermaidDiagram).slice(0, 60))
    check('at least 5 flashcards', Array.isArray(kit?.flashcards) && kit.flashcards.length >= 5, String(kit?.flashcards?.length))
    check(
      'flashcards shaped {front, back}',
      (kit?.flashcards ?? []).every((c) => c.front && c.back),
    )
    check('5 quiz questions', kit?.quiz?.length === 5, String(kit?.quiz?.length))
    check(
      'quiz items shaped with valid correctIndex',
      (kit?.quiz ?? []).every(
        (q) => q.question && Array.isArray(q.options) && q.options.length >= 2 && Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < q.options.length,
      ),
    )
    check('4 slides', kit?.slides?.length === 4, String(kit?.slides?.length))
    check(
      'slides shaped {title, narration, visualKeyword}',
      (kit?.slides ?? []).every((s) => s.title && s.narration && s.visualKeyword),
    )
    console.log(`\nLive Gemini title: ${kit?.title} (${generation.payload?.processingTimeMs}ms)`)
  }

  // --- static shell -----------------------------------------------------
  const page = await fetch(`${BASE}/`)
  const html = await page.text()
  check('SPA shell served at /', page.ok && /SynapseVoice/.test(html), `status ${page.status}`)

  const unknownApi = await fetch(`${BASE}/api/does-not-exist`)
  check('unknown API route is not the SPA shell', unknownApi.status === 404, `got ${unknownApi.status}`)
} catch (error) {
  failed.push(`unexpected error: ${error.message}`)
} finally {
  server.kill('SIGTERM')
  await delay(200)
  if (!server.killed) server.kill('SIGKILL')
}

console.log(`\n${passed.length} passed, ${failed.length} failed`)
for (const name of passed) console.log(`  ok   ${name}`)
for (const name of failed) console.log(`  FAIL ${name}`)
process.exit(failed.length === 0 ? 0 : 1)
