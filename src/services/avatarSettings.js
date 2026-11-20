// Live2D teacher avatars (official free sample models, fetched by
// scripts/fetch-live2d.mjs into public/live2d/).
//
// Framing: `zoom` = how many panel-heights tall the whole model is drawn
// (bigger = closer), `faceY` = where the face is, as a fraction of the model's
// height from the top. The face is placed at `FACE_AT` of the panel height.

export const AVATARS = {
  Natori: {
    label: 'Natori',
    emoji: '👨‍🏫',
    model: 'live2d/Natori/Natori.model3.json',
    zoom: 3.4,
    faceY: 0.16,
    mouthGain: 1.9, // the mouth reads as closed below ~0.4
    smile: 'Smile',
    neutral: 'Normal',
    surprised: 'Surprised',
  },
  Haru: {
    label: 'Haru',
    emoji: '👩‍🏫',
    model: 'live2d/Haru/Haru.model3.json',
    zoom: 3.4,
    faceY: 0.16,
    mouthGain: 1.5,
    smile: 'F05',
    neutral: null, // reset to default face
    surprised: 'F06',
  },
}

export const FACE_AT = 0.42

const KEY = 'english_tutor_avatar_v1'
const DEFAULTS = { enabled: true, model: 'Natori' }

export function loadAvatarSettings() {
  try {
    const s = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
    if (!AVATARS[s.model]) s.model = DEFAULTS.model
    return s
  } catch {
    return { ...DEFAULTS }
  }
}

export function saveAvatarSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch {}
}
