// Shared by both versions: start screen, video, sound and the animated picture plane.
import * as THREE from 'three'
// Wherever this script was served from (CDN or GitHub Pages), the other files sit beside it.
export const BASE = new URL('../', document.currentScript.src).href
const $ = (id) => document.getElementById(id)
const FADE_IN = 0.5, FADE_OUT = 0.8 // seconds; the real print shows through between loops

export const video = $('art')
video.muted = false

// Modest phones and slow connections get a lighter video. ?lite or ?full on the link forces one.
const params = new URLSearchParams(location.search), net = navigator.connection || {}
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
export const lite = params.has('lite') || (!params.has('full') &&
  (navigator.deviceMemory <= 4 || (!ios && navigator.hardwareConcurrency <= 4) || net.saveData || /2g|3g/.test(net.effectiveType || '')))

// Called once the AR engine has arrived, so the video never competes with it for bandwidth.
let requested = false
export function loadVideo() {
  if (requested) return
  requested = true
  video.preload = 'auto'
  const file = lite ? 'assets/art-lite.mp4' : 'assets/art.mp4'
  video.addEventListener('error', () => { video.src = '../' + file; if (visible) play() }, {once: true}) // backup copy
  video.src = BASE + file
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
export const makePlane = () => new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material)

let visible = false
let lostAt = 0
export function found() {
  if (lostAt && performance.now() - lostAt > 6000) video.currentTime = 0
  visible = true
  $('sound').hidden = false
  if (video.readyState < 3) $('hint').textContent = 'Loading the animation'
  else $('hint').hidden = true
  if (requested) play()
}
export function lost() {
  if (!visible) return
  visible = false
  lostAt = performance.now()
  video.pause()
  $('hint').textContent = 'Point your camera at the artwork'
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
export function ready() { $('start').hidden = true; if (!visible) $('hint').hidden = false }
document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); else if (visible) play() })
