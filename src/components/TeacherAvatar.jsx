import { useEffect, useRef, useState } from 'react'
import { onSpeech } from '../services/speechService'
import { createLipSync } from '../services/lipSync'
import { AVATARS } from '../services/avatarSettings'
import '../styles/TeacherAvatar.css'

// mood:  'idle' | 'listening' | 'thinking'
// tone:  'smile' | 'neutral' | 'surprised' — face for the latest reply
// replyKey: changes on every new teacher reply (triggers face + gesture)
// variant: 'lesson' (panel above the chat) | 'home' (greeting card)
export default function TeacherAvatar({ modelName, mood = 'idle', tone, replyKey, variant = 'lesson' }) {
  const containerRef = useRef(null)
  const stageRef = useRef(null)
  const [status, setStatus] = useState('loading') // loading | ready | failed
  const cfg = AVATARS[modelName] || AVATARS.Natori

  // Create the Live2D stage and hook lip sync to the voice.
  useEffect(() => {
    let cancelled = false
    const lipSync = createLipSync()
    const off = onSpeech(e => {
      if (e.type === 'start') lipSync.start(e.text)
      else if (e.type === 'word') lipSync.word(e.start)
      else if (e.type === 'end') lipSync.stop()
    })

    setStatus('loading')
    import('./live2dStage')
      .then(({ createStage }) => createStage(containerRef.current, cfg, lipSync))
      .then(stage => {
        if (cancelled) { stage.destroy(); return }
        stageRef.current = stage
        setStatus('ready')
      })
      .catch(e => {
        console.warn('Live2D avatar unavailable:', e)
        if (!cancelled) setStatus('failed')
      })

    return () => {
      cancelled = true
      off()
      stageRef.current?.destroy()
      stageRef.current = null
    }
  }, [cfg])

  useEffect(() => {
    if (status === 'ready') stageRef.current?.setMood(mood)
  }, [mood, status])

  // New reply: show its emotion, and now and then a small gesture.
  const replyCount = useRef(0)
  useEffect(() => {
    const stage = stageRef.current
    if (status !== 'ready' || !stage || replyKey == null) return
    stage.setExpression(cfg[tone] ?? cfg.neutral)
    replyCount.current++
    if (tone === 'smile' || replyCount.current % 3 === 1) stage.gesture()
  }, [replyKey, tone, status, cfg])

  return (
    <div className={`teacher-avatar teacher-avatar--${variant}`}>
      <div ref={containerRef} className="teacher-avatar-canvas" />
      {status === 'loading' && <div className="teacher-avatar-fallback is-loading">{cfg.emoji}</div>}
      {status === 'failed' && <div className="teacher-avatar-fallback">{cfg.emoji}</div>}
    </div>
  )
}

// Face for a teacher reply: smile on praise, neutral while correcting.
const PRAISE = /\b(great|perfect|excellent|well done|good job|nice|awesome|amazing|correct|exactly|bravo|wonderful|fantastic)\b/i
export function replyTone(text) {
  if (!text) return 'neutral'
  if (text.includes('🎉')) return 'smile'
  if (text.includes('✏️')) return 'neutral'
  if (PRAISE.test(text)) return 'smile'
  if (/\bwow\b|really\?/i.test(text)) return 'surprised'
  return 'smile' // friendly by default
}
