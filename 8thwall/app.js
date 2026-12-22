import * as THREE from 'three'
import {makePlane, onStart, ready, found, lost, tick, fail, CAMERA_HELP} from '../shared/experience.js'
window.THREE = THREE

const engine = window.XR8 ? Promise.resolve() : new Promise((r) => window.addEventListener('xrloaded', r, {once: true}))
const target = fetch('image-targets/art.json').then((r) => r.json())
const canvas = document.getElementById('camerafeed')
// Room tracking needs a phone's motion sensors. A webcam falls back to image-only tracking.
const phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent))
const room = phone && !new URLSearchParams(location.search).has('imageonly') // add ?imageonly to the link to turn room tracking off

const sceneModule = (props) => {
  const plane = makePlane()
  const box = new THREE.Box3(), frustum = new THREE.Frustum(), m = new THREE.Matrix4()
  const goal = {p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3()}
  let placed = false, tracking = false, outOfView = 0
  plane.visible = false
  // The target is the middle 4:3 of the artwork, so scale back up to the full picture.
  const place = ({detail: d}) => {
    if (d.name !== props.name) return
    const g = props.properties, long = Math.max(d.scaledWidth, d.scaledHeight) * d.scale, short = Math.min(d.scaledWidth, d.scaledHeight) * d.scale
    goal.p.copy(d.position); goal.q.copy(d.rotation)
    goal.s.set(long * g.originalHeight / g.height, short * g.originalWidth / g.width, 1)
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
      tick()
      if (!placed) return
      if (room) { // the print is fixed in the room, so smoothing removes shake without adding lag
        plane.position.lerp(goal.p, 0.2); plane.quaternion.slerp(goal.q, 0.2); plane.scale.lerp(goal.s, 0.2)
        const {camera} = XR8.Threejs.xrScene()
        frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
        outOfView = tracking || frustum.intersectsBox(box.setFromObject(plane)) ? 0 : outOfView + 1
        if (outOfView > 45) { placed = plane.visible = false; outOfView = 0; lost() }
      }
    },
    onCameraStatusChange: ({status}) => { if (status === 'failed') fail(CAMERA_HELP) },
    listeners: [
      {event: 'reality.imagefound', process: (e) => { place(e); found() }},
      {event: 'reality.imageupdated', process: place},
      // With room tracking the picture stays put; without it, it hides.
      {event: 'reality.imagelost', process: () => { tracking = false; if (!room) { placed = plane.visible = false; lost() } }},
    ],
  }
}
const fit = () => { const r = Math.min(devicePixelRatio, 2); canvas.width = innerWidth * r; canvas.height = innerHeight * r }
addEventListener('resize', () => setTimeout(fit, 100))

let added = false
onStart(async () => {
  await engine
  const data = await target
  if (added) XR8.stop()
  await XR8.loadChunk('slam')
  XR8.XrController.configure({imageTargetData: [data], disableWorldTracking: !room, enableLighting: false})
  fit()
  if (!added) XR8.addCameraPipelineModules([XR8.GlTextureRenderer.pipelineModule(), XR8.Threejs.pipelineModule(), XR8.XrController.pipelineModule(), sceneModule(data)])
  added = true
  XR8.run({canvas, allowedDevices: XR8.XrConfig.device().ANY})
})
