import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { startChat, sendMessage, requestSummary, transcribeAudio } from '../services/groqService'
import { speak, stopSpeaking, startRecording, startWebRecognition, requestMicPermission, openMic, closeMic } from '../services/speechService'
import { getLastSession, getReviewMistakes } from '../services/progressService'
import { STAGES, COMPLETE_FROM_STAGE, openingDirective, nextDirective, summaryDirective, lessonInfo } from '../services/lessonFlow'
import ChatMessage from '../components/ChatMessage'
import VoiceButton from '../components/VoiceButton'
import TeacherAvatar, { replyTone } from '../components/TeacherAvatar'
import { loadAvatarSettings, saveAvatarSettings } from '../services/avatarSettings'
import '../styles/Lesson.css'

// Whole-utterance match only, so "weekend" or "I can't stop eating" don't end the chat.
const STOP_PHRASES = ['stop', 'finish', 'end', 'end chat', 'end lesson', "that's all", "that's all for today", 'bye', 'goodbye']
const isStopPhrase = (t) => STOP_PHRASES.includes(t.toLowerCase().replace(/[^a-z' ]/g, '').replace(/\s+/g, ' ').trim())
const isNative = Capacitor.isNativePlatform()
const GRACE_MS = 2000
const MIN_VOICE_MS = 250 // less voice than this in a recording = nothing was said


export default function Lesson({ topic, onEnd, onBack, curriculumLesson }) {
  const [showWords, setShowWords] = useState(false)
  const [messages, setMessages] = useState([])
  const [history, setHistory] = useState([])
  const [recording, setRecording] = useState(false)
  const [grace, setGrace] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [interimText, setInterimText] = useState('')
  const [aiThinking, setAiThinking] = useState(false)
  const [aiSpeaking, setAiSpeaking] = useState(false)
  const [micGranted, setMicGranted] = useState(true)
  const [lastAiText, setLastAiText] = useState('')
  const [error, setError] = useState(null)
  const [avatar, setAvatar] = useState(loadAvatarSettings)

  const toggleAvatar = () => setAvatar(a => {
    const next = { ...a, enabled: !a.enabled }
    saveAvatarSettings(next)
    return next
  })

  // Structured lesson (from the course) vs free chat (topic or "Just talk").
  const isLesson = !!curriculumLesson
  const info = useMemo(() => isLesson ? lessonInfo(curriculumLesson) : null, [isLesson, curriculumLesson])
  const reviewMistakes = useMemo(() => isLesson ? getReviewMistakes(3) : [], [isLesson])
  const endDirective = isLesson ? summaryDirective(curriculumLesson) : ''

  // Current lesson step. The ref is the source of truth for async handlers;
  // the state only drives the stepper UI.
  const [stageIdx, setStageIdx] = useState(0)
  const stageRef = useRef({ idx: 0, turns: 0 })
  const isLastStage = stageIdx >= STAGES.length - 1
  const lessonCompleted = () => isLesson && stageRef.current.idx >= COMPLETE_FROM_STAGE

  const chatEndRef    = useRef(null)
  const recControlRef = useRef(null)
  const graceTimerRef = useRef(null)

  // Refs mirror the flags that event-handler closures need to read synchronously.
  // React state updates are batched/async, so closures can see stale values;
  // refs are always current because they're mutated in-place.
  const recordingRef    = useRef(false)
  const graceRef        = useRef(false)
  const transcribingRef = useRef(false)
  const aiThinkingRef   = useRef(false)

  useEffect(() => { recordingRef.current    = recording    }, [recording])
  useEffect(() => { graceRef.current        = grace        }, [grace])
  useEffect(() => { transcribingRef.current = transcribing }, [transcribing])
  useEffect(() => { aiThinkingRef.current   = aiThinking   }, [aiThinking])

  useEffect(() => {
    // Don't block the button on failure — startRecording() will surface any
    // real error when the user presses.
    if (!isNative) {
      requestMicPermission().then(ok => setMicGranted(ok))
      return
    }
    // On the phone keep the mic open for the whole lesson, so recording starts
    // instantly and the first words aren't cut off (see speechService.openMic).
    openMic().then(() => setMicGranted(true)).catch(() => setMicGranted(false))
    return () => closeMic()
  }, [])

  // What Whisper gets as context: the teacher's last line and today's words.
  const lastAiTextRef = useRef('')
  useEffect(() => { lastAiTextRef.current = lastAiText }, [lastAiText])
  const lessonWords = useMemo(
    () => curriculumLesson ? curriculumLesson.newWords.map(w => w.word) : [],
    [curriculumLesson]
  )

  useEffect(() => {
    if (!isNative) return
    const sub = App.addListener('backButton', () => {
      clearGraceTimer()
      recControlRef.current?.stop().catch(() => {})
      void stopSpeaking()
      onBack()
    })
    return () => { sub.then(s => s.remove()) }
  }, [onBack])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, interimText, aiThinking, transcribing])

  useEffect(() => {
    return () => {
      clearGraceTimer()
      recControlRef.current?.stop().catch(() => {})
      void stopSpeaking()
    }
  }, [])

  function clearGraceTimer() {
    if (graceTimerRef.current) {
      clearTimeout(graceTimerRef.current)
      graceTimerRef.current = null
    }
  }

  const addMessage = useCallback((role, content) => {
    setMessages(p => [...p, { role, content, id: Date.now() + Math.random() }])
    setHistory(p => [...p, { role, content }])
  }, [])

  const speakAndUnlock = useCallback((text) => {
    setLastAiText(text)
    setAiSpeaking(true)
    speak(text, () => setAiSpeaking(false))
  }, [])

  const handleRepeat = useCallback(() => {
    if (!lastAiText || aiSpeaking || aiThinking || recording || grace || transcribing) return
    setAiSpeaking(true)
    speak(lastAiText, () => setAiSpeaking(false))
  }, [lastAiText, aiSpeaking, aiThinking, recording, grace, transcribing])

  // Commit a step computed by lessonFlow; show a divider when the step changes.
  const applyStep = useCallback((step) => {
    stageRef.current = { idx: step.stageIdx, turns: step.turnsInStage }
    if (!step.changed) return
    setStageIdx(step.stageIdx)
    const s = STAGES[step.stageIdx]
    setMessages(p => [...p, { role: 'stage', content: `${s.emoji} ${s.label}`, id: Date.now() + Math.random() }])
  }, [])

  const handleAiReply = useCallback(async (userText) => {
    const isStop = isStopPhrase(userText)
    const step = isLesson && !isStop
      ? nextDirective(curriculumLesson, stageRef.current.idx, stageRef.current.turns, { reviewMistakes })
      : null
    setAiThinking(true)
    aiThinkingRef.current = true
    try {
      const reply = isStop
        ? await requestSummary(history, topic, endDirective)
        : await sendMessage(history, userText, topic, step?.directive || '')
      if (step) applyStep(step)
      addMessage('assistant', reply)
      speakAndUnlock(reply)
      if (isStop) {
        setTimeout(() => onEnd({ topic, history, summary: reply, lessonCompleted: lessonCompleted() }), 600)
      }
    } catch (e) {
      setError(`Error: ${e.message}`)
    } finally {
      setAiThinking(false)
      aiThinkingRef.current = false
    }
  }, [history, topic, isLesson, curriculumLesson, reviewMistakes, endDirective, applyStep, addMessage, speakAndUnlock, onEnd])

  // "Next" button: skip the rest of the current step. Sent to the model as a
  // hidden '[NEXT STEP]' turn that stays in history but isn't shown.
  const handleNextStep = useCallback(async () => {
    if (!isLesson || stageRef.current.idx >= STAGES.length - 1) return
    if (aiThinkingRef.current || transcribingRef.current || recordingRef.current || graceRef.current) return
    void stopSpeaking()
    setAiSpeaking(false)
    const step = nextDirective(curriculumLesson, stageRef.current.idx, stageRef.current.turns, { forceNext: true, reviewMistakes })
    const hidden = '[NEXT STEP]'
    setAiThinking(true)
    aiThinkingRef.current = true
    try {
      const reply = await sendMessage(history, hidden, topic, step.directive)
      applyStep(step)
      setHistory(p => [...p, { role: 'user', content: hidden }])
      addMessage('assistant', reply)
      speakAndUnlock(reply)
    } catch (e) {
      setError(`Error: ${e.message}`)
    } finally {
      setAiThinking(false)
      aiThinkingRef.current = false
    }
  }, [history, topic, isLesson, curriculumLesson, reviewMistakes, applyStep, addMessage, speakAndUnlock])

  // Finalise the recording: stop VoiceRecorder → Whisper → AI reply.
  // Stored in a ref so the grace-period timeout always calls the latest version.
  const stopAndTranscribe = useCallback(async () => {
    clearGraceTimer()
    graceRef.current = false
    recordingRef.current = false
    setGrace(false)
    setRecording(false)

    if (isNative) {
      transcribingRef.current = true
      setTranscribing(true)
      try {
        const audio = await recControlRef.current?.stop()
        recControlRef.current = null
        const notHeard = "I didn't catch that — hold the mic, speak, and release when you finish."
        if (audio?.base64 && audio.voiceMs !== null && audio.voiceMs < MIN_VOICE_MS) {
          setError(notHeard) // only silence — don't let Whisper invent text
        } else if (audio?.base64) {
          const text = await transcribeAudio(audio.base64, audio.mimeType, {
            teacherSaid: lastAiTextRef.current,
            words: lessonWords,
          })
          if (text) { addMessage('user', text); handleAiReply(text) }
          else setError(notHeard)
        }
      } catch (e) {
        setError(`Could not transcribe: ${e.message || 'try again'}`)
      } finally {
        transcribingRef.current = false
        setTranscribing(false)
      }
    } else {
      // Web Speech API: stop() flushes buffered audio and fires onFinal.
      recControlRef.current?.stop()
      recControlRef.current = null
      setInterimText('')
    }
  }, [addMessage, handleAiReply, lessonWords])

  const stopAndTranscribeRef = useRef(stopAndTranscribe)
  useEffect(() => { stopAndTranscribeRef.current = stopAndTranscribe }, [stopAndTranscribe])

  // ── PRESS START (hold mic down) ───────────────────────────────────────────
  const handlePressStart = useCallback(async () => {
    // Block only during active API/transcription calls.
    if (aiThinkingRef.current || transcribingRef.current) return
    // Ignore repeated down events (already recording or in grace).
    if (recordingRef.current || graceRef.current) return

    // Interrupt AI speech so user can speak immediately.
    void stopSpeaking()
    setAiSpeaking(false)
    clearGraceTimer()

    // Set ref synchronously BEFORE the async startRecording() call so that
    // handlePressEnd — which may fire before the await returns — sees true.
    recordingRef.current = true
    setRecording(true)
    graceRef.current = false
    setGrace(false)
    setInterimText('')

    if (isNative) {
      try {
        recControlRef.current = await startRecording()
      } catch {
        setError('Could not start recording. Check microphone permission.')
        recordingRef.current = false
        setRecording(false)
      }
    } else {
      recControlRef.current = startWebRecognition({
        onInterim: (t) => setInterimText(t),
        onFinal: (t) => {
          clearGraceTimer()
          graceRef.current = false
          recordingRef.current = false
          setInterimText('')
          setRecording(false)
          setGrace(false)
          recControlRef.current = null
          if (t) { addMessage('user', t); handleAiReply(t) }
        },
        onError: () => {
          clearGraceTimer()
          graceRef.current = false
          recordingRef.current = false
          setRecording(false)
          setGrace(false)
          setInterimText('')
          recControlRef.current = null
        },
      })
    }
  }, [addMessage, handleAiReply])

  // ── PRESS END (release mic) ───────────────────────────────────────────────
  const handlePressEnd = useCallback(() => {
    // Read ref, not state — state may be the previous render's value here.
    if (!recordingRef.current) return

    recordingRef.current = false
    graceRef.current = true
    setRecording(false)
    setGrace(true)

    // After GRACE_MS the latest stopAndTranscribe is called via ref.
    graceTimerRef.current = setTimeout(() => {
      stopAndTranscribeRef.current()
    }, GRACE_MS)
  }, [])

  const handleFinish = useCallback(async () => {
    // Nothing said yet — just leave, no summary or saved session.
    if (!history.some(m => m.role === 'user' && !m.content.startsWith('['))) {
      clearGraceTimer()
      recControlRef.current?.stop().catch(() => {})
      void stopSpeaking()
      onBack()
      return
    }
    clearGraceTimer()
    recControlRef.current?.stop().catch(() => {})
    void stopSpeaking()
    recordingRef.current = false
    graceRef.current = false
    setAiSpeaking(false)
    setRecording(false)
    setGrace(false)
    setTranscribing(false)
    setAiThinking(true)
    aiThinkingRef.current = true
    try {
      const summary = await requestSummary(history, topic, endDirective)
      addMessage('assistant', summary)
      setTimeout(() => onEnd({ topic, history, summary, lessonCompleted: lessonCompleted() }), 400)
    } catch {
      setError('Failed to get summary.')
      setAiThinking(false)
      aiThinkingRef.current = false
    }
  }, [history, topic, endDirective, addMessage, onEnd, onBack])

  // Open the chat straight away — no vocabulary screen in between.
  const startedRef = useRef(false)
  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    setAiThinking(true)
    aiThinkingRef.current = true
    const prev = getLastSession(topic.id)
    const directive = isLesson ? openingDirective(curriculumLesson, reviewMistakes) : ''
    startChat(topic, prev?.summary || null, directive)
      .then(firstQ => {
        const first = { role: 'assistant', content: firstQ, id: Date.now() }
        setMessages(isLesson
          ? [{ role: 'stage', content: `${STAGES[0].emoji} ${STAGES[0].label}`, id: Date.now() - 1 }, first]
          : [first])
        setHistory([{ role: 'assistant', content: firstQ }])
        speakAndUnlock(firstQ)
      })
      .catch(e => setError(`Failed to start chat: ${e.message}`))
      .finally(() => {
        setAiThinking(false)
        aiThinkingRef.current = false
      })
  }, [topic, isLesson, curriculumLesson, reviewMistakes, speakAndUnlock])

  // ── Chat ────────────────────────────────────────────────────────────
  // Disabled only while API call is running or audio is being transcribed.
  // aiSpeaking is intentionally excluded: pressing mic interrupts AI.
  const micDisabled = aiThinking || transcribing

  let avatarMood = 'idle'
  if (recording || grace) avatarMood = 'listening'
  else if (aiThinking || transcribing) avatarMood = 'thinking'

  let statusMode = 'ready'
  if (transcribing)    statusMode = 'transcribing'
  else if (recording)  statusMode = 'recording'
  else if (grace)      statusMode = 'grace'
  else if (aiSpeaking) statusMode = 'speaking'
  else if (aiThinking) statusMode = 'thinking'

  const statusLabel = {
    ready:        'Hold mic to speak',
    recording:    'Recording… release when done',
    grace:        'Finishing…',
    transcribing: 'Processing speech…',
    speaking:     'AI speaking — hold mic to interrupt',
    thinking:     'Thinking…',
  }[statusMode]

  return (
    <div className="lesson-chat-screen">
      <div className="lesson-top-bar">
        <button className="back-btn" onClick={onBack}>←</button>
        <span className="topic-badge">{topic.emoji} {topic.label}</span>
        {isLesson && (
          <button
            className={`words-btn ${showWords ? 'is-active' : ''}`}
            onClick={() => setShowWords(v => !v)}
          >
            💡
          </button>
        )}
        <button
          className={`avatar-btn ${avatar.enabled ? 'is-active' : ''}`}
          onClick={toggleAvatar}
          aria-label="Show or hide the teacher"
        >
          🧑‍🏫
        </button>
        <button className="end-btn" onClick={handleFinish} disabled={aiThinking}>
          Finish
        </button>
      </div>

      {isLesson && (
        <div className="stepper">
          <div className="stepper-steps">
            {STAGES.map((s, i) => (
              <div
                key={s.id}
                className={`stepper-step ${i < stageIdx ? 'is-done' : ''} ${i === stageIdx ? 'is-current' : ''}`}
                title={s.label}
              >
                <span className="stepper-emoji">{s.emoji}</span>
                {i === stageIdx && <span className="stepper-label">{s.label}</span>}
              </div>
            ))}
          </div>
          {!isLastStage && (
            <button
              className="stepper-next"
              onClick={handleNextStep}
              disabled={aiThinking || transcribing || recording || grace}
            >
              Next →
            </button>
          )}
        </div>
      )}

      {isLesson && showWords && (
        <div className="words-panel">
          {info.grammar && (
            <div className="words-panel-grammar">
              🧩 <strong>{info.grammar.title}</strong> — {info.grammar.ru}
              <div className="words-panel-example">{info.grammar.example}</div>
            </div>
          )}
          {info.words.map(w => (
            <div key={w.word} className="words-panel-item">
              📖 <strong>{w.word}</strong> — {w.ru}
              <div className="words-panel-example">{w.example}</div>
            </div>
          ))}
        </div>
      )}

      {avatar.enabled && (
        <TeacherAvatar
          modelName={avatar.model}
          mood={avatarMood}
          tone={replyTone(lastAiText)}
          replyKey={lastAiText || null}
        />
      )}

      <div className="chat-area">
        {messages.map(msg => msg.role === 'stage'
          ? <div key={msg.id} className="stage-divider">{msg.content}</div>
          : <ChatMessage key={msg.id} role={msg.role} content={msg.content} />
        )}
        {interimText && (
          <div className="interim-bubble">
            <span className="interim-dot" />
            {interimText}
          </div>
        )}
        {transcribing && (
          <div className="thinking-bubble">
            <span className="dot" /><span className="dot" /><span className="dot" />
          </div>
        )}
        {aiThinking && (
          <div className="thinking-bubble">
            <span className="dot" /><span className="dot" /><span className="dot" />
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {error && (
        <div className="error-bar" onClick={() => setError(null)}>
          {error} (tap to dismiss)
        </div>
      )}

      <div className="chat-footer">
        <div className={`status-bar status-bar--${statusMode}`}>
          <span className="status-dot" />
          <span className="status-label">{statusLabel}</span>
        </div>

        <div className="footer-controls">
          <button
            className="repeat-btn"
            onClick={handleRepeat}
            disabled={!lastAiText || aiSpeaking || aiThinking || recording || grace || transcribing}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="1 4 1 10 7 10"/>
              <path d="M3.51 15a9 9 0 1 0 .49-4"/>
            </svg>
            <span>Repeat</span>
          </button>

          <VoiceButton
            recording={recording}
            grace={grace}
            disabled={micDisabled}
            onPressStart={handlePressStart}
            onPressEnd={handlePressEnd}
          />

          <div className="footer-spacer" />
        </div>

        <p className="stop-hint">
          {isLesson
            ? 'Ask "why?" anytime · Next skips a step · Finish for feedback'
            : 'Talk as long as you like · Tap Finish for feedback'}
        </p>
      </div>
    </div>
  )
}
