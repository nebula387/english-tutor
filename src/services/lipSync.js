// Text-driven lip sync for the Live2D avatar.
//
// The system TTS gives no audio data, but it does tell us which word is being
// spoken (Android onRangeStart / browser onboundary). From the text we build a
// timeline of mouth shapes (visemes) and re-sync it on every word event, so the
// mouth stays in step even though the per-letter timing is estimated.
//
// Output per frame: { open: 0..1 (ParamMouthOpenY), form: -1..1 (ParamMouthForm,
// -1 = round "o/u", +1 = wide "i/e") }.

// Rough speaking speed of the system voice at rate 0.82, per letter.
const CHAR_MS = 72
const MIN_WORD_MS = 170
const PAUSE_MS = { ',': 180, ';': 220, ':': 220, '.': 360, '!': 360, '?': 360 }

// [open, form]
const V = {
  a: [0.95, 0.15], e: [0.6, 0.6], i: [0.35, 0.9], o: [0.8, -0.6], u: [0.4, -0.9],
  y: [0.35, 0.8], w: [0.3, -0.9], r: [0.35, -0.3],
  m: [0, 0], b: [0, 0], p: [0, 0], // lips closed
  f: [0.12, 0.4], v: [0.12, 0.4],
  th: [0.2, 0.3], sh: [0.25, -0.4], ch: [0.25, -0.4],
  oo: [0.4, -0.9], ee: [0.35, 0.9], ea: [0.4, 0.8], ou: [0.7, -0.7], ow: [0.7, -0.7],
}
const CONSONANT = [0.3, null] // keep the previous form

function wordVisemes(word) {
  let w = word.toLowerCase().replace(/[^a-z]/g, '')
  if (w.length > 3 && w.endsWith('e') && !/[aeiou]e$/.test(w)) w = w.slice(0, -1) // silent e
  const out = []
  for (let i = 0; i < w.length; ) {
    const two = w.slice(i, i + 2)
    if (V[two] && two.length === 2) { out.push(V[two]); i += 2; continue }
    const c = w[i]
    if (c === w[i - 1]) { i++; continue } // doubled letter
    out.push(V[c] || CONSONANT)
    i++
  }
  return out.length ? out : [CONSONANT]
}

export function createLipSync() {
  let keys = []         // [{ t, open, form }] sorted by time
  let text = ''
  let cur = { open: 0, form: 0 }
  let lastNow = 0

  // Build the timeline for `text` starting at char index `from`, beginning at `t0`.
  function schedule(from, t0) {
    keys = []
    let t = t0
    let form = 0
    const re = /[A-Za-z']+|[.,!?;:]/g
    re.lastIndex = from
    let m
    while ((m = re.exec(text))) {
      const tok = m[0]
      if (PAUSE_MS[tok]) {
        keys.push({ t, open: 0, form })
        t += PAUSE_MS[tok]
        continue
      }
      const vis = wordVisemes(tok)
      const dur = Math.max(MIN_WORD_MS, tok.length * CHAR_MS)
      const step = dur / vis.length
      const amp = 0.8 + Math.random() * 0.35 // a bit of life
      for (const [open, f] of vis) {
        if (f !== null) form = f
        keys.push({ t, open: Math.min(1, open * amp), form })
        t += step
      }
      keys.push({ t, open: 0.05, form }) // short close between words
      t += 35
    }
    keys.push({ t, open: 0, form: 0 })
  }

  return {
    start(spokenText, now = performance.now()) {
      text = spokenText || ''
      schedule(0, now)
    },
    // Re-sync to the word the voice has just started.
    word(startIndex, now = performance.now()) {
      if (text) schedule(startIndex, now)
    },
    stop() {
      keys = []
      text = ''
    },
    // Smoothed mouth values for this frame.
    value(now = performance.now()) {
      let target = { open: 0, form: cur.form * 0.9 }
      if (keys.length && now >= keys[0].t) {
        // last key at or before `now`
        let lo = 0, hi = keys.length - 1
        while (lo < hi) {
          const mid = (lo + hi + 1) >> 1
          if (keys[mid].t <= now) lo = mid; else hi = mid - 1
        }
        target = keys[lo]
        if (lo === keys.length - 1) keys = [] // timeline finished
      }
      const dt = lastNow ? Math.min(100, now - lastNow) : 16
      lastNow = now
      const k = 1 - Math.exp(-dt / 30)
      cur = {
        open: cur.open + (target.open - cur.open) * k,
        form: cur.form + (target.form - cur.form) * k,
      }
      return cur
    },
  }
}
