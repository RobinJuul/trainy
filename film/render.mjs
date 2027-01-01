// Renders film.html to an mp4, one frame at a time, in headless Chrome.
//   node render.mjs                 full film → ../docs/demo.mp4, and the README's highlights → ../docs/demo.gif
//   node render.mjs --stills 3,14   just those seconds → out/still-<t>.png
//   node render.mjs --prepare       only copy the app's pages, to preview film.html in a browser
// Time only moves when this script says so, so every render is identical. The film is cut into
// pieces that render at the same time (JOBS, default 5) and are joined at the end.
import { chromium } from 'playwright'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { cpSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const fps = 30
const n = 8   // motion blur: every frame is the average of 8 pictures, all different while something moves fast
const jobs = Number(process.env.JOBS ?? 5)
const here = fileURLToPath(new URL('.', import.meta.url)), out = here + 'out/', docs = here + '../docs/'

// The app's real pages, with data of a made-up person.
rmSync(out + 'app', { recursive: true, force: true })
mkdirSync(out + 'people', { recursive: true })
cpSync(here + '../page', out + 'app', { recursive: true })
execFileSync(process.execPath, [here + '../tests/people.js', out + 'people', '2027-01-01'])
renameSync(out + 'people/anna.js', out + 'app/data.js')
rmSync(out + 'people', { recursive: true })
if (process.argv.includes('--prepare')) process.exit(0)

async function open() {
  const browser = await chromium.launch({ args: ['--disable-threaded-animation', '--allow-file-access-from-files'] })
  // 2× and then scaled down, for crisp text
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, colorScheme: 'light', locale: 'en-GB' })
  page.on('pageerror', (e) => console.error('page:', e.message))
  await page.clock.setFixedTime(new Date('2027-01-01T21:05:00'))   // the evening of the example data
  await page.goto(new URL('./film.html?render=1', import.meta.url).href)
  await page.waitForFunction(() => window.film)
  const { error, duration } = await page.evaluate(() => ({ error: film.error, duration: film.duration }))
  if (error) throw new Error(error)
  const shoot = async (t, options) => { await page.evaluate((t) => film.seek(t), t); return page.screenshot(options) }
  const fast = (t) => page.evaluate((t) => film.fast(t), t)
  return { browser, duration, shoot, fast }
}

const stills = process.argv.indexOf('--stills')
if (stills !== -1) {
  const { browser, shoot } = await open()
  for (const t of (process.argv[stills + 1] ?? '3,14,21,25,32,38,44,47,54,59').split(',').map(Number)) writeFileSync(`${out}still-${t}.png`, await shoot(t, { type: 'png' }))
  await browser.close()
  process.exit(0)
}

// Subframes are spread over half a frame (a 180° shutter) and averaged by ffmpeg's tmix,
// then one frame in every `n` is kept.
const started = Date.now()
const filters = `scale=1920:1080:flags=lanczos,tmix=frames=${n},select='eq(mod(n\\,${n})\\,${n - 1})',setpts=N/${fps}/TB`
let done = 0, frames = 0
async function piece(k) {
  const { browser, duration, shoot, fast } = await open()
  frames = Math.round(duration * fps)
  const from = Math.round(frames * k / jobs), to = Math.round(frames * (k + 1) / jobs)
  const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps * n), '-i', '-', '-vf', filters, '-r', String(fps),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'medium', '-threads', '2', `${out}piece-${k}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] })
  for (let i = from; i < to; i++) {
    const different = await fast(i / fps) ? n : 2
    for (let s = 0; s < different; s++) {
      const jpeg = await shoot((i + (s / different) * 0.5) / fps, { type: 'jpeg', quality: 95 })
      for (let same = 0; same < n / different; same++) if (!ffmpeg.stdin.write(jpeg)) await once(ffmpeg.stdin, 'drain')
    }
    if (++done % 100 === 0) console.log(`${done}/${frames} frames, ${Math.round((Date.now() - started) / 1000)} s`)
  }
  ffmpeg.stdin.end()
  await once(ffmpeg, 'close')
  await browser.close()
  return `file 'piece-${k}.mp4'`
}
const list = await Promise.all(Array.from({ length: jobs }, (_, k) => piece(k)))
writeFileSync(out + 'pieces.txt', list.join('\n'))
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-i', out + 'pieces.txt', '-c', 'copy', '-movflags', '+faststart', docs + 'demo.mp4'])
for (let k = 0; k < jobs; k++) rmSync(`${out}piece-${k}.mp4`)
rmSync(out + 'pieces.txt')

// The README's animation: five moments at real speed.
const cuts = [[17, 21.4], [29.6, 32.6], [35.3, 37.5], [41, 44.2], [51.5, 54]]
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', docs + 'demo.mp4', '-filter_complex',
  `select='${cuts.map(([a, b]) => `between(t,${a},${b})`).join('+')}',setpts=N/${fps}/TB,scale=720:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`, docs + 'demo.gif'])
console.log(`wrote docs/demo.mp4 and docs/demo.gif in ${Math.round((Date.now() - started) / 1000)} s`)
