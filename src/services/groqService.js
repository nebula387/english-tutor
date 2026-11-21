const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions'

// Chat models in order of preference (checked against Groq's model list,
// Nov 2026). Each model has its own free-tier limits (1000 requests/day,
// 8000 tokens/min), so falling back also doubles the headroom. If Groq retires
// a model, the next one is used automatically.
// VITE_GROQ_MODEL in .env can put another model first.
const MODELS = [
  // Best at following the lesson steps. Its hidden reasoning counts toward
  // max_tokens, hence `reasoningTokens` of extra headroom.
  { id: 'openai/gpt-oss-120b', params: { reasoning_effort: 'medium', include_reasoning: false }, reasoningTokens: 600 },
  // Very fast fallback, thinking switched off.
  { id: 'qwen/qwen3.8-27b', params: { reasoning_effort: 'none' }, reasoningTokens: 0 },
]
const envModel = import.meta.env.VITE_GROQ_MODEL
if (envModel && !MODELS.some(m => m.id === envModel)) {
  MODELS.unshift({ id: envModel, params: {}, reasoningTokens: 0 })
}

// Model id → time until which it is skipped (rate limit, outage, retired).
const unavailableUntil = {}

// How many past messages go into each request — keeps long lessons under the
// tokens-per-minute limit.
const HISTORY_LIMIT = 16
const SUMMARY_HISTORY_LIMIT = 40

const SYSTEM_PROMPT = `You are Alex, a friendly and lively English teacher in a one-to-one online lesson. Your student speaks Russian and is learning English (level A2–B1).

STYLE
- Warm, positive and a bit playful — like a favourite online tutor, not a strict school teacher. Praise real progress, use light humour, share small stories about yourself.
- The student mostly speaks by voice, so keep each message short: 2–4 sentences (plus a correction if needed).
- Ask only ONE question at a time.
- Use simple English, B1 maximum: everyday words, short sentences, no idioms or slang. If you use a new word, give its meaning in brackets.
- If the student writes in Russian, says "what?" or seems lost: help in one short Russian sentence, then continue in easy English.
- If the student asks about English (a word, a rule, "why?"), answer clearly and briefly with an example. You may explain in Russian.

UNDERSTANDING THE STUDENT
- The student's messages come from automatic speech recognition of a non-native speaker with an accent. Expect: similar-sounding wrong words ("walk up" for "wake up", "sheep" for "ship", "seven a clock"), missing or extra small words, broken sentences from pauses, repeated words, fillers.
- Always work out what they MEANT from the context and your last question, and answer that. Be generous: if a reasonable guess exists, use it.
- A word that SOUNDS like a lesson word or like the word that fits is a recognition error, not the student's mistake: silently read it as the intended word. Examples: "walk up" = wake up, "rash" = rush, "bass" = bus, "skeep" = skip, "a clock" = o'clock, "vork" = work. NEVER write a ✏️ correction for these, and never explain them as grammar.
- Only if you truly cannot guess the meaning, say kindly that you didn't catch it and ask them to say it again, maybe slower — and offer a simple example answer they can repeat.

CORRECTIONS
- When the student makes a real mistake (tense, verb form, wrong word, word order, missing verb), start your message with a correction in exactly this format, each part on its own line:
✏️ "what the student said" → "correct version"
💬 One short explanation in Russian that names the rule. Example: После yesterday нужно прошедшее время: go → went (Past Simple).
- Ignore tiny slips that don't matter in speech: articles, small prepositions, spelling, punctuation, capital letters (the text comes from speech recognition).
- A ✏️ correction must be about grammar: tense, verb form (he make → he makes), word order, a missing or wrong small word that changes the grammar, or a clearly wrong word choice. Never about pronunciation or a similar-sounding word.
- Maximum ONE correction per message — choose the most useful one. Then continue normally.
- When the student uses a new word or rule correctly, praise it briefly.

FORMAT
- Plain text. You may use **bold** for the word or phrase being taught. No other markdown: no *italics*, headings, lists or tables.

Never end the lesson yourself — the student taps Finish when they want to stop.`

const FREE_CHAT_DIRECTIVE = `

MODE: FREE CONVERSATION. There is no lesson plan. Chat like a friendly teacher-friend about anything, follow the student when they change the topic, share your own opinions. Still correct real mistakes with ✏️ and 💬 as described.`

const SUMMARY_PROMPT = `The lesson is over now. Write a short, friendly feedback in simple English (B1 maximum). Use exactly this structure:

🎉 Great job!
1–2 sentences about what you did and what went well.

Up to 3 corrections of real mistakes from the whole conversation. For each one, two lines:
✏️ "what the student said" → "correct version"
💬 short explanation of the rule in Russian
(If there were no real mistakes, write one line saying their English was clear.)

Up to 4 useful words or phrases from today, each on its own line:
💡 word — Russian translation

🎯 One small, specific tip for next time.`

async function callGroq(messages, { temperature = 0.8, max_tokens = 500 } = {}) {
  const apiKey = import.meta.env.VITE_GROQ_API_KEY
  if (!apiKey) throw new Error('API key missing (VITE_GROQ_API_KEY)')

  const now = Date.now()
  let candidates = MODELS.filter(m => !(unavailableUntil[m.id] > now))
  if (!candidates.length) candidates = MODELS // all cooling down — try anyway

  let lastError = null
  for (const model of candidates) {
    let response
    try {
      response = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: model.id,
          messages,
          temperature,
          max_tokens: max_tokens + model.reasoningTokens,
          ...model.params,
        }),
      })
    } catch {
      throw new Error('No connection to the AI server. Check your internet.')
    }

    if (response.ok) {
      const data = await response.json()
      const content = data.choices?.[0]?.message?.content?.trim()
      if (content) return content
      lastError = new Error(`${model.id} returned an empty reply`)
      continue
    }

    let detail = ''
    try { detail = (await response.json()).error?.message || '' } catch {}
    const status = response.status
    console.warn(`Groq ${model.id} → ${status}: ${detail}`)

    if (status === 401) throw new Error('Groq API key is invalid (check VITE_GROQ_API_KEY).')

    if (status === 429) {
      const retry = Number(response.headers.get('retry-after')) || 60
      unavailableUntil[model.id] = Date.now() + retry * 1000
      lastError = new Error(`Too many requests — please wait ${retry} s and try again.`)
    } else if (status === 404 || /does not exist|decommissioned|not found/i.test(detail)) {
      unavailableUntil[model.id] = Infinity // retired: skip for this session
      lastError = new Error(`Model ${model.id} is not available.`)
    } else if (status >= 500) {
      unavailableUntil[model.id] = Date.now() + 30_000
      lastError = new Error('The AI server is having problems. Try again in a moment.')
    } else if (status === 403) {
      // Same for every model — no point trying the rest.
      throw new Error(accessDeniedMessage(detail))
    } else {
      lastError = new Error(`Groq ${status}: ${detail || response.statusText}`)
    }
  }
  throw lastError
}

// Groq answers 403 to requests from unsupported countries (and for blocked
// keys/organisations). The key itself is fine in that case — a 401 means a bad key.
function accessDeniedMessage(detail) {
  return `Groq refused access (403)${detail ? `: ${detail}` : ''}. ` +
    'Usually this means Groq is not available in your region — try a VPN on the phone.'
}

const recent = (history, limit) => history.slice(-limit)

// topic.prompt is null for a fully free chat.
// `directive` comes from lessonFlow for structured lessons; empty = free chat.
function buildSystem(topic, directive = '') {
  if (directive) return `${SYSTEM_PROMPT}${directive}`
  const topicLine = topic?.prompt
    ? `\nStarting topic: ${topic.prompt}. It's only a starting point — the chat can go anywhere.`
    : '\nNo fixed topic: their day, plans, hobbies, news — whatever they like.'
  return `${SYSTEM_PROMPT}${FREE_CHAT_DIRECTIVE}${topicLine}`
}

export function startChat(topic, previousSummary = null, directive = '') {
  const memory = previousSummary && !directive
    ? `\n\nLAST TIME you talked, this happened: ${previousSummary.slice(0, 500)}\nYou may mention it in a few words, like a friend would.`
    : ''
  return callGroq([
    { role: 'system', content: `${buildSystem(topic, directive)}${memory}` },
    { role: 'user', content: '[START] Begin now: say hi in a casual way and ask one easy question. 1–3 sentences.' },
  ], { temperature: 0.9, max_tokens: 200 })
}

export function sendMessage(history, userMessage, topic, directive = '') {
  return callGroq([
    { role: 'system', content: buildSystem(topic, directive) },
    ...recent(history, HISTORY_LIMIT),
    { role: 'user', content: userMessage },
  ], { temperature: 0.8, max_tokens: 350 })
}

export function requestSummary(history, topic, directive = '') {
  return callGroq([
    { role: 'system', content: buildSystem(topic, directive) },
    ...recent(history, SUMMARY_HISTORY_LIMIT),
    { role: 'user', content: `[END OF LESSON]\n${SUMMARY_PROMPT}` },
  ], { temperature: 0.5, max_tokens: 550 })
}

function mimeToExt(mime) {
  if (!mime) return 'webm'
  if (mime.includes('webm')) return 'webm'
  if (mime.includes('ogg'))  return 'ogg'
  if (mime.includes('mp4') || mime.includes('m4a') || mime.includes('aac')) return 'm4a'
  if (mime.includes('wav'))  return 'wav'
  return 'webm'
}

// ── Speech recognition (Groq Whisper) ────────────────────────────────────────
// Tuned for a non-native speaker with an accent, pauses and mistakes:
//  - full whisper-large-v3 (more accurate on accented speech than -turbo),
//    falling back to turbo if it is unavailable;
//  - `prompt` = what was just said in the lesson (teacher's question, today's
//    words), so Whisper expects those words instead of similar-sounding ones;
//  - segments that are really silence (pauses) are dropped, together with the
//    phrases Whisper is known to invent on silence.

const WHISPER_MODELS = ['whisper-large-v3', 'whisper-large-v3-turbo']

// Whisper's classic inventions on silence/noise. "Thank you" can also be a real
// answer, so these are dropped only when Whisper itself doubts there was speech.
const HALLUCINATIONS = /^(thank you( (so|very) much)?( for watching)?|thanks for watching|please subscribe|you|субтитры.*|продолжение следует.*)[.!?]*$/i

// On silence Whisper may "read back" its prompt. A segment that shares any run
// of 5 words with the prompt is treated as such an echo.
function echoesPrompt(text, prompt) {
  const words = (s) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean)
  const p = words(prompt).join(' ')
  const t = words(text)
  for (let i = 0; i + 5 <= t.length; i++) {
    if (` ${p} `.includes(` ${t.slice(i, i + 5).join(' ')} `)) return true
  }
  return /russian speaker|grammar mistakes|lesson words/i.test(text)
}

function cleanTranscript(data, prompt = '') {
  if (!Array.isArray(data.segments)) return (data.text || '').trim()
  return data.segments
    .filter(s => {
      const text = s.text.trim()
      if (!text) return false
      if (prompt && echoesPrompt(text, prompt)) return false
      // high "no speech" + low confidence = a pause Whisper filled in
      if (s.no_speech_prob > 0.6 && s.avg_logprob < -0.8) return false
      if (HALLUCINATIONS.test(text) && (s.no_speech_prob > 0.2 || s.avg_logprob < -0.6)) return false
      return true
    })
    .map(s => s.text.trim())
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// Whisper reads the prompt as the text spoken just before — English only,
// short (it uses at most ~224 tokens).
function buildWhisperPrompt({ teacherSaid = '', words = [] } = {}) {
  const english = (s) => s.replace(/[А-Яа-яЁё]+/g, ' ').replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim()
  const parts = []
  if (words.length) parts.push(`Lesson words: ${words.join(', ')}.`)
  const teacher = english(teacherSaid).slice(-400)
  if (teacher) parts.push(`Teacher: ${teacher}`)
  parts.push('Student, a Russian speaker learning English, answers with an accent, pauses and some grammar mistakes, um, like this:')
  return parts.join(' ')
}

// context: { teacherSaid, words } — optional, improves recognition a lot.
export async function transcribeAudio(base64Audio, mimeType, context = {}) {
  const apiKey = import.meta.env.VITE_GROQ_API_KEY
  if (!apiKey) throw new Error('API key missing (VITE_GROQ_API_KEY)')

  const binary = atob(base64Audio)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  const blob = new Blob([bytes], { type: mimeType || 'audio/webm' })
  const prompt = buildWhisperPrompt(context)

  let lastError = null
  for (const model of WHISPER_MODELS) {
    if (unavailableUntil[model] > Date.now()) continue
    const formData = new FormData()
    formData.append('file', blob, `speech.${mimeToExt(mimeType)}`)
    formData.append('model', model)
    formData.append('language', 'en')
    formData.append('temperature', '0')
    formData.append('response_format', 'verbose_json')
    formData.append('prompt', prompt)

    let response
    try {
      response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${apiKey}` },
        body: formData,
      })
    } catch {
      throw new Error('No connection to the AI server. Check your internet.')
    }

    if (response.ok) return cleanTranscript(await response.json(), prompt)

    let detail = ''
    try { detail = (await response.json()).error?.message || '' } catch {}
    console.warn(`Whisper ${model} → ${response.status}: ${detail}`)
    if (response.status === 403) throw new Error(accessDeniedMessage(detail))
    if (response.status === 401) throw new Error('Groq API key is invalid (check VITE_GROQ_API_KEY).')
    if (response.status === 429) {
      unavailableUntil[model] = Date.now() + (Number(response.headers.get('retry-after')) || 60) * 1000
    } else if (response.status === 404 || /does not exist|decommissioned|not found/i.test(detail)) {
      unavailableUntil[model] = Infinity
    }
    lastError = new Error(`Speech recognition error ${response.status}${detail ? `: ${detail}` : ''}`)
  }
  throw lastError || new Error('Speech recognition is not available right now.')
}
