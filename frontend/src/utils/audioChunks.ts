import { encodeWav } from '../hooks/useSpeechRecognition'

export interface AudioChunk {
  wavBlob: Blob
  timestampMs: number
}

/**
 * Decode an uploaded audio file in the browser, resample to 16kHz mono,
 * and split into non-silent WAV chunks ready for /api/meetings/transcribe.
 */
export async function decodeAudioToWavChunks(file: File, chunkSeconds = 10): Promise<AudioChunk[]> {
  const arrayBuffer = await file.arrayBuffer()
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
  const tempCtx = new AudioCtx()
  let decoded: AudioBuffer
  try {
    decoded = await tempCtx.decodeAudioData(arrayBuffer)
  } finally {
    await tempCtx.close().catch(() => {})
  }

  const targetRate = 16000
  const totalSamples = Math.max(1, Math.ceil(decoded.duration * targetRate))
  const offline = new OfflineAudioContext(1, totalSamples, targetRate)
  const source = offline.createBufferSource()
  source.buffer = decoded
  source.connect(offline.destination)
  source.start(0)
  const rendered = await offline.startRendering()

  const mono = rendered.getChannelData(0)
  const chunkSize = targetRate * chunkSeconds
  const chunks: AudioChunk[] = []

  for (let start = 0; start < mono.length; start += chunkSize) {
    const slice = mono.subarray(start, Math.min(start + chunkSize, mono.length))
    if (slice.length < targetRate * 0.4) continue

    let sumSq = 0
    for (let i = 0; i < slice.length; i++) {
      sumSq += slice[i] * slice[i]
    }
    const rms = Math.sqrt(sumSq / slice.length)
    if (rms < 0.0005) continue

    chunks.push({
      wavBlob: encodeWav(slice, targetRate),
      timestampMs: Math.round((start / targetRate) * 1000),
    })
  }

  return chunks
}
