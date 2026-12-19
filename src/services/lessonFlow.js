// Structured lesson flow, driven by the app (not the model) so the steps are
// reliable: every student reply counts toward the current step, and when a
// step's turns run out the next AI reply is told to move on.

import { getGrammar } from './grammar'

export const STAGES = [
  { id: 'warmup',   emoji: '👋', label: 'Warm-up',   turns: 2 },
  { id: 'words',    emoji: '📖', label: 'Words',     turns: 5 },
  { id: 'grammar',  emoji: '🧩', label: 'Grammar',   turns: 3 },
  { id: 'roleplay', emoji: '🎭', label: 'Role-play', turns: 5 },
  { id: 'talk',     emoji: '💬', label: 'Free talk', turns: Infinity },
]

// Reaching this stage counts the lesson as done.
export const COMPLETE_FROM_STAGE = STAGES.findIndex(s => s.id === 'roleplay')

const wordList = (lesson) =>
  lesson.newWords.map(w => `"${w.word}" (${w.ru})`).join(', ')

function stageTask(stageId, lesson, reviewMistakes) {
  const grammar = getGrammar(lesson.id)
  switch (stageId) {
    case 'warmup': {
      const review = reviewMistakes.length
        ? ` Also do a quick mistake review: tell the student they made a mistake last time, show the wrong sentence and ask them to say it correctly. Mistakes from earlier lessons: ${reviewMistakes.join(' | ')}. Pick ONE.`
        : ''
      return `STEP 1/5 — WARM-UP. Greet the student and chat for a moment about their day or about the lesson topic. Say in one sentence what today's lesson is about.${review} Don't teach new words yet.`
    }
    case 'words':
      return `STEP 2/5 — NEW WORDS. Today's words: ${wordList(lesson)}. Introduce 1–2 words per message: the word in **bold**, its Russian meaning, a short example (ideally about your own life), then ask the student a personal question they can answer with that word. Check their answer and praise good use. Introduce all 5 words during this step.`
    case 'grammar':
      return grammar
        ? `STEP 3/5 — GRAMMAR: ${grammar.title} (${grammar.ru}). Example: ${grammar.example} Explain the rule in 1–2 very simple sentences with an example, and add a line starting with 💬 that explains it shortly in Russian. Then give a small task: a question the student must answer using this grammar, or a wrong sentence to fix. Check the answer, explain if wrong, praise if right. Make it feel like a mini-game, not a test.`
        : 'STEP 3/5 — PRACTICE. Give the student small tasks using today\'s words: questions, finishing a sentence, fixing a wrong sentence.'
    case 'roleplay':
      return `STEP 4/5 — ROLE-PLAY. Invent a short real-life scene connected to ${lesson.topicHint} (for example a café, a shop, a doctor's visit, a call with a friend). In the first message of this step, describe the scene in one sentence and say who is who ("I'm the waiter, you're a customer"), then start in character. Stay in character, use today's words${grammar ? ` and ${grammar.title}` : ''}. Still correct real mistakes with ✏️/💬, then continue the scene.`
    case 'talk':
      return `STEP 5/5 — FREE TALK. Leave the role-play and have a relaxed conversation about ${lesson.topicHint} and anything the student wants. Ask their opinion, share yours. Encourage them to use today's words. You can mention they may tap Finish when they are ready to get their feedback.`
    default:
      return ''
  }
}

// Directive for the reply that opens the lesson.
export function openingDirective(lesson, reviewMistakes = []) {
  return `\n\nLESSON: "${lesson.title}" (${lesson.unitTitle}).\n${stageTask('warmup', lesson, reviewMistakes)}`
}

// Directive for the AI reply that follows a student message.
// `stageIdx` and `turnsInStage` describe the state BEFORE this student message.
// `forceNext` = the student tapped "Next".
// Returns the directive plus the new stage state.
export function nextDirective(lesson, stageIdx, turnsInStage, { forceNext = false, reviewMistakes = [] } = {}) {
  const stage = STAGES[stageIdx]
  const turns = turnsInStage + (forceNext ? 0 : 1)
  const isLast = stageIdx === STAGES.length - 1
  const moveOn = !isLast && (forceNext || turns >= stage.turns)

  const header = `\n\nLESSON: "${lesson.title}" (${lesson.unitTitle}).\n`
  if (!moveOn) {
    return {
      directive: `${header}${stageTask(stage.id, lesson, reviewMistakes)}`,
      stageIdx,
      turnsInStage: turns,
      changed: false,
    }
  }

  const next = STAGES[stageIdx + 1]
  const lead = forceNext
    ? 'The student tapped "Next" — move to the next step right now.'
    : 'Time to move on. In ONE short sentence react to the student\'s last message (correct it first if needed), then start the next step.'
  return {
    directive: `${header}${lead}\nNEXT STEP → ${stageTask(next.id, lesson, reviewMistakes)}`,
    stageIdx: stageIdx + 1,
    turnsInStage: 0,
    changed: true,
  }
}

// Context for the final feedback: what the lesson was meant to practise.
export function summaryDirective(lesson) {
  const grammar = getGrammar(lesson.id)
  return `\n\nLESSON: "${lesson.title}" (${lesson.unitTitle}). Today's words: ${wordList(lesson)}.${grammar ? ` Grammar: ${grammar.title} (${grammar.ru}).` : ''} In the feedback, mention how well the student used today's words and grammar.`
}

// Static part of the lesson context, shown in the 💡 panel.
export function lessonInfo(lesson) {
  return { words: lesson.newWords, grammar: getGrammar(lesson.id) }
}
