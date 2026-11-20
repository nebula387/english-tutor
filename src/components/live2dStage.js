// PixiJS + Live2D rendering for the teacher avatar. Loaded with a dynamic
// import from TeacherAvatar so the heavy libraries don't slow down app start,
// and so a missing Cubism Core (it throws on import) only disables the avatar.

import * as PIXI from 'pixi.js'
import { Live2DModel, SoundManager } from 'pixi-live2d-display/cubism4'
import { FACE_AT } from '../services/avatarSettings'

window.PIXI = PIXI
Live2DModel.registerTicker(PIXI.Ticker)
SoundManager.volume = 0

// Where the eyes/head turn, in focus units (-1..1).
const LOOK = {
  idle:      null,          // gentle random drift
  listening: [0, -0.1],     // at the student
  thinking:  [-0.55, 0.6],  // up and to the side
}

export async function createStage(container, cfg, lipSync) {
  const app = new PIXI.Application({
    resizeTo: container,
    backgroundAlpha: 0,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
  })
  container.appendChild(app.view)

  let model
  try {
    model = await Live2DModel.from(new URL(cfg.model, document.baseURI).href, { autoInteract: false })
  } catch (e) {
    app.destroy(true)
    throw e
  }
  app.stage.addChild(model)
  model.anchor.set(0.5, 0)
  const baseW = model.width / model.scale.x
  const baseH = model.height / model.scale.y
  function layout() {
    const w = app.renderer.width / app.renderer.resolution
    const h = app.renderer.height / app.renderer.resolution
    const s = (h * cfg.zoom) / baseH
    model.scale.set(s)
    model.x = w / 2
    model.y = h * FACE_AT - baseH * s * cfg.faceY
  }
  layout()
  app.renderer.on('resize', layout)

  // Mouth: written after motions, expressions and physics, right before the
  // model is evaluated, so it wins over any mouth curves in idle motions.
  const core = model.internalModel.coreModel
  model.internalModel.on('beforeModelUpdate', () => {
    const { open, form } = lipSync.value()
    core.setParameterValueById('ParamMouthOpenY', Math.min(1, open * (cfg.mouthGain || 1)))
    if (Math.abs(form) > 0.01 || open > 0.02) {
      core.setParameterValueById('ParamMouthForm', Math.max(-1, Math.min(1, form)))
    }
  })

  // Looking around.
  const focus = model.internalModel.focusController
  let mood = 'idle'
  let driftTimer = null
  function drift() {
    if (mood === 'idle') focus.focus((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.3)
    driftTimer = setTimeout(drift, 2500 + Math.random() * 3000)
  }
  drift()

  function setMood(m) {
    mood = m
    const look = LOOK[m]
    if (look) focus.focus(look[0], look[1])
  }

  async function setExpression(name) {
    const em = model.internalModel.motionManager.expressionManager
    if (!em) return
    if (name) await model.expression(name)
    else em.resetExpression()
  }

  function gesture() {
    model.motion('TapBody', undefined, 2) // NORMAL priority: won't cut a running gesture
  }

  // Tap the teacher → a small reaction.
  app.view.addEventListener('pointerup', () => {
    gesture()
    setExpression(cfg.smile)
  })

  return {
    setMood,
    setExpression,
    gesture,
    destroy() {
      clearTimeout(driftTimer)
      app.renderer.off('resize', layout)
      // Free the WebGL context right away — each lesson creates a new one.
      const gl = app.renderer.gl
      app.destroy(true, { children: true, texture: true, baseTexture: true })
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
