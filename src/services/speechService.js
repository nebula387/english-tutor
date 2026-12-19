import { Capacitor } from '@capacitor/core'
import { TextToSpeech } from '@capacitor-community/text-to-speech'

const isNative = Capacitor.isNativePlatform()

// ── TTS ──────────────────────────────────────────────────────────────────────

// What the English voice should read. Russian explanations and translations
// are for the eyes only (an en-US voice can't read Cyrillic), and the
// correction line becomes a natural spoken tip.
export function toSpeakable(text) {
  return text
    .split('\n')
    .map(line => {
      const t = line.trim()
      if (t.startsWith('💬') || t.startsWith('💡')) return ''
      const fix = t.match(/✏️.*→\s*(.+)$/)
      if (fix) return `Better to say: ${fix[1].replace(/["“”]/g, '').trim()}.`
      return t
    })
    .join(' ')
    .replace(/\([^)]*[А-Яа-яЁё][^)]*\)/g, '')       // (русский перевод)
    .replace(/[А-Яа-яЁё][А-Яа-яЁё\s,.;:!?()-]*/g, ' ') // any other Cyrillic
    .replace(/\*+/g, '')
    .replace(/\p{Extended_Pictographic}|️|‍/gu, '') // emoji would be read aloud ("smiling face")
    .replace(/\s[→—–]\s/g, ', ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?])/g, '$1')
    .trim()
}

// ── Speech events (drive the avatar's lip sync) ─────────────────────────────
// { type: 'start', text }   — `text` is exactly what the voice reads
// { type: 'word', start, end } — char range of the word being spoken now
// { type: 'end' }
// Android reports words via the plugin's onRangeStart (system TTS, offline);
// the browser via SpeechSynthesisUtterance.onboundary.

const speechListeners = new Set()
let speechSeq = 0 // ignore 'end' from an utterance that was replaced

export function onSpeech(fn) {
  speechListeners.add(fn)
  return () => speechListeners.delete(fn)
}

function emitSpeech(e) {
  speechListeners.forEach(fn => { try { fn(e) } catch (err) { console.warn('speech listener:', err) } })
}

let rangeListenerAdded = false
function ensureRangeListener() {
  if (rangeListenerAdded || !isNative) return
  rangeListenerAdded = true
  TextToSpeech.addListener('onRangeStart', ({ start, end }) => emitSpeech({ type: 'word', start, end }))
    .catch(e => console.warn('TTS onRangeStart unavailable:', e))
}

export async function speak(text, onEnd) {
  const clean = toSpeakable(text)
  if (!clean) { onEnd?.(); return }
  const seq = ++speechSeq
  const finish = () => { if (seq === speechSeq) emitSpeech({ type: 'end' }) }

  if (isNative) {
    ensureRangeListener()
    try {
      await TextToSpeech.stop()
      emitSpeech({ type: 'start', text: clean })
      await TextToSpeech.speak({ text: clean, lang: 'en-US', rate: 0.82, pitch: 1.0, volume: 1.0, category: 'ambient' })
    } catch (e) {
      console.warn('TTS:', e)
    } finally {
      finish()
      onEnd?.()
    }
    return
  }

  if (!window.speechSynthesis) { onEnd?.(); return }
  window.speechSynthesis.cancel()
  const utt = new SpeechSynthesisUtterance(clean)
  utt.lang = 'en-US'; utt.rate = 0.9
  utt.onstart = () => emitSpeech({ type: 'start', text: clean })
  utt.onboundary = (e) => {
    if (e.name === 'word') emitSpeech({ type: 'word', start: e.charIndex, end: e.charIndex + (e.charLength || 0) })
  }
  utt.onend = () => { finish(); onEnd?.() }
  utt.onerror = () => finish()
  const trySpeak = () => {
    const v = window.speechSynthesis.getVoices()
    const voice = v.find(x => x.lang === 'en-US') || v[0]
    if (voice) utt.voice = voice
    window.speechSynthesis.speak(utt)
  }
  window.speechSynthesis.getVoices().length > 0
    ? trySpeak()
    : window.speechSynthesis.addEventListener('voiceschanged', trySpeak, { once: true })
}

export async function stopSpeaking() {
  speechSeq++
  emitSpeech({ type: 'end' })
  if (isNative) { try { await TextToSpeech.stop() } catch {} }
  else window.speechSynthesis?.cancel()
}

// ── Mic permission ────────────────────────────────────────────────────────────
// Uses getUserMedia — triggers standard Android permission dialog.
// On success we immediately stop the test stream.

export async function requestMicPermission() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    stream.getTracks().forEach(t => t.stop())
    return true
  } catch {
    return false
  }
}

// ── Recording via MediaRecorder Web API ───────────────────────────────────────
// Works in both Capacitor WebView (androidScheme: https → secure origin)
// and desktop browser. No Capacitor plugin required.
// Returns { stop() → Promise<{ base64, mimeType }> }

// Speech-friendly capture. Echo cancellation is off on purpose: the teacher's
// voice is stopped before recording anyway, and on Android it switches audio to
// "call mode" (quieter, different routing for the teacher's voice).
const MIC_CONSTRAINTS = {
  audio: {
    channelCount: 1,
    echoCancellation: false,
    noiseSuppression: true,
    autoGainControl: true, // quiet or far-from-phone speech gets louder
  },
}

// A "warm" microphone kept open while the lesson screen is shown. Opening the
// mic takes ~0.3–0.5 s on Android, and without this the first words of every
// answer were cut off. Nothing is recorded or sent until the mic button is held.
let warmStream = null

export async function openMic() {
  if (warmStream?.active) return warmStream
  warmStream = await navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS)
  return warmStream
}

export function closeMic() {
  warmStream?.getTracks().forEach(t => t.stop())
  warmStream = null
  try { voiceMeter?.ctx.close() } catch {}
  voiceMeter = null
}

// ── Voice activity meter ─────────────────────────────────────────────────────
// Measures how long the recording actually contained voice. Clips with no
// speech (accidental tap, silence) are not sent to Whisper at all: on silence
// Whisper invents text (e.g. repeats its prompt).
const VOICE_RMS = 0.012   // above the noise floor after auto-gain
const FRAME_MS = 50
let voiceMeter = null     // { ctx, analyser, stream }

function getVoiceMeter(stream) {
  if (voiceMeter?.stream === stream) return voiceMeter
  try { voiceMeter?.ctx.close() } catch {}
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return (voiceMeter = null)
  const ctx = new Ctx()
  const analyser = ctx.createAnalyser()
  analyser.fftSize = 1024
  ctx.createMediaStreamSource(stream).connect(analyser)
  return (voiceMeter = { ctx, analyser, stream })
}

function startVoiceMeasure(stream) {
  let meter
  try { meter = getVoiceMeter(stream) } catch { meter = null }
  if (!meter) return () => null
  meter.ctx.resume?.().catch(() => {})
  const buf = new Float32Array(meter.analyser.fftSize)
  let voiceFrames = 0
  const timer = setInterval(() => {
    meter.analyser.getFloatTimeDomainData(buf)
    let sum = 0
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i]
    if (Math.sqrt(sum / buf.length) > VOICE_RMS) voiceFrames++
  }, FRAME_MS)
  // → milliseconds of voice; null if the meter never ran (then don't gate)
  return () => {
    clearInterval(timer)
    return meter.ctx.state === 'running' ? voiceFrames * FRAME_MS : null
  }
}

export async function startRecording() {
  const isWarm = !!warmStream?.active
  const stream = isWarm ? warmStream : await navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS)
  const stopMeasure = startVoiceMeasure(stream)

  const mimeType =
    ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
      .find(t => MediaRecorder.isTypeSupported(t)) || ''

  const options = { audioBitsPerSecond: 64000 } // clearer than the default for speech
  if (mimeType) options.mimeType = mimeType
  const recorder = new MediaRecorder(stream, options)
  const chunks = []
  recorder.ondataavailable = (e) => { if (e.data?.size > 0) chunks.push(e.data) }
  recorder.start(200)  // flush every 200 ms so stop() has data immediately

  return {
    // → { base64, mimeType, voiceMs } — voiceMs: ms of detected voice, or null if unknown
    stop: () => new Promise((resolve, reject) => {
      recorder.onstop = () => {
        const voiceMs = stopMeasure()
        if (!isWarm) {
          stream.getTracks().forEach(t => t.stop())
          if (voiceMeter?.stream === stream) { try { voiceMeter.ctx.close() } catch {} voiceMeter = null }
        }
        const blob = new Blob(chunks, { type: recorder.mimeType || mimeType })
        const reader = new FileReader()
        reader.onloadend = () => {
          resolve({
            base64: reader.result?.split(',')[1] ?? '',
            mimeType: recorder.mimeType || mimeType || 'audio/webm',
            voiceMs,
          })
        }
        reader.onerror = reject
        reader.readAsDataURL(blob)
      }
      recorder.stop()
    }),
  }
}

// ── Web Speech Recognition (browser dev mode only) ───────────────────────────

export function startWebRecognition({ onInterim, onFinal, onError }) {
  const API = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!API) { onError?.('Not supported'); return { stop: () => {} } }

  const rec = new API()
  rec.lang = 'en-US'; rec.interimResults = true; rec.continuous = false

  rec.onresult = (e) => {
    let interim = '', final = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript
      if (e.results[i].isFinal) final += t
      else interim += t
    }
    if (interim) onInterim?.(interim)
    if (final) onFinal?.(final.trim())
  }
  rec.onerror = (e) => { if (e.error !== 'no-speech') onError?.(e.error) }
  rec.start()
  return { stop: () => { try { rec.stop() } catch {} } }
}
