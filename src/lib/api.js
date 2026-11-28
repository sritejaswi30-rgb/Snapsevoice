/** Client for the SynapseVoice generation API. No API keys live here. */

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'network_error' } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

/** Convert a recorded Blob to raw base64 (no data: prefix). */
export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const comma = result.indexOf(',')
      resolve(comma >= 0 ? result.slice(comma + 1) : result)
    }
    reader.onerror = () => reject(new ApiError('Could not read the recorded audio.', { code: 'file_read_failed' }))
    reader.readAsDataURL(blob)
  })
}

/**
 * POST /api/generate-study-kit
 * @param {{ mode: 'voice'|'text', text?: string, audio?: Blob|null, mimeType?: string }} input
 * @returns {Promise<{ studyKit: object, processingTimeMs: number, inputMode: string }>}
 */
export async function generateStudyKit({ mode, text = '', audio = null, mimeType = '' }) {
  const body = {}

  if (mode === 'voice' && audio) {
    body.audioBase64 = await blobToBase64(audio)
    body.mimeType = mimeType || audio.type || 'audio/webm'
  } else {
    body.text = text
  }

  let response
  try {
    response = await fetch('/api/generate-study-kit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw new ApiError('Could not reach the server. Check your connection and try again.')
  }

  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    throw new ApiError(payload?.error?.message || `Generation failed (HTTP ${response.status}).`, {
      status: response.status,
      code: payload?.error?.code || 'request_failed',
    })
  }

  if (!payload?.studyKit) {
    throw new ApiError('The server returned an unexpected response.', { status: response.status })
  }

  return payload
}
