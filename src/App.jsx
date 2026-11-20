import { useState } from 'react'
import TopicSelect from './screens/TopicSelect'
import Lesson from './screens/Lesson'
import Summary from './screens/Summary'
import Progress from './screens/Progress'
import PlanSelect from './screens/PlanSelect'
import Settings from './screens/Settings'
import { saveSession } from './services/progressService'
import { completeLesson } from './services/curriculumService'

export default function App() {
  const [screen, setScreen] = useState('topic')
  const [topic, setTopic] = useState(null)
  const [sessionData, setSessionData] = useState(null)
  const [curriculumLesson, setCurriculumLesson] = useState(null)
  // Screen the lesson was opened from — "back" returns there.
  const [lessonReturnTo, setLessonReturnTo] = useState('topic')

  const handleTopicSelect = (selected) => {
    setTopic(selected)
    setCurriculumLesson(null)
    setLessonReturnTo(screen)
    setScreen('lesson')
  }

  const handlePlanLessonSelect = (lesson) => {
    setCurriculumLesson(lesson)
    setTopic({ id: lesson.id, label: lesson.title, emoji: lesson.unitEmoji, prompt: lesson.topicHint })
    setLessonReturnTo(screen)
    setScreen('lesson')
  }

  const handleLessonEnd = (data) => {
    if (curriculumLesson && data.lessonCompleted) {
      completeLesson(curriculumLesson.id)
    }
    saveSession(data)
    setSessionData(data)
    setScreen('summary')
  }

  const handleRestart = () => {
    setTopic(null)
    setSessionData(null)
    setCurriculumLesson(null)
    setScreen('topic')
  }

  return (
    <div className="app">
      {screen === 'topic' && (
        <TopicSelect
          onSelect={handleTopicSelect}
          onStartLesson={handlePlanLessonSelect}
          onProgress={() => setScreen('progress')}
          onPlan={() => setScreen('plan')}
          onSettings={() => setScreen('settings')}
        />
      )}
      {screen === 'plan' && (
        <PlanSelect
          onBack={() => setScreen('topic')}
          onStartLesson={handlePlanLessonSelect}
        />
      )}
      {screen === 'lesson' && (
        <Lesson
          topic={topic}
          curriculumLesson={curriculumLesson}
          onEnd={handleLessonEnd}
          onBack={() => { setTopic(null); setCurriculumLesson(null); setScreen(lessonReturnTo) }}
        />
      )}
      {screen === 'summary' && (
        <Summary
          data={sessionData}
          onRestart={handleRestart}
          onProgress={() => setScreen('progress')}
        />
      )}
      {screen === 'progress' && (
        <Progress onBack={() => setScreen(sessionData ? 'summary' : 'topic')} />
      )}
      {screen === 'settings' && (
        <Settings onBack={() => setScreen('topic')} />
      )}
    </div>
  )
}
