import '../styles/ChatMessage.css'

// Models sometimes add markdown we don't render — drop the asterisks.
const noMarks = (s) => s.replace(/\*+/g, '')

function renderContent(text) {
  return text.split('\n').map((line, i) => {
    if (line.trim() === '') return null
    // Correction lines get special styling
    if (line.trim().startsWith('💬')) {
      return <div key={i} className="inline-explain">{noMarks(line)}</div>
    }
    if (line.includes('✏️')) {
      return <div key={i} className="inline-correction">{noMarks(line)}</div>
    }
    const parts = line.split(/(\*\*[^*]+\*\*)/)
    return (
      <p key={i}>
        {parts.map((part, j) =>
          part.startsWith('**') && part.endsWith('**')
            ? <strong key={j}>{part.slice(2, -2)}</strong>
            : <span key={j}>{noMarks(part)}</span>
        )}
      </p>
    )
  })
}

export default function ChatMessage({ role, content }) {
  return (
    <div className={`message message--${role}`}>
      <div className="message-bubble">
        {renderContent(content)}
      </div>
    </div>
  )
}
