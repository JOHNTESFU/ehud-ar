import * as THREE from 'three'
import targetData from './image-targets/art.json'
import {makePlane, onStart, ready, found, lost, tick, fail, matchLight, CAMERA_HELP, loadVideo, lite, BASE, WORK} from '../shared/experience.js'
window.THREE = THREE

const engine = window.XR8 ? Promise.resolve() : new Promise((r) => window.addEventListener('xrloaded', r, {once: true}))
const target = WORK.props
  ? {...targetData, properties: WORK.props, resources: {}, imagePath: BASE + WORK.folder + 'target.jpg'}
  : {...targetData, imagePath: BASE + '8thwall/' + targetData.imagePath}
const slam = engine.then(() => XR8.loadChunk('slam'))
slam.then(loadVideo, loadVideo)
const canvas = document.getElementById('camerafeed')
// Room tracking needs a phone's motion sensors. A webcam falls back to image-only tracking.
const phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent))
const room = phone && !new URLSearchParams(location.search).has('imageonly') // add ?imageonly to the link to turn room tracking off

let feed
const sceneModule = (props) => {
  const plane = makePlane()
  const box = new THREE.Box3(), frustum = new THREE.Frustum(), m = new THREE.Matrix4()
  const goal = {p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3()}, shift = new THREE.Vector3()
  let placed = false, tracking = false, outOfView = 0, last = 0
  plane.visible = false
  // The target is the middle 4:3 of the artwork, so scale back up to the full picture.
  const place = ({detail: d}) => {
    if (d.name !== props.name) return
    const g = props.properties, long = Math.max(d.scaledWidth, d.scaledHeight) * d.scale, short = Math.min(d.scaledWidth, d.scaledHeight) * d.scale
    goal.p.copy(d.position); goal.q.copy(d.rotation)
    // The target may be an off-centre part of the artwork, so shift from its middle to the artwork's middle.
    // Wide artworks are stored turned 90 degrees clockwise.
    const cx = (g.left + g.width / 2) / g.originalWidth - 0.5, cy = (g.top + g.height / 2) / g.originalHeight - 0.5
    if (g.isRotated) {
      goal.s.set(long * g.originalHeight / g.height, short * g.originalWidth / g.width, 1)
      shift.set(-cy * goal.s.x, -cx * goal.s.y, 0)
    } else {
      goal.s.set(short * g.originalWidth / g.width, long * g.originalHeight / g.height, 1)
      shift.set(-cx * goal.s.x, cy * goal.s.y, 0)
    }
    goal.p.add(shift.applyQuaternion(goal.q))
    if (!placed || !room) { plane.position.copy(goal.p); plane.quaternion.copy(goal.q); plane.scale.copy(goal.s) }
    placed = tracking = plane.visible = true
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
      if (!placed) return
      if (tracking) matchLight(plane, XR8.Threejs.xrScene().camera, feed, canvas)
      if (room) { // the print is fixed in the room, so smoothing removes shake without adding lag
        const k = 1 - Math.exp(-13 * dt) // same settling time at any frame rate
        plane.position.lerp(goal.p, k); plane.quaternion.slerp(goal.q, k); plane.scale.lerp(goal.s, k)
        const {camera} = XR8.Threejs.xrScene()
        frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
        outOfView = tracking || frustum.intersectsBox(box.setFromObject(plane)) ? 0 : outOfView + dt
        if (outOfView > 1) { placed = plane.visible = false; outOfView = 0; lost() }
      }
    },
    onCameraStatusChange: ({status, video}) => { if (video) feed = video; if (status === 'failed') fail(CAMERA_HELP) },
    listeners: [
      {event: 'reality.imagefound', process: (e) => { place(e); found() }},
      {event: 'reality.imageupdated', process: place},
      // With room tracking the picture stays put; without it, it hides.
      {event: 'reality.imagelost', process: () => { tracking = false; if (!room) { placed = plane.visible = false; lost() } }},
    ],
  }
}
// Draw resolution: starts sharp, then steps down if the phone cannot keep up.
const STEPS = [2, 1.5, 1.25, 1]
let step = lite ? 1 : 0, frames = 0, elapsed = 0, warm = 0
function pace(dt) {
  if ((warm += dt) < 2 || document.hidden) return // ignore start-up
  frames++; elapsed += dt
  if (elapsed < 2.5) return
  if (frames / elapsed < 24 && step < STEPS.length - 1) { step++; warm = 0; fit() }
  frames = elapsed = 0
}
const fit = () => { const r = Math.min(devicePixelRatio, STEPS[step]); canvas.width = innerWidth * r; canvas.height = innerHeight * r }
addEventListener('resize', () => setTimeout(fit, 100))

let added = false
onStart(async () => {
  const data = target
  await slam
  if (added) XR8.stop()
  XR8.XrController.configure({imageTargetData: [data], disableWorldTracking: !room, enableLighting: false})
  fit()
  if (!added) XR8.addCameraPipelineModules([XR8.GlTextureRenderer.pipelineModule(), XR8.Threejs.pipelineModule(), XR8.XrController.pipelineModule(), sceneModule(data)])
  added = true
  XR8.run({canvas, allowedDevices: XR8.XrConfig.device().ANY})
})
