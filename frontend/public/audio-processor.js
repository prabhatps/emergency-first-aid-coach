/**
 * AudioWorklet processor for real-time microphone capture.
 * Converts Float32 audio to Int16 PCM chunks for Gemini Live API.
 * Place this in /public/audio-processor.js
 */

class AudioCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this._buffer = []
    // ~100ms of audio at 16kHz = 1600 samples
    this._chunkSize = 1600
  }

  process(inputs) {
    const input = inputs[0]
    if (!input || !input[0]) return true

    const float32Samples = input[0]

    // Convert Float32 → Int16
    for (let i = 0; i < float32Samples.length; i++) {
      const clamped = Math.max(-1, Math.min(1, float32Samples[i]))
      this._buffer.push(Math.round(clamped * 32767))
    }

    // Send when we have enough samples
    while (this._buffer.length >= this._chunkSize) {
      const chunk = this._buffer.splice(0, this._chunkSize)
      const int16 = new Int16Array(chunk)
      this.port.postMessage(int16.buffer, [int16.buffer])
    }

    return true
  }
}

registerProcessor('audio-capture-processor', AudioCaptureProcessor)
