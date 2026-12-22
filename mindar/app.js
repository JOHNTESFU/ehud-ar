import {MindARThree} from '../vendor/mindar/mindar-image-three.prod.js'
import {makePlane, onStart, ready, found, lost, tick, loadVideo, BASE} from '../shared/experience.js'

const ART_RATIO = 768 / 1088 // height / width
let ar
onStart(async () => {
  if (!ar) {
    ar = new MindARThree({
      container: document.getElementById('stage'), imageTargetSrc: BASE + 'mindar/art.mind', maxTrack: 1,
      uiLoading: 'no', uiScanning: 'no', uiError: 'no',
      // Lower filterMinCF = steadier when still. Higher filterBeta = less lag when moving.
      filterMinCF: 0.001, filterBeta: 1000, warmupTolerance: 3, missTolerance: 8,
    })
    const plane = makePlane()
    plane.scale.set(1, ART_RATIO, 1)
    const anchor = ar.addAnchor(0)
    anchor.group.add(plane)
    anchor.onTargetFound = found
    anchor.onTargetLost = lost
    window.__ar = {ar, plane}
  }
  await ar.start()
  loadVideo()
  ar.renderer.setAnimationLoop(() => { tick(); ar.renderer.render(ar.scene, ar.camera) })
  ready()
})
