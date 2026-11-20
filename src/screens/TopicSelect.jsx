import { useMemo } from 'react'
import { getProgress } from '../services/progressService'
import { getCurrentLesson, getPlanStats } from '../services/curriculumService'
import { getGrammar } from '../services/grammar'
import { STAGES } from '../services/lessonFlow'
import { FREE_CHAT, TOPICS, randomTopic } from '../services/topics'
import { loadAvatarSettings } from '../services/avatarSettings'
import TeacherAvatar from '../components/TeacherAvatar'
import '../styles/TopicSelect.css'

export default function TopicSelect({ onSelect, onStartLesson, onProgress, onPlan, onSettings }) {
  const stats = useMemo(() => getProgress(), [])
  const planStats = useMemo(() => getPlanStats(), [])
  const nextLesson = useMemo(() => getCurrentLesson(), [])
  const grammar = nextLesson ? getGrammar(nextLesson.id) : null
  const avatar = useMemo(() => loadAvatarSettings(), [])

  return (
    <div className="topic-select">
      <div className="topic-header">
        {avatar.enabled
          ? <TeacherAvatar variant="home" modelName={avatar.model} tone="smile" replyKey="hello" />
          : <div className="topic-logo">🗣️</div>}
        <h1>English Tutor</h1>
        <p className="topic-subtitle">
          {stats.streak > 0 ? `${stats.streak}-day streak 🔥 Keep it going!` : 'Ready for some English?'}
        </p>
      </div>

      {nextLesson ? (
        <button className="lesson-hero" onClick={() => onStartLesson(nextLesson)}>
          <span className="lesson-hero-tag">
            ▶ Lesson {planStats.done + 1} of {planStats.total}
          </span>
          <span className="lesson-hero-title">{nextLesson.unitEmoji} {nextLesson.title}</span>
          <span className="lesson-hero-meta">
            📖 {nextLesson.newWords.map(w => w.word).join(', ')}
          </span>
          {grammar && <span className="lesson-hero-meta">🧩 {grammar.title}</span>}
          <span className="lesson-hero-steps">
            {STAGES.map(s => <span key={s.id} title={s.label}>{s.emoji}</span>)}
            <span className="lesson-hero-time">~10–15 min</span>
          </span>
        </button>
      ) : (
        <div className="lesson-hero lesson-hero--done">
          🎉 You've finished the course! Repeat any lesson or just talk.
        </div>
      )}

      <button className="free-chat-card" onClick={() => onSelect(FREE_CHAT)}>
        <span className="free-chat-icon">💬</span>
        <span className="free-chat-text">
          <span className="free-chat-title">Just talk</span>
          <span className="free-chat-sub">Free conversation — the teacher still explains mistakes</span>
        </span>
        <span className="plan-entry-arrow">→</span>
      </button>

      <div className="topic-chips">
        {TOPICS.map(t => (
          <button key={t.id} className="topic-chip" onClick={() => onSelect(t)}>
            <span className="topic-chip-emoji">{t.emoji}</span>
            <span>{t.label}</span>
          </button>
        ))}
        <button className="topic-chip topic-chip--random" onClick={() => onSelect(randomTopic())}>
          <span className="topic-chip-emoji">🎲</span>
          <span>Surprise me</span>
        </button>
      </div>

      <button className="plan-entry-card" onClick={onPlan}>
        <div className="plan-entry-left">
          <span className="plan-entry-icon">📚</span>
          <div className="plan-entry-text">
            <span className="plan-entry-title">All lessons</span>
            <span className="plan-entry-sub">{planStats.done}/{planStats.total} done · pick any lesson</span>
          </div>
        </div>
        <div className="plan-entry-right">
          <div className="plan-entry-bar-track">
            <div className="plan-entry-bar-fill" style={{ width: `${planStats.percent}%` }} />
          </div>
          <span className="plan-entry-arrow">→</span>
        </div>
      </button>

      <div className="topic-bottom-row">
        <button className="progress-nav-btn" onClick={onProgress}>
          <span>📊</span>
          <span>Progress</span>
          {stats.streak > 0 && <span className="streak-badge">{stats.streak} 🔥</span>}
        </button>
        <button className="settings-nav-btn" onClick={onSettings}>
          <span>⚙️</span>
          <span>Settings</span>
        </button>
      </div>
    </div>
  )
}
