import * as THREE from 'three'
import targetData from './image-targets/art.json'
import {makePlane, onStart, ready, found, lost, tick, fail, matchLight, CAMERA_HELP, loadVideo, lite, BASE, WORK} from '../shared/experience.js'
import {Steady} from '../shared/steady.js'
window.THREE = THREE

const engine = window.XR8 ? Promise.resolve() : new Promise((r) => window.addEventListener('xrloaded', r, {once: true}))
// Each mural is recognised by one or more parts of its picture. Weight = how far to trust each part.
const parts = WORK.targets || [{props: WORK.props || targetData.properties, image: WORK.props ? 'target.jpg' : null}]
const targets = parts.map((t, i) => ({...targetData, name: 'part' + i, properties: t.props, resources: {},
  imagePath: BASE + (t.image ? WORK.folder + t.image : '8thwall/' + targetData.imagePath)}))
const slam = engine.then(() => XR8.loadChunk('slam'))
slam.then(loadVideo, loadVideo)
const canvas = document.getElementById('camerafeed')
// Room tracking needs a phone's motion sensors. A webcam falls back to image-only tracking.
const phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent))
const room = phone && !new URLSearchParams(location.search).has('imageonly') // add ?imageonly to the link to turn room tracking off

let feed
const sceneModule = () => {
  const plane = makePlane()
  const box = new THREE.Box3(), frustum = new THREE.Frustum(), m = new THREE.Matrix4(), shift = new THREE.Vector3()
  const g0 = parts[0].props, ratio = g0.isRotated ? g0.originalWidth / g0.originalHeight : g0.originalHeight / g0.originalWidth
  const steady = new Steady(ratio), active = new Set()
  let seen = [], placed = false, outOfView = 0, last = 0, lastSeen = 0
  plane.visible = false
  // Turn "this part is here" into "the whole mural is here". Wide parts are stored turned 90 degrees clockwise.
  const place = ({detail: d}) => {
    const part = parts[+d.name.slice(4)]
    if (!part) return
    const g = part.props, unit = Math.min(d.scaledWidth, d.scaledHeight) * d.scale / Math.min(g.width, g.height)
    const cx = g.left + g.width / 2 - g.originalWidth / 2, cy = g.top + g.height / 2 - g.originalHeight / 2
    const q = new THREE.Quaternion().copy(d.rotation)
    shift.set(g.isRotated ? -cy : -cx, g.isRotated ? -cx : cy, 0).multiplyScalar(unit).applyQuaternion(q)
    active.add(d.name)
    seen.push({p: new THREE.Vector3().copy(d.position).add(shift), q, w: unit * (g.isRotated ? g.originalHeight : g.originalWidth), weight: part.weight})
  }
  return {
    name: 'art',
    onStart: () => {
      const {scene, camera} = XR8.Threejs.xrScene()
      scene.add(plane)
      camera.position.set(0, 2, 0)
      XR8.XrController.updateCameraProjectionMatrix({origin: camera.position, facing: camera.quaternion})
      window.__ar = {plane, camera, scene}
      ready()
    },
    onUpdate: () => {
      const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000)
      last = now
      tick(); pace(dt)
      const {camera} = XR8.Threejs.xrScene()
      if (seen.length) {
        camera.updateMatrixWorld()
        const at = steady.update(seen, camera.matrixWorld, Math.min(0.4, (now - lastSeen) / 1000), room)
        lastSeen = now; seen = []
        plane.position.copy(at.p); plane.quaternion.copy(at.q); plane.scale.set(at.w, at.w * ratio, 1)
        if (!placed) { placed = plane.visible = true; found() }
      }
      if (!placed) return
      if (active.size) matchLight(plane, camera, feed, canvas)
      if (room) {
        frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
        outOfView = active.size || frustum.intersectsBox(box.setFromObject(plane)) ? 0 : outOfView + dt
      }
      // With room tracking the picture stays put until you look away; without it, it hides when recognition stops.
      // If the phone has lost the room and cannot see the mural either, hide the picture instead of letting it float about.
      const lostRoom = room && steady.follow > 0 && now - lastSeen > 600
      if (room ? outOfView > 1 || lostRoom : !active.size) { placed = plane.visible = false; outOfView = 0; steady.reset(); lost() }
    },
    onCameraStatusChange: ({status, video}) => { if (video) feed = video; if (status === 'failed') fail(CAMERA_HELP) },
    listeners: [
      {event: 'reality.imagefound', process: place},
      {event: 'reality.imageupdated', process: place},
      {event: 'reality.imagelost', process: ({detail: d}) => active.delete(d.name)},
    ],
  }
}
// Draw resolution: starts sharp, then drops once, straight to what the phone can manage.
// The engine draws one frame at the wrong zoom whenever the canvas changes size, so a still copy covers that moment.
const STEPS = [2, 1.5, 1.25, 1]
let step = lite ? 1 : 0, frames = 0, elapsed = 0, warm = 0, resizeSoon = false, covered = 0
const cover = Object.assign(document.createElement('canvas'), {hidden: true})
cover.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none'
canvas.after(cover)
function pace(dt) {
  if ((warm += dt) < 1.5 || document.hidden) return // ignore start-up
  frames++; elapsed += dt
  if (elapsed < 2) return
  const fps = frames / elapsed
  if (fps < 24 && step < STEPS.length - 1) { step = Math.min(STEPS.length - 1, step + (fps < 14 ? 3 : fps < 19 ? 2 : 1)); warm = -8; resizeSoon = true }
  frames = elapsed = 0
}
// The canvas is as tall as the screen with the address bar hidden (100lvh), so the bar sliding in and out changes nothing.
const fit = () => {
  const r = Math.min(devicePixelRatio, STEPS[step]), w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r)
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
}
const coverModule = {name: 'cover', onRender: () => {
  if (covered && !--covered) cover.hidden = true
  if (!resizeSoon) return
  resizeSoon = false
  cover.width = canvas.width; cover.height = canvas.height
  cover.style.width = canvas.clientWidth + 'px'; cover.style.height = canvas.clientHeight + 'px'
  cover.getContext('2d').drawImage(canvas, 0, 0)
  cover.hidden = false; covered = 4
  fit()
}}
addEventListener('resize', () => setTimeout(fit, 100))

let added = false
onStart(async () => {
  await slam
  if (added) XR8.stop()
  XR8.XrController.configure({imageTargetData: targets, disableWorldTracking: !room, enableLighting: false})
  fit()
  if (!added) XR8.addCameraPipelineModules([XR8.GlTextureRenderer.pipelineModule(), XR8.Threejs.pipelineModule(), XR8.XrController.pipelineModule(), sceneModule(), coverModule])
  added = true
  XR8.run({canvas, allowedDevices: XR8.XrConfig.device().ANY})
})
