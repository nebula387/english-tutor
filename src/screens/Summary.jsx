import '../styles/Summary.css'

function renderSummary(text) {
  if (!text) return null
  // No markdown rendering here — drop asterisks the model may add.
  return text.replace(/\*+/g, '').split('\n').map((line, i) => {
    if (line.trim().startsWith('💬')) {
      return <div key={i} className="explain-line">{line}</div>
    }
    if (line.includes('✏️')) {
      return <div key={i} className="correction-line">{line}</div>
    }
    if (line.trim() === '') return <br key={i} />
    return <p key={i}>{line}</p>
  })
}

export default function Summary({ data, onRestart, onProgress }) {
  const { topic, history, summary } = data || {}
  const userTurns = (history || []).filter((m) => m.role === 'user' && !m.content.startsWith('[')).length
  const correctionCount = (summary || '').split('\n').filter(l => l.includes('✏️')).length

  return (
    <div className="summary-screen">
      <div className="summary-header">
        <div className="summary-icon">🎉</div>
        <h1>{data?.lessonCompleted ? 'Lesson complete!' : 'Nice work!'}</h1>
        <p className="summary-topic">{topic?.emoji} {topic?.label}</p>
      </div>

      <div className="summary-stats">
        <div className="stat-card">
          <span className="stat-num">{userTurns}</span>
          <span className="stat-label">Replies</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">{correctionCount}</span>
          <span className="stat-label">Corrections</span>
        </div>
      </div>

      <div className="summary-body">
        <h2>Feedback</h2>
        <div className="summary-text">{renderSummary(summary)}</div>
      </div>

      <div className="summary-actions">
        <button className="restart-btn" onClick={onRestart}>Home</button>
        <button className="progress-btn" onClick={onProgress}>📊 Progress</button>
      </div>
    </div>
  )
}
