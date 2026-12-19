// Casual conversation starters. `prompt` is what the AI sees as a starting
// point; the conversation is free to drift anywhere from there.

export const FREE_CHAT = { id: 'free', label: 'Free chat', emoji: '💬', prompt: null }

export const TOPICS = [
  { id: 't-day',      emoji: '☀️', label: 'My day',          prompt: 'how the student\'s day is going, what they did today' },
  { id: 't-weekend',  emoji: '🏖️', label: 'Weekend',         prompt: 'last weekend or plans for the next weekend' },
  { id: 't-food',     emoji: '🍕', label: 'Food',            prompt: 'favourite food, cooking, cafés and restaurants' },
  { id: 't-travel',   emoji: '✈️', label: 'Travel',          prompt: 'trips, places they have been or want to visit' },
  { id: 't-movies',   emoji: '🎬', label: 'Movies & series', prompt: 'films, TV series, what they are watching now' },
  { id: 't-music',    emoji: '🎧', label: 'Music',           prompt: 'music they like, songs, concerts' },
  { id: 't-work',     emoji: '💼', label: 'Work & study',    prompt: 'their job or studies, colleagues, daily tasks' },
  { id: 't-hobbies',  emoji: '🎨', label: 'Hobbies',         prompt: 'hobbies, sport, free time activities' },
  { id: 't-tech',     emoji: '📱', label: 'Tech & apps',     prompt: 'phones, apps, games, the internet' },
  { id: 't-people',   emoji: '👨‍👩‍👧', label: 'Family & friends', prompt: 'family, friends, people in their life' },
  { id: 't-home',     emoji: '🏠', label: 'Home & city',     prompt: 'where they live, their home, their city' },
  { id: 't-dreams',   emoji: '🌟', label: 'Dreams & plans',  prompt: 'plans for the future, dreams, goals' },
]

export function randomTopic() {
  return TOPICS[Math.floor(Math.random() * TOPICS.length)]
}
