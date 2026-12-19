// Downloads the Live2D Cubism Core runtime and the official free sample
// models into public/live2d/ (bundled into the APK, works offline).
//
// These files are not stored in git:
//  - Cubism Core: Live2D Proprietary Software License ("Redistributable Code")
//    https://www.live2d.com/eula/live2d-proprietary-software-license-agreement_en.html
//  - Sample models: Live2D Free Material License
//    https://www.live2d.com/eula/live2d-free-material-license-agreement_en.html
//
// Usage: node scripts/fetch-live2d.mjs [--force]

import fs from 'fs'
import path from 'path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..')
const OUT = path.join(ROOT, 'public', 'live2d')
const CORE_URL = 'https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js'
// Pinned to a release tag so the files never change under us.
const SAMPLES = 'https://cdn.jsdelivr.net/gh/Live2D/CubismWebSamples@5-r.5/Samples/Resources'
const MODELS = ['Natori', 'Haru']
const force = process.argv.includes('--force')

async function download(url, dest) {
  if (!force && fs.existsSync(dest)) return false
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()))
  return true
}

async function fetchModel(name) {
  const dir = path.join(OUT, name)
  const res = await fetch(`${SAMPLES}/${name}/${name}.model3.json`)
  if (!res.ok) throw new Error(`${res.status} model3.json for ${name}`)
  const json = await res.json()
  const refs = json.FileReferences

  // Motion sounds are sample voice clips — drop them, the app has its own TTS.
  for (const group of Object.values(refs.Motions || {})) {
    for (const m of group) delete m.Sound
  }

  const files = [
    refs.Moc, ...(refs.Textures || []), refs.Physics, refs.Pose, refs.DisplayInfo, refs.UserData,
    ...(refs.Expressions || []).map(e => e.File),
    ...Object.values(refs.Motions || {}).flat().map(m => m.File),
  ].filter(Boolean)

  let fetched = 0
  for (const f of files) {
    if (await download(`${SAMPLES}/${name}/${f}`, path.join(dir, f))) fetched++
  }
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, `${name}.model3.json`), JSON.stringify(json, null, 2))
  console.log(`  ${name}: ${files.length} files (${fetched} downloaded)`)
}

console.log(`Live2D assets → ${OUT}`)
const core = await download(CORE_URL, path.join(OUT, 'live2dcubismcore.min.js'))
console.log(`  Cubism Core ${core ? 'downloaded' : 'already present'}`)
for (const m of MODELS) await fetchModel(m)
console.log('Done.')
