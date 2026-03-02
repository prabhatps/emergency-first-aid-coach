/**
 * useGeminiLive — manages the WebSocket connection to the backend,
 * audio capture/playback, and video frame capture.
 */

import { useState, useRef, useCallback, useEffect } from 'react'

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || ''
const WS_URL = BACKEND_URL.replace(/^http/, 'ws')

// Audio settings matching Gemini Live API requirements
const AUDIO_SAMPLE_RATE = 16000
const AUDIO_CHUNK_MS = 100

export function useGeminiLive() {
  const [status, setStatus] = useState('idle') // idle | connecting | connected | error | ended
  const [transcript, setTranscript] = useState([])
  const [currentInstruction, setCurrentInstruction] = useState('')
  const [emergencyType, setEmergencyType] = useState(null)
  const [isAgentSpeaking, setIsAgentSpeaking] = useState(false)

  const wsRef = useRef(null)
  const audioContextRef = useRef(null)
  const micStreamRef = useRef(null)
  const videoStreamRef = useRef(null)
  const videoFrameIntervalRef = useRef(null)
  const audioPlayQueueRef = useRef([])
  const isPlayingRef = useRef(false)

  // ── Audio Playback ──────────────────────────────────────────────────────────

  const playAudioChunk = useCallback(async (audioData, mimeType) => {
    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext({ sampleRate: 24000 })
    }
    const ctx = audioContextRef.current

    try {
      // PCM data from Gemini Live is raw 16-bit signed integers at 24kHz
      const buffer = audioData instanceof ArrayBuffer ? audioData : audioData.buffer
      const int16 = new Int16Array(buffer)
      const float32 = new Float32Array(int16.length)
      for (let i = 0; i < int16.length; i++) {
        float32[i] = int16[i] / 32768.0
      }

      const audioBuffer = ctx.createBuffer(1, float32.length, 24000)
      audioBuffer.copyToChannel(float32, 0)

      const source = ctx.createBufferSource()
      source.buffer = audioBuffer
      source.connect(ctx.destination)
      source.start()
      setIsAgentSpeaking(true)
      source.onended = () => setIsAgentSpeaking(false)
    } catch (err) {
      console.error('Audio playback error:', err)
    }
  }, [])

  // ── Send helpers ────────────────────────────────────────────────────────────

  const sendMessage = useCallback((msg) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg))
    }
  }, [])

  // ── Camera / Video ──────────────────────────────────────────────────────────

  const startVideoCapture = useCallback((videoElement) => {
    if (!videoElement) return

    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 480
    const ctx = canvas.getContext('2d')

    // Send a frame every 2 seconds — enough for visual context without overloading
    videoFrameIntervalRef.current = setInterval(() => {
      if (videoElement.readyState >= 2) {
        ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height)
        canvas.toBlob(
          (blob) => {
            if (!blob) return
            blob.arrayBuffer().then((buf) => {
              const b64 = btoa(String.fromCharCode(...new Uint8Array(buf)))
              sendMessage({ type: 'video_frame', data: b64 })
            })
          },
          'image/jpeg',
          0.7
        )
      }
    }, 2000)
  }, [sendMessage])

  const stopVideoCapture = useCallback(() => {
    clearInterval(videoFrameIntervalRef.current)
  }, [])

  // ── Microphone ──────────────────────────────────────────────────────────────

  const startMicCapture = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    micStreamRef.current = stream

    const ctx = new AudioContext({ sampleRate: AUDIO_SAMPLE_RATE })
    audioContextRef.current = ctx
    const source = ctx.createMediaStreamSource(stream)

    await ctx.audioWorklet.addModule('/audio-processor.js')
    const processor = new AudioWorkletNode(ctx, 'audio-capture-processor')

    processor.port.onmessage = (e) => {
      const pcmData = e.data
      const b64 = btoa(String.fromCharCode(...new Uint8Array(pcmData)))
      sendMessage({ type: 'audio', data: b64 })
    }

    source.connect(processor)
    processor.connect(ctx.destination)
  }, [sendMessage])

  const stopMicCapture = useCallback(() => {
    micStreamRef.current?.getTracks().forEach((t) => t.stop())
  }, [])

  // ── Session Lifecycle ───────────────────────────────────────────────────────

  const startSession = useCallback(async (videoElement) => {
    setStatus('connecting')
    setTranscript([])
    setCurrentInstruction('')
    setEmergencyType(null)

    const ws = new WebSocket(`${WS_URL}/ws/session`)
    wsRef.current = ws

    ws.onopen = async () => {
      setStatus('connected')
      await startMicCapture()
      startVideoCapture(videoElement)
    }

    ws.onmessage = async (event) => {
      const msg = JSON.parse(event.data)

      switch (msg.type) {
        case 'audio': {
          const binary = Uint8Array.from(atob(msg.data), (c) => c.charCodeAt(0))
          await playAudioChunk(binary.buffer, msg.mime_type)
          break
        }

        case 'text': {
          setCurrentInstruction(msg.data)
          setTranscript((prev) => [...prev, { role: 'agent', text: msg.data, ts: Date.now() }])
          break
        }

        case 'tool_executed': {
          if (msg.tool === 'assess_emergency' && msg.result?.emergency_type) {
            setEmergencyType(msg.result.emergency_type)
          }
          break
        }

        case 'status': {
          console.log('Status:', msg.message)
          break
        }

        case 'error': {
          console.error('Session error:', msg.data)
          setStatus('error')
          break
        }

        default:
          break
      }
    }

    ws.onclose = () => {
      setStatus('ended')
      stopMicCapture()
      stopVideoCapture()
    }

    ws.onerror = (err) => {
      console.error('WebSocket error:', err)
      setStatus('error')
    }
  }, [startMicCapture, startVideoCapture, stopMicCapture, stopVideoCapture, playAudioChunk])

  const endSession = useCallback(() => {
    wsRef.current?.close()
    stopMicCapture()
    stopVideoCapture()
    setStatus('idle')
  }, [stopMicCapture, stopVideoCapture])

  const sendTextMessage = useCallback((text) => {
    sendMessage({ type: 'text', data: text })
    setTranscript((prev) => [...prev, { role: 'user', text, ts: Date.now() }])
  }, [sendMessage])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      wsRef.current?.close()
      stopMicCapture()
      stopVideoCapture()
    }
  }, [stopMicCapture, stopVideoCapture])

  return {
    status,
    transcript,
    currentInstruction,
    emergencyType,
    isAgentSpeaking,
    startSession,
    endSession,
    sendTextMessage,
  }
}
