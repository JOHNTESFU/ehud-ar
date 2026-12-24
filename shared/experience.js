// Shared by both versions: start screen, video, sound and the animated picture plane.
import * as THREE from 'three'
// Wherever this script was served from (CDN or GitHub Pages), the other files sit beside it.
export const BASE = new URL('../', document.currentScript.src).href
// A page can name another artwork (see works/). Without one, this is the original EHUD piece.
export const WORK = window.WORK || {}
const FILES = WORK.folder || 'assets/', HINT = WORK.hint || 'Point your camera at the artwork'
const $ = (id) => document.getElementById(id)
const FADE_IN = 0.5, FADE_OUT = 0.8 // seconds; the real print shows through between loops

export const video = $('art')
video.muted = false

// Modest phones and slow connections get a lighter video. ?lite or ?full on the link forces one.
const params = new URLSearchParams(location.search), net = navigator.connection || {}
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
export const lite = params.has('lite') || (!params.has('full') &&
  (navigator.deviceMemory <= 4 || (!ios && navigator.hardwareConcurrency <= 4) || net.saveData || /2g|3g/.test(net.effectiveType || '')))

// A mural can have several videos ("videos" in its work.json). Each visit plays one at random, never the same one
// twice in a row on the same phone. ?video=2 on the link picks the second one, for testing.
const VIDEOS = WORK.videos || ['art']
function pickVideo() {
  const asked = parseInt(params.get('video'), 10)
  if (asked >= 1 && asked <= VIDEOS.length) return VIDEOS[asked - 1]
  if (VIDEOS.length < 2) return VIDEOS[0]
  const key = 'last-video:' + location.pathname
  let last = null
  try { last = localStorage.getItem(key) } catch {}
  const fresh = VIDEOS.filter((v) => v !== last), pick = fresh[Math.floor(Math.random() * fresh.length)]
  try { localStorage.setItem(key, pick) } catch {}
  return pick
}
const CHOSEN = pickVideo()
// Some videos reach beyond the artwork: "areas" in work.json gives [left, top, width, height] in artwork pixels.
const AREA = (WORK.areas || {})[CHOSEN]

// Called once the AR engine has arrived, so the video never competes with it for bandwidth.
let requested = false
export function loadVideo() {
  if (requested) return
  requested = true
  video.preload = 'auto'
  const name = FILES + CHOSEN, small = name + '-lite.mp4', file = lite ? small : name + '.mp4'
  // If a copy fails, or sends nothing for a few seconds, move on to the next: lighter video, then the copy on this site,
  // then round again (the CDN is often ready by then).
  const copies = [...new Set([BASE + file, BASE + small, new URL('../' + small, location.href).href, new URL('../' + file, location.href).href])]
  let at = 0, quiet
  const last = copies.length * 4 - 1
  const wait = () => { clearTimeout(quiet); if (video.readyState < 3 && at < last) quiet = setTimeout(next, 6000) }
  const next = () => {
    clearTimeout(quiet)
    if (video.readyState >= 3 || at >= last) return
    video.src = copies[++at % copies.length]
    wait()
    if (visible) play()
  }
  video.addEventListener('error', next)
  video.addEventListener('progress', () => { if (video.buffered.length) wait() })
  video.addEventListener('canplay', () => clearTimeout(quiet))
  video.src = copies[0]
  wait()
  if (visible) play()
}
function play() {
  video.play().catch((e) => {
    if (e.name !== 'NotAllowedError') return
    video.muted = true; soundLabel(); video.play().catch(() => {})
  })
}

const texture = new THREE.VideoTexture(video)
texture.colorSpace = THREE.SRGBColorSpace
const material = new THREE.MeshBasicMaterial({map: texture, transparent: true, opacity: 0, toneMapped: false})
if (WORK.feather) { // soft edges, so the picture melts into the real wall
  const n = 256, data = new Uint8Array(n * n * 4), r = AREA ? AREA[2] / AREA[3] : WORK.width / WORK.height
  const edge = AREA ? WORK.feather * WORK.width / AREA[2] : WORK.feather
  const soft = (d) => { const t = Math.max(0, Math.min(1, d / edge)); return t * t * (3 - 2 * t) }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / (n - 1), v = y / (n - 1), a = 255 * soft(Math.min(u, 1 - u)) * soft(Math.min(v, 1 - v) / r)
    data.fill(a, (y * n + x) * 4, (y * n + x) * 4 + 4)
  }
  material.alphaMap = new THREE.DataTexture(data, n, n)
  material.alphaMap.magFilter = material.alphaMap.minFilter = THREE.LinearFilter
  material.alphaMap.needsUpdate = true
}
export const makePlane = () => {
  const shape = new THREE.PlaneGeometry(1, 1)
  if (AREA) {
    const [x, y, w, h] = AREA, W = WORK.width, H = WORK.height
    shape.scale(w / W, h / H, 1).translate((x + w / 2) / W - 0.5, 0.5 - (y + h / 2) / H, 0)
  }
  return new THREE.Mesh(shape, material)
}

// Match the room's light: compare the wall seen by the camera with the wall in the artwork, and tint the video.
const probe = document.createElement('canvas').getContext('2d', {willReadFrequently: true})
const spot = new THREE.Vector3(), tint = [1, 1, 1]
let nextLook = 0
export function matchLight(plane, camera, feed, screen) {
  const now = performance.now()
  if (!WORK.wall || !feed || !feed.videoWidth) return
  if (now > nextLook) {
    nextLook = now + 400
    const w = 96, h = Math.round(w * feed.videoHeight / feed.videoWidth), k = Math.max(screen.width / w, screen.height / h)
    probe.canvas.width = w; probe.canvas.height = h
    probe.drawImage(feed, 0, 0, w, h)
    const px = probe.getImageData(0, 0, w, h).data, seen = [[], [], []]
    plane.updateMatrixWorld()
    for (const [u, v, ...rgb] of WORK.wall) {
      spot.set(u - 0.5, 0.5 - v, 0).applyMatrix4(plane.matrixWorld).project(camera)
      if (Math.abs(spot.x) > 0.98 || Math.abs(spot.y) > 0.98 || spot.z > 1) continue
      const x = Math.floor(w / 2 + spot.x * screen.width / 2 / k), y = Math.floor(h / 2 - spot.y * screen.height / 2 / k), i = (y * w + x) * 4
      if (x >= 0 && y >= 0 && x < w && y < h) rgb.forEach((c, n) => seen[n].push((px[i + n] + 1) / (c + 1)))
    }
    if (seen[0].length > 2) seen.forEach((a, n) => { a.sort((p, q) => p - q); tint[n] = Math.min(1.5, Math.max(0.35, a[a.length >> 1])) ** 2.2 })
  }
  const c = material.color
  c.setRGB(c.r + (tint[0] - c.r) * 0.08, c.g + (tint[1] - c.g) * 0.08, c.b + (tint[2] - c.b) * 0.08, THREE.LinearSRGBColorSpace)
}

let visible = false
let lostAt = 0
export function found() {
  if (lostAt && performance.now() - lostAt > 6000) video.currentTime = 0
  visible = true
  $('sound').hidden = !!WORK.silent
  if (video.readyState < 3) $('hint').textContent = 'Loading the animation'
  else $('hint').hidden = true
  if (requested) play()
}
export function lost() {
  if (!visible) return
  visible = false
  lostAt = performance.now()
  video.pause()
  $('hint').textContent = HINT
  $('hint').hidden = false
}
export function tick() {
  if (visible && video.readyState > 2 && !$('hint').hidden) $('hint').hidden = true
  const t = video.currentTime, d = video.duration || 1
  material.opacity = video.readyState < 2 ? 0 : Math.max(0, Math.min(1, t / FADE_IN, (d - t) / FADE_OUT))
}
video.addEventListener('ended', () => setTimeout(() => { if (visible) { video.currentTime = 0; play() } }, 900))

const ICON = {
  on: '<svg viewBox="0 0 24 24"><path d="M4 10v4h3l5 4V6L7 10z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg>',
  off: '<svg viewBox="0 0 24 24"><path d="M4 10v4h3l5 4V6L7 10z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
}
function soundLabel() {
  $('sound').innerHTML = (video.muted ? ICON.off : ICON.on) + (video.muted ? 'Sound off' : 'Sound on')
  $('sound').setAttribute('aria-pressed', String(!video.muted))
}
soundLabel()
$('sound').onclick = () => { video.muted = !video.muted; soundLabel() }

export function fail(message) {
  $('start').hidden = false
  $('go').disabled = false
  $('go').textContent = 'Try again'
  $('error').textContent = message
  $('error').hidden = false
}
export const CAMERA_HELP = 'The camera could not open. Allow camera access for this site in your browser settings, or open this link in Safari or Chrome, then try again.'

// Everything a phone needs permission for has to begin inside the tap itself.
export function onStart(run) {
  $('go').onclick = async () => {
    $('error').hidden = true
    if (!navigator.mediaDevices?.getUserMedia) return fail('This browser cannot open the camera. Open the link in Safari or Chrome, using an https address.')
    $('go').disabled = true
    $('go').textContent = 'Loading'
    const motion = window.DeviceMotionEvent?.requestPermission?.().catch(() => 'denied')
    video.play().catch(() => {}); video.pause() // a play() inside the tap lets sound start later
    try {
      await motion
      await run()
    } catch (e) { console.error(e); fail(CAMERA_HELP) }
  }
  $('go').disabled = false
  $('go').textContent = 'Start'
}
// If nothing is recognised for a while, say what helps.
const TIPS = ['Move closer until it nearly fills the screen', 'Hold steady, and add light if the room is dark', HINT]
let waiting = 0, tip = 0
export function ready() {
  $('start').hidden = true
  if (!visible) $('hint').hidden = false
  clearInterval(waiting)
  let quiet = 0
  waiting = setInterval(() => {
    quiet = visible || document.hidden ? 0 : quiet + 1
    if (quiet && quiet % 7 === 0) $('hint').textContent = TIPS[tip++ % TIPS.length]
  }, 1000)
}
document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); else if (visible) play() })
