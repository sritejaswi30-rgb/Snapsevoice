/**
 * Study kit generation pipeline.
 *
 * 1. validate the incoming text / base64 audio payload
 * 2. ask Gemini 2.5 Flash for one structured JSON object (responseMimeType: application/json)
 * 3. normalise + repair the model output so the client always gets usable shapes
 * 4. enrich each notes section with an educational image from Wikipedia
 *
 * The API key is read from process.env.GEMINI_API_KEY only — it never reaches the client.
 */

// The requested model is tried first; Gemini retires models for new API keys,
// so a supported fallback serves the request when the requested one is gone.
const REQUESTED_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash'
const MODEL_CANDIDATES = [
  ...new Set([
    REQUESTED_MODEL,
    'gemini-2.5-flash',
    'gemini-3.8-flash',
    'gemini-3.1-flash-lite',
    'gemini-2.5-flash-lite',
  ]),
]
const GEMINI_TIMEOUT_MS = 45_000

// Model is gone, or temporarily overloaded → another candidate may still answer.
const RETRYABLE_STATUS = new Set([500, 502, 503, 504])
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const geminiUrl = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`

let activeModel = REQUESTED_MODEL

/** The model that actually served the most recent successful generation. */
export function getActiveModel() {
  return activeModel
}

const MAX_AUDIO_BYTES = 18 * 1024 * 1024 // Gemini inline_data ceiling is ~20 MB
const MAX_TEXT_CHARS = 60_000

const AUDIO_MIME = /^audio\/[a-z0-9.+-]+$/i

/** Error carrying the HTTP status + machine code the route should return. */
export class StudyKitError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'StudyKitError'
    this.status = status
    this.code = code
  }
}

/* ------------------------------------------------------------------ */
/* Response schema — forces a single structured JSON object            */
/* ------------------------------------------------------------------ */

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    summary: { type: 'STRING' },
    notes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          heading: { type: 'STRING' },
          points: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['heading', 'points'],
      },
    },
    mermaidDiagram: { type: 'STRING' },
    flashcards: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          front: { type: 'STRING' },
          back: { type: 'STRING' },
        },
        required: ['front', 'back'],
      },
    },
    quiz: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          question: { type: 'STRING' },
          options: { type: 'ARRAY', items: { type: 'STRING' } },
          correctIndex: { type: 'INTEGER' },
          explanation: { type: 'STRING' },
        },
        required: ['question', 'options', 'correctIndex', 'explanation'],
      },
    },
    slides: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          narration: { type: 'STRING' },
          visualKeyword: { type: 'STRING' },
        },
        required: ['title', 'narration', 'visualKeyword'],
      },
    },
  },
  required: ['title', 'summary', 'notes', 'mermaidDiagram', 'flashcards', 'quiz', 'slides'],
}

const PROMPT_RULES = `Rules:
- title: 3-7 words, names the topic (no "Study Kit" prefix).
- summary: 2-3 sentences an exam candidate could read in ten seconds.
- notes: 3-6 sections. heading is 2-6 words. points holds 3-5 bullets, each a complete, factual sentence that teaches something specific (definitions, mechanisms, formulas, causes).
- mermaidDiagram: a valid Mermaid flowchart beginning with "graph TD". 6-12 nodes, ids A, B, C…, labels in square brackets like A[Light energy]. Use --> arrows only. No parentheses, quotes, semicolons, styling or subgraphs inside labels.
- flashcards: at least 5 cards (aim for 6-8). front is a question or prompt, back is a concise answer.
- quiz: exactly 5 multiple-choice questions, 4 options each, correctIndex is 0-3, explanation is 1-2 sentences.
- slides: exactly 4 slides. title is short, narration is 2-4 spoken sentences for a video voice-over, visualKeyword is 1-3 words describing the image for that slide.
- Stay strictly faithful to the supplied material: no invented facts, no outside topics.`

function buildPrompt(inputMode) {
  if (inputMode === 'voice') {
    return `You are an expert study-kit generator for students.

The attached audio is a student's spoken explanation of a topic. Listen to it, work out the subject, then build a complete study kit from what was said. Fix obvious transcription slips silently.

Return ONE JSON object matching the required schema.
${PROMPT_RULES}`
  }

  return `You are an expert study-kit generator for students.

Build a complete study kit from the study notes below.

Return ONE JSON object matching the required schema.
${PROMPT_RULES}`
}

/* ------------------------------------------------------------------ */
/* Input validation                                                    */
/* ------------------------------------------------------------------ */

function normaliseBase64(raw) {
  const value = String(raw).trim()
  const commaIndex = value.startsWith('data:') ? value.indexOf(',') : -1
  return commaIndex >= 0 ? value.slice(commaIndex + 1) : value
}

export function parseInput(body) {
  const source = body && typeof body === 'object' ? body : {}
  const text = typeof source.text === 'string' ? source.text.trim() : ''
  const rawAudio = typeof source.audioBase64 === 'string' ? source.audioBase64.trim() : ''

  if (!text && !rawAudio) {
    throw new StudyKitError(
      400,
      'invalid_request',
      'Send either "text" or a base64 "audioBase64" payload with "mimeType".',
    )
  }

  if (rawAudio) {
    const mimeType = String(source.mimeType || 'audio/webm').trim()
    if (!AUDIO_MIME.test(mimeType)) {
      throw new StudyKitError(400, 'invalid_mime_type', `Unsupported audio mimeType "${mimeType}".`)
    }
    const audioBase64 = normaliseBase64(rawAudio)
    const approxBytes = Math.floor((audioBase64.length * 3) / 4)
    if (approxBytes > MAX_AUDIO_BYTES) {
      throw new StudyKitError(
        413,
        'payload_too_large',
        `Audio payload is ${(approxBytes / 1024 / 1024).toFixed(1)} MB; the limit is ${MAX_AUDIO_BYTES / 1024 / 1024} MB. Record a shorter clip.`,
      )
    }
    if (audioBase64.length < 32) {
      throw new StudyKitError(400, 'invalid_request', 'The audio payload is empty or truncated.')
    }
    return { inputMode: 'voice', mimeType, audioBase64 }
  }

  if (text.length < 3) {
    throw new StudyKitError(400, 'invalid_request', 'The notes text is too short to generate a study kit.')
  }
  if (text.length > MAX_TEXT_CHARS) {
    throw new StudyKitError(
      413,
      'payload_too_large',
      `Notes are ${text.length.toLocaleString()} characters; the limit is ${MAX_TEXT_CHARS.toLocaleString()}.`,
    )
  }
  return { inputMode: 'text', text }
}

/* ------------------------------------------------------------------ */
/* Gemini call                                                         */
/* ------------------------------------------------------------------ */

async function requestGemini({ apiKey, parts, model, withThinkingConfig }) {
  const generationConfig = {
    responseMimeType: 'application/json',
    responseSchema: RESPONSE_SCHEMA,
    temperature: 0.65,
    maxOutputTokens: 8192,
  }
  // 2.5 Flash thinks by default; the kit is structured output, so skip it for latency.
  if (withThinkingConfig) generationConfig.thinkingConfig = { thinkingBudget: 0 }

  const response = await fetch(geminiUrl(model), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig,
    }),
    signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
  })

  const payload = await response.json().catch(() => null)
  return { response, payload }
}

function mapUpstreamError(status, payload) {
  const message =
    payload?.error?.message ||
    (typeof payload === 'string' ? payload : '') ||
    `Gemini request failed with status ${status}.`

  if (status === 429) {
    return new StudyKitError(
      429,
      'rate_limited',
      'Gemini is rate limiting requests for this API key. Wait a few seconds and try again.',
    )
  }
  if (status === 401 || status === 403) {
    return new StudyKitError(
      502,
      'upstream_auth_failed',
      `Gemini rejected the API key (${status}). Check that GEMINI_API_KEY is valid and the Generative Language API is enabled.`,
    )
  }
  if (status === 400) {
    return new StudyKitError(400, 'upstream_invalid_request', message)
  }
  if (RETRYABLE_STATUS.has(status)) {
    return new StudyKitError(
      503,
      'upstream_overloaded',
      'Gemini is temporarily overloaded and could not answer. Please try again in a moment.',
    )
  }
  return new StudyKitError(502, 'upstream_error', `Gemini error ${status}: ${message}`)
}

async function callGemini({ apiKey, parts }) {
  let attempt = null
  let chosenModel = REQUESTED_MODEL
  let lastError = null

  for (const model of MODEL_CANDIDATES) {
    try {
      attempt = await requestGemini({ apiKey, parts, model, withThinkingConfig: true })
    } catch (error) {
      // A stalled candidate must not abort the chain: fall through to the next model.
      const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError'
      lastError = new StudyKitError(
        timedOut ? 504 : 502,
        timedOut ? 'upstream_timeout' : 'upstream_unreachable',
        timedOut
          ? 'Gemini did not answer in time. Try a shorter input.'
          : `Could not reach Gemini: ${error?.message || 'network error'}.`,
      )
      console.warn(`[gemini] ${model} request failed — ${error?.message || error}`)
      continue
    }

    // Older API surfaces reject thinkingConfig; retry once without it.
    if (!attempt.response.ok && attempt.response.status === 400) {
      const detail = attempt.payload?.error?.message || ''
      if (/thinking/i.test(detail)) {
        attempt = await requestGemini({ apiKey, parts, model, withThinkingConfig: false })
      }
    }

    // Overloaded model (5xx): one short retry before falling back to the next candidate.
    if (RETRYABLE_STATUS.has(attempt.response.status)) {
      await sleep(700)
      try {
        attempt = await requestGemini({ apiKey, parts, model, withThinkingConfig: false })
      } catch (error) {
        lastError = new StudyKitError(
          503,
          'upstream_overloaded',
          'Gemini is temporarily overloaded and could not answer. Please try again in a moment.',
        )
        console.warn(`[gemini] ${model} retry failed — ${error?.message || error}`)
        continue
      }
    }

    const status = attempt.response.status
    const detail = attempt.payload?.error?.message || ''
    const modelMissing =
      status === 404 &&
      (!detail || /no longer available|not found|does not exist|not supported|invalid model/i.test(detail))

    // Retired model or saturated capacity → try the next supported candidate.
    if (modelMissing || RETRYABLE_STATUS.has(status)) {
      lastError = mapUpstreamError(status, attempt.payload)
      console.warn(`[gemini] ${model} → ${status}, trying next candidate — ${detail}`)
      continue
    }

    chosenModel = model
    lastError = null
    break
  }

  if (!attempt) {
    throw new StudyKitError(502, 'upstream_error', 'No Gemini model could be attempted.')
  }

  const { response, payload } = attempt
  if (!response.ok) throw lastError || mapUpstreamError(response.status, payload)

  activeModel = chosenModel

  const blockReason = payload?.promptFeedback?.blockReason
  if (blockReason) {
    throw new StudyKitError(
      400,
      'blocked_input',
      `Gemini blocked this input (${blockReason}). Try different notes.`,
    )
  }

  const candidate = payload?.candidates?.[0]
  const finishReason = candidate?.finishReason
  const text = (candidate?.content?.parts ?? [])
    .map((part) => part?.text ?? '')
    .join('')
    .trim()

  if (!text) {
    throw new StudyKitError(
      502,
      'empty_model_output',
      `Gemini returned no content${finishReason ? ` (finishReason: ${finishReason})` : ''}.`,
    )
  }
  if (finishReason === 'MAX_TOKENS') {
    throw new StudyKitError(502, 'output_truncated', 'Gemini ran out of output tokens. Try a shorter input.')
  }
  return text
}

/* ------------------------------------------------------------------ */
/* Normalisation                                                       */
/* ------------------------------------------------------------------ */

function asString(value, fallback = '') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

function asStringArray(value) {
  if (!Array.isArray(value)) return []
  return value.map((item) => asString(item)).filter(Boolean)
}

/** Strip code fences / prose so only the JSON object remains. */
function extractJson(raw) {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = (fenced ? fenced[1] : raw).trim()
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  const candidate = start >= 0 && end > start ? body.slice(start, end + 1) : body
  try {
    return JSON.parse(candidate)
  } catch {
    throw new StudyKitError(502, 'invalid_model_output', 'Gemini returned malformed JSON. Please retry.')
  }
}

function sanitizeLabel(value, fallback) {
  const cleaned = asString(value, fallback)
    .replace(/["'`[\]{}()<>|;]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 60)
  return cleaned || fallback
}

function normaliseMermaid(raw, notes, title) {
  let diagram = asString(raw)
    .replace(/^```(?:mermaid)?/i, '')
    .replace(/```$/, '')
    .trim()

  const startsCorrectly = /^(graph\s+(TD|TB|LR|RL|BT)|flowchart\s+(TD|TB|LR|RL|BT))/i.test(diagram)
  const hasEdge = /-->|---/.test(diagram)

  if (startsCorrectly && hasEdge) {
    diagram = diagram.replace(/^flowchart\s+/i, 'graph ')
    return diagram
  }

  // Deterministic fallback so the Flowchart tab always renders something valid.
  const lines = ['graph TD', `  ROOT["${sanitizeLabel(title, 'Topic')}"]`]
  notes.forEach((section, index) => {
    lines.push(`  ROOT --> S${index}["${sanitizeLabel(section.heading, `Section ${index + 1}`)}"]`)
  })
  return lines.join('\n')
}

function normaliseQuiz(raw) {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => {
      const options = asStringArray(item?.options).slice(0, 4)
      if (!asString(item?.question) || options.length < 2) return null
      let correctIndex = Number.isInteger(item?.correctIndex) ? item.correctIndex : 0
      if (correctIndex < 0 || correctIndex >= options.length) correctIndex = 0
      return {
        question: asString(item.question),
        options,
        correctIndex,
        explanation: asString(item?.explanation),
      }
    })
    .filter(Boolean)
    .slice(0, 5)
}

function normaliseStudyKit(raw, inputMode) {
  const source = raw && typeof raw === 'object' ? raw : {}

  const notes = (Array.isArray(source.notes) ? source.notes : [])
    .map((section) => ({
      heading: asString(section?.heading),
      points: asStringArray(section?.points),
    }))
    .filter((section) => section.heading && section.points.length > 0)
    .slice(0, 8)

  if (notes.length === 0) {
    throw new StudyKitError(502, 'invalid_model_output', 'Gemini returned notes without sections. Please retry.')
  }

  const title = asString(source.title, inputMode === 'voice' ? 'Voice study kit' : 'Study kit')

  const flashcards = (Array.isArray(source.flashcards) ? source.flashcards : [])
    .map((card) => ({ front: asString(card?.front), back: asString(card?.back) }))
    .filter((card) => card.front && card.back)
    .slice(0, 12)

  const slides = (Array.isArray(source.slides) ? source.slides : [])
    .map((slide) => ({
      title: asString(slide?.title),
      narration: asString(slide?.narration),
      visualKeyword: asString(slide?.visualKeyword),
    }))
    .filter((slide) => slide.title && slide.narration)
    .slice(0, 4)

  return {
    title,
    summary: asString(source.summary, notes[0].points[0] ?? ''),
    notes,
    mermaidDiagram: normaliseMermaid(source.mermaidDiagram, notes, title),
    flashcards,
    quiz: normaliseQuiz(source.quiz),
    slides,
  }
}

/* ------------------------------------------------------------------ */
/* Section images (Wikipedia / Wikimedia, key-free and cacheable)      */
/* ------------------------------------------------------------------ */

const imageCache = new Map()
const IMAGE_CACHE_LIMIT = 300

async function findSectionImage(query) {
  const key = query.toLowerCase().trim().slice(0, 120)
  if (!key) return null
  if (imageCache.has(key)) return imageCache.get(key)

  const url =
    'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2' +
    '&generator=search&gsrlimit=1&gsrnamespace=0&prop=pageimages&piprop=thumbnail&pithumbsize=640' +
    `&gsrsearch=${encodeURIComponent(key)}`

  let result = null
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'SynapseVoice/1.0 (educational study kit generator)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(3500),
    })
    if (response.ok) {
      const data = await response.json()
      const page = data?.query?.pages?.[0]
      const thumbnail = page?.thumbnail?.source
      if (thumbnail) {
        result = {
          imageUrl: thumbnail,
          imageTitle: asString(page?.title),
          imageSource: 'Wikipedia',
        }
      }
    }
  } catch {
    result = null
  }

  if (imageCache.size > IMAGE_CACHE_LIMIT) imageCache.clear()
  imageCache.set(key, result)
  return result
}

async function attachSectionImages(notes) {
  const images = await Promise.allSettled(notes.map((section) => findSectionImage(section.heading)))
  return notes.map((section, index) => {
    const found = images[index]?.status === 'fulfilled' ? images[index].value : null
    return found ? { ...section, ...found } : section
  })
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

/**
 * Generate a study kit from validated input.
 * @returns {Promise<{ studyKit: object, inputMode: 'text'|'voice' }>}
 */
/* ------------------------------------------------------------------ */
/* Diagnostics — proves whether the configured key can reach the model */
/* ------------------------------------------------------------------ */

/**
 * Probes the configured key against the live Gemini API.
 * Returns sanitised diagnostics only: never the key itself.
 */
export async function probeGemini() {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return { ok: false, reason: 'missing_api_key', model: REQUESTED_MODEL }

  const result = {
    ok: false,
    model: REQUESTED_MODEL,
    candidates: MODEL_CANDIDATES,
    modelListed: null,
    availableGeminiModels: [],
    generateStatus: null,
    message: null,
  }

  // 1. Can we authenticate at all, and is the model offered to this key?
  try {
    const listRes = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
      headers: { 'x-goog-api-key': apiKey },
      signal: AbortSignal.timeout(20_000),
    })
    const listText = await listRes.text()
    let listData = null
    try {
      listData = JSON.parse(listText)
    } catch {
      listData = null
    }

    if (!listRes.ok) {
      result.listStatus = listRes.status
      result.message = listData?.error?.message || listText.slice(0, 300)
      return result
    }

    const names = (listData?.models ?? []).map((entry) =>
      String(entry?.name || '').replace(/^models\//, ''),
    )
    const usable = MODEL_CANDIDATES.filter((candidate) => names.includes(candidate))
    result.modelListed = usable.length > 0
    result.usableCandidates = usable
    result.availableGeminiModels = names.filter((name) => name.startsWith('gemini')).slice(0, 12)
  } catch (error) {
    result.message = `model list request failed: ${error?.message || error}`
    return result
  }

  // 2. Does an actual generateContent call succeed?
  try {
    const probeModel = (result.usableCandidates && result.usableCandidates[0]) || REQUESTED_MODEL
    const genRes = await fetch(geminiUrl(probeModel), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Reply with the single word: ok' }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 16 },
      }),
      signal: AbortSignal.timeout(30_000),
    })
    const genText = await genRes.text()
    result.generateStatus = genRes.status
    result.generateModel = probeModel

    if (genRes.ok) {
      result.ok = true
      result.sampleReply = genText.slice(0, 160)
    } else {
      let genData = null
      try {
        genData = JSON.parse(genText)
      } catch {
        genData = null
      }
      result.message = genData?.error?.message || genText.slice(0, 300)
    }
  } catch (error) {
    result.message = `generateContent request failed: ${error?.message || error}`
  }

  return result
}

export async function generateStudyKit(body) {
  const apiKey = process.env.GEMINI_API_KEY
  const input = parseInput(body)

  if (!apiKey) {
    throw new StudyKitError(
      503,
      'missing_api_key',
      'GEMINI_API_KEY is not configured on the server. Add it in Settings → Environment variables.',
    )
  }

  const parts = [{ text: buildPrompt(input.inputMode) }]
  if (input.inputMode === 'voice') {
    parts.push({ inline_data: { mime_type: input.mimeType, data: input.audioBase64 } })
  } else {
    parts.push({ text: `Study notes:\n\n${input.text}` })
  }

  const rawText = await callGemini({ apiKey, parts })
  const parsed = extractJson(rawText)
  const studyKit = normaliseStudyKit(parsed, input.inputMode)

  studyKit.notes = await attachSectionImages(studyKit.notes)

  return { studyKit, inputMode: input.inputMode }
}
