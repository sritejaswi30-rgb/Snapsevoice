import { useCallback, useEffect, useRef, useState } from 'react'
import { Mic, Square, Trash2, Volume2, AlertTriangle, RotateCcw } from 'lucide-react'

export function formatDuration(totalSeconds) {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

/**
 * Voice capture panel: MediaRecorder start/stop, live timer, playback player.
 * Emits `{ blob, url, durationSeconds }` (or null when cleared) via onRecordingChange.
 */
export default function VoiceRecorder({ onRecordingChange }) {
  const [isRecording, setIsRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [recording, setRecording] = useState(null)
  const [error, setError] = useState('')

  const recorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const urlRef = useRef(null)
  const elapsedRef = useRef(0)

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }, [])

  // Live recording timer.
  useEffect(() => {
    if (!isRecording) return undefined
    const id = window.setInterval(() => {
      elapsedRef.current += 1
      setElapsed(elapsedRef.current)
    }, 1000)
    return () => window.clearInterval(id)
  }, [isRecording])

  // Release the microphone and object URL when the panel unmounts.
  useEffect(() => {
    return () => {
      stopTracks()
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    }
  }, [stopTracks])

  const startRecording = async () => {
    setError('')
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('This browser does not expose microphone capture (MediaRecorder is unavailable).')
      return
    }
    if (typeof window.MediaRecorder === 'undefined') {
      setError('MediaRecorder is not supported in this browser. Try Chrome, Edge or Firefox.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []

      const recorder = new MediaRecorder(stream)
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type: mimeType })
        const durationSeconds = elapsedRef.current

        if (urlRef.current) URL.revokeObjectURL(urlRef.current)
        const url = URL.createObjectURL(blob)
        urlRef.current = url

        const next = { blob, url, durationSeconds, mimeType, size: blob.size }
        setRecording(next)
        onRecordingChange?.(next)
        stopTracks()
      }

      recorder.start()
      recorderRef.current = recorder
      elapsedRef.current = 0
      setElapsed(0)
      setIsRecording(true)
    } catch (err) {
      stopTracks()
      const denied = err?.name === 'NotAllowedError' || err?.name === 'SecurityError'
      setError(
        denied
          ? 'Microphone permission was blocked. Allow mic access in your browser, then try again.'
          : `Could not start recording: ${err?.message || 'unknown microphone error'}.`,
      )
      setIsRecording(false)
    }
  }

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    }
    recorderRef.current = null
    setIsRecording(false)
  }

  const clearRecording = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null
    chunksRef.current = []
    elapsedRef.current = 0
    setElapsed(0)
    setRecording(null)
    setError('')
    onRecordingChange?.(null)
  }

  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-transparent px-5 py-7 text-center">
        <div className="relative">
          {isRecording && (
            <span className="absolute inset-0 -m-2 rounded-full bg-rose-500/40 animate-pulse-ring" aria-hidden="true" />
          )}
          <button
            type="button"
            onClick={isRecording ? stopRecording : startRecording}
            aria-pressed={isRecording}
            aria-label={isRecording ? 'Stop recording' : 'Start recording'}
            className={`relative grid h-20 w-20 place-items-center rounded-full border transition focus-visible:outline-none ${
              isRecording
                ? 'border-rose-400/60 bg-rose-500 text-white shadow-[0_0_50px_-10px_rgba(244,63,94,0.9)] hover:bg-rose-400'
                : 'border-white/15 bg-white/[0.06] text-indigo-200 hover:border-indigo-400/50 hover:bg-indigo-500/15 hover:text-white'
            }`}
          >
            {isRecording ? (
              <Square className="h-7 w-7" fill="currentColor" strokeWidth={1.5} />
            ) : (
              <Mic className="h-8 w-8" strokeWidth={1.9} />
            )}
          </button>
        </div>

        <div className="space-y-1">
          <p className="text-sm font-semibold text-white">
            {isRecording ? 'Recording… tap to stop' : recording ? 'Recording saved' : 'Tap the mic to record'}
          </p>
          <div className="flex items-center justify-center gap-2 text-slate-400">
            {isRecording && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
                REC
              </span>
            )}
            <span
              className="font-mono text-2xl font-semibold tabular-nums text-white"
              aria-label={`Recording time ${formatDuration(elapsed)}`}
            >
              {formatDuration(isRecording ? elapsed : (recording?.durationSeconds ?? elapsed))}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {isRecording ? 'Speak clearly — we capture audio only.' : 'Audio stays in your browser until you generate.'}
          </p>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-2.5 text-sm text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      )}

      {recording && !isRecording && (
        <div className="animate-fade-up space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <Volume2 className="h-4 w-4 text-indigo-300" />
              Playback
            </p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={startRecording} className="ghost-btn px-2.5 py-1.5 text-xs">
                <RotateCcw className="h-3.5 w-3.5" />
                Re-record
              </button>
              <button
                type="button"
                onClick={clearRecording}
                className="ghost-btn px-2.5 py-1.5 text-xs hover:border-rose-400/40 hover:text-rose-200"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          </div>
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <audio
            src={recording.url}
            controls
            preload="metadata"
            aria-label="Recorded audio playback"
            className="w-full rounded-xl bg-ink-900/80"
          />
          <p className="text-xs text-slate-500">
            {formatDuration(recording.durationSeconds)} captured · {(recording.size / 1024).toFixed(1)} KB ·{' '}
            {recording.mimeType}
          </p>
        </div>
      )}
    </div>
  )
}
