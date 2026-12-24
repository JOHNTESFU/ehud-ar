// Works out where the mural is. Each recognised part gives its own estimate; these are combined, and
// (with room tracking) averaged over time. The averaging grows only when the readings are shaky,
// so detailed murals stay quick and flat ones stop trembling.
import {Vector3, Quaternion, Matrix4} from 'three'

const CORNERS = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]
const copy = (a) => ({p: a.p.clone(), q: a.q.clone(), w: a.w})
const toward = (a, b, k) => { a.p.lerp(b.p, k); a.q.slerp(b.q, k) }

export class Steady {
  constructor(ratio) { this.ratio = ratio; this.eye = new Vector3(); this.view = new Matrix4(); this.reset() } // ratio = height / width
  reset() { this.state = null; this.prev = null; this.age = 0; this.bad = 0; this.noise = 0.5; this.pull = [0, 0]; this.size = 0; this.pulling = 0; this.follow = 0; this.glide = false }

  // How far apart two estimates look from the camera, in percent of the mural's width.
  gap(a, b) {
    const depth = -a.p.clone().applyMatrix4(this.view).z, u = new Vector3(), v = new Vector3()
    let sum = 0
    for (const [x, y] of CORNERS) {
      u.set(x * a.w, y * a.w * this.ratio, 0).applyQuaternion(a.q).add(a.p).applyMatrix4(this.view)
      v.set(x * b.w, y * b.w * this.ratio, 0).applyQuaternion(b.q).add(b.p).applyMatrix4(this.view)
      if (u.z >= 0 || v.z >= 0) return 99
      sum += Math.hypot(u.x / u.z - v.x / v.z, u.y / u.z - v.y / v.z)
    }
    return Math.min(99, sum / 4 * depth / a.w * 100)
  }

  // Same picture on screen, but with the given width: slide it along the line of sight.
  resize(a, w) { a.p.sub(this.eye).multiplyScalar(w / a.w).add(this.eye); a.w = w; return a }

  // seen: [{p, q, w, weight}] this frame. camera: its matrixWorld. dt: seconds since the last reading.
  update(seen, camera, dt, smooth) {
    this.eye.setFromMatrixPosition(camera); this.view.copy(camera).invert()
    if (!seen.length) return this.state
    const widths = seen.map((s) => s.w).sort((a, b) => a - b), width = widths[widths.length >> 1]
    const all = seen.map((s) => ({...this.resize(copy(s), width), weight: s.weight || 1}))
    // Start from the estimate that agrees best with the others, then pull it toward them.
    let now = all[0]
    if (all.length > 1) {
      let best = Infinity
      for (const a of all) { const c = all.reduce((t, b) => t + b.weight * Math.min(20, this.gap(a, b)), 0); if (c < best) { best = c; now = a } }
      const mix = copy(now)
      let total = now.weight
      for (const b of all) {
        if (b === now) continue
        const w = b.weight / (1 + this.gap(now, b) ** 2)
        total += w; toward(mix, b, w / total)
      }
      now = mix
    }
    if (!this.state) { this.reset(); this.state = copy(now); this.prev = copy(now); return this.state }
    if (!smooth) { // no room tracking: calm the trembling while still, keep up at once when the view moves
      const s = this.state, k = Math.min(1, Math.max(1 - Math.exp(-dt / 0.15), this.gap(now, s)))
      this.resize(s, s.w * (now.w / s.w) ** k)
      toward(s, this.resize(copy(now), s.w), k)
      return s
    }

    const s = this.state
    this.noise += (Math.min(5, this.gap(now, this.prev)) * 0.7 - this.noise) * (1 - Math.exp(-dt / 0.7))
    this.prev = copy(now)
    const off = this.gap(this.resize(copy(now), s.w), s), limit = Math.max(2, 3 * this.noise)
    // One odd reading is mostly ignored. If they keep disagreeing, the room has shifted: glide to the new place, never jump.
    this.bad = off > limit ? this.bad + dt : Math.max(0, this.bad - 2 * dt)
    if (this.bad > 0.7) { this.glide = true; this.bad = 0 }
    if (off < 1) this.glide = false
    this.age += dt
    // Shake pulls in random directions. A steady pull one way means the phone has lost the room, so follow the picture.
    const a = now.p.clone().applyMatrix4(this.view), b = s.p.clone().applyMatrix4(this.view), f = 1 - Math.exp(-dt / 0.25), scale = -b.z / s.w * 100
    const x = (a.x / -a.z - b.x / -b.z) * scale, y = (a.y / -a.z - b.y / -b.z) * scale
    this.pull[0] += (x - this.pull[0]) * f; this.pull[1] += (y - this.pull[1]) * f; this.size += (Math.hypot(x, y) - this.size) * f
    const pull = Math.hypot(...this.pull), steadyPull = pull > 1 && pull > 0.75 * this.size
    // It must last a moment (not one bad reading), and following then continues for a while.
    this.pulling = steadyPull ? this.pulling + Math.min(dt, 0.05) : 0 // at least a few readings, even at a low frame rate
    this.follow = this.pulling > 0.2 ? 1.5 : Math.max(0, this.follow - dt)
    const adrift = this.follow > 0
    const lag = adrift ? 0.07 : this.glide ? 0.25 : Math.min(1.2, Math.max(0.25, 0.4 * this.noise)), settle = Math.min(Math.max(this.age * 0.6, 0.03), lag)
    const k = (1 - Math.exp(-dt / settle)) * Math.min(1, (adrift ? 3 : 1) * limit / Math.max(off, 1e-6))
    this.resize(s, s.w * (now.w / s.w) ** k)
    toward(s, this.resize(copy(now), s.w), k)
    return s
  }
}
