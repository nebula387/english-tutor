import { useMemo } from 'react'
import { getProgress, relativeDate } from '../services/progressService'
import { getCurrentLesson, getPlanStats } from '../services/curriculumService'
import '../styles/TopicSelect.css'

export default function TopicSelect({ onSelect, onProgress, onPlan, onSettings }) {
  const stats = useMemo(() => getProgress(), [])
  const planStats = useMemo(() => getPlanStats(), [])
  const currentLesson = useMemo(() => getCurrentLesson(), [])

  return (
    <div className="topic-select">
      <div className="topic-header">
        <div className="topic-logo">🗣️</div>
        <h1>English Tutor</h1>
        <p className="topic-subtitle">Ready to practice?</p>
      </div>

      <button className="plan-entry-card" onClick={onPlan}>
        <div className="plan-entry-left">
          <span className="plan-entry-icon">📚</span>
          <div className="plan-entry-text">
            <span className="plan-entry-title">Learning Plan</span>
            <span className="plan-entry-sub">
              {currentLesson
                ? `Next: ${currentLesson.unitEmoji} ${currentLesson.title}`
                : `${planStats.done}/${planStats.total} complete`}
            </span>
          </div>
        </div>
        <div className="plan-entry-right">
          <div className="plan-entry-bar-track">
            <div className="plan-entry-bar-fill" style={{ width: `${planStats.percent}%` }} />
          </div>
          <span className="plan-entry-arrow">→</span>
        </div>
      </button>

      {stats.totalSessions > 0 && (
        <button className="progress-nav-btn" onClick={onProgress}>
          <span>📊</span>
          <span>
            {stats.totalSessions} {stats.totalSessions === 1 ? 'lesson' : 'lessons'} total
          </span>
          {stats.streak > 0 && <span className="streak-badge">{stats.streak} 🔥</span>}
        </button>
      )}

      <button className="settings-nav-btn" onClick={onSettings}>
        <span>⚙️</span>
        <span>Settings</span>
      </button>
    </div>
  )
}
