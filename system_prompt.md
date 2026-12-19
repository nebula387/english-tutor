# Prompts

- `src/services/groqService.js`
  - `SYSTEM_PROMPT` — Alex, a friendly online English teacher (A2–B1). Short replies, one question at a time, one correction per message as `✏️ "wrong" → "right"` plus `💬` explanation in Russian.
  - `FREE_CHAT_DIRECTIVE` — added in "Just talk" mode: no plan, follow the student.
  - `SUMMARY_PROMPT` — final feedback: corrections with explanations, 💡 words, 🎯 tip.
- `src/services/lessonFlow.js` — the 5 lesson steps (warm-up, words, grammar, role-play, free talk). The app counts student replies and tells the model when to move to the next step.
- `src/services/grammar.js` — one grammar point per lesson.
- `src/services/curriculumService.js` — 60 lessons × 5 words.
- `src/services/topics.js` — starting topics for "Just talk".
