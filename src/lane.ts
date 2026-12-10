import { fullRackImpact } from './release-patterns.ts'

// Lane-space x is lateral. z increases from the foul line toward the rack.
export type Pin = {
  id: number
  x: number
  z: number
  vx: number
  vz: number
  down: boolean
  age: number
}
export type Shot = {
  x: number
  z: number
  vx: number
  vz: number
  origin: number
  spin: number
  skidEnd: number
  referenceLeave: readonly number[] | null
  gutter: boolean
  slimySpin: -1 | 0 | 1
  spinOffset: number
  spinVelocity: number
}
export const headpinDepth = 16
export function rack(): Pin[] {
  const pins: Pin[] = []
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col <= row; col++) {
      pins.push({
        id: pins.length,
        x: (col - row / 2) * 1.48,
        z: headpinDepth + row * 1.13,
        vx: 0,
        vz: 0,
        down: false,
        age: 0,
      })
    }
  }
  return pins
}
export const ballExitZ = 23
export const stepSize = 1 / 120
export const sweepWidth = 3.42
export const gutterCenter = 3.9
export const gutterEdge = 3.55
export const arrowsPerSide = 7
export const sweepCycleSeconds = 1.8
export const confettiRadius = 1.65
export function releasePosition(seconds: number) {
  const pass = (seconds % sweepCycleSeconds) / (sweepCycleSeconds / 2)
  return sweepWidth * (1 - 2 * Math.abs(1 - pass))
}
export function releaseArrow(x: number) {
  return Math.round((x / sweepWidth + 1) * arrowsPerSide)
}
// Visible spot, numbered 1–15. A half step lights both neighboring arrows.
export function releaseSpot(x: number) {
  const position = (x / sweepWidth + 1) * arrowsPerSide
  const nearest = Math.round(position)
  return 1 + (Math.abs(position - nearest) < 0.33 ? nearest : Math.floor(position) + 0.5)
}
export function aimSlope(aim: number) {
  return (aim * 4.15) / 16
}
// Lateral displacement from side spin once the ball grips the ice.
function hookOffset(spin: number, skidEnd: number, z: number) {
  const run = Math.max(0, z - skidEnd)
  if (spin === 0) return 0
  const curvature = 0.123 * spin
  // After the hook sets, the ball rolls on its new heading through the deck.
  const turning = Math.min(run, 0.17 / Math.abs(curvature))
  return curvature * turning * (2 * run - turning)
}
export function release(aim: number, releaseX: number, standing = 10, random = Math.random): Shot {
  const vz = 12
  const spot = releaseSpot(releaseX)
  const referenceThrow = aim === 0 && standing === 10
  const impact = referenceThrow ? fullRackImpact(spot, random) : null
  const offset = releaseX / sweepWidth
  const spin = offset * Math.abs(offset)
  // Near the rails the ball skids longer before its stronger hook takes hold.
  const edge = Math.min(1, Math.max(0, (Math.abs(offset) - 0.57) / 0.36))
  const skidEnd = 4 + 7 * edge * edge * (3 - 2 * edge)
  const slope = impact
    ? (impact.deckX - releaseX - hookOffset(spin, skidEnd, headpinDepth)) / headpinDepth
    : aimSlope(aim)
  return {
    x: releaseX,
    z: 0,
    vx: slope * vz,
    vz,
    origin: releaseX,
    spin,
    skidEnd,
    referenceLeave: impact?.leave ?? null,
    gutter: false,
    slimySpin: 0,
    spinOffset: 0,
    spinVelocity: 0,
  }
}

export function addSlimySpin(ball: Shot, direction: -1 | 1) {
  ball.slimySpin = direction
  ball.referenceLeave = null
}
// Distances are in lane units. Secondary hits shed speed as they travel through the rack.
const ballContactRadius = 0.86
const pinContactRadius = 0.65
const pinSpeedTransfer = 0.56

function knock(pin: Pin, dx: number, dz: number, speed: number, minForwardSpeed = 1.3) {
  const distance = Math.hypot(dx, dz) || 1
  pin.down = true
  pin.vx = (dx / distance) * speed
  pin.vz = Math.max(minForwardSpeed, (dz / distance) * speed)
}

export function knockWithConfetti(pins: Pin[], x: number, z: number) {
  for (const pin of pins) {
    const dx = pin.x - x
    const dz = pin.z - z
    if (!pin.down && Math.hypot(dx, dz) <= confettiRadius) knock(pin, dx, dz, 1.3, -Infinity)
  }
}

export function step(ball: Shot, pins: Pin[]) {
  ball.z += ball.vz * stepSize
  if (ball.gutter) {
    const drop = Math.abs(ball.x) + 0.25 * ball.vz * stepSize
    ball.x = Math.sign(ball.x) * Math.min(gutterCenter, drop)
  } else {
    const spinAcceleration = ball.slimySpin * 3.4
    ball.spinVelocity = Math.max(
      -1.5,
      Math.min(1.5, ball.spinVelocity + spinAcceleration * stepSize),
    )
    ball.spinOffset += ball.spinVelocity * stepSize
    ball.x =
      ball.origin +
      (ball.vx / ball.vz) * ball.z +
      hookOffset(ball.spin, ball.skidEnd, ball.z) +
      ball.spinOffset
    if (Math.abs(ball.x) >= gutterEdge) {
      ball.gutter = true
      ball.x = Math.sign(ball.x) * gutterEdge
    }
  }
  for (const pin of pins) {
    // A reference impact can still propagate through the back row after the ball drops away.
    if (pin.down || (ball.gutter && ball.referenceLeave === null)) continue
    const dx = pin.x - ball.x,
      dz = pin.z - ball.z
    if (ball.referenceLeave !== null) {
      // The impact travels back through successive rows and sideways from the ball.
      // Use the selected slot leave for both the animation and the scoring ledger.
      if (!ball.referenceLeave.includes(pin.id + 1) && dz <= 0.6 - Math.abs(dx) * 0.46)
        knock(pin, dx, Math.max(0.5, dz), ball.vz * 0.75)
    } else if (Math.hypot(dx, dz) <= ballContactRadius) {
      knock(pin, dx, dz, ball.vz * 0.75)
    }
  }
  for (const mover of pins) {
    if (!mover.down) continue
    mover.age += stepSize
    mover.x += mover.vx * stepSize
    mover.z += mover.vz * stepSize
    mover.vx *= 0.988
    mover.vz *= 0.988
    const speed = Math.hypot(mover.vx, mover.vz)
    if (ball.referenceLeave !== null || speed < 1.5) continue
    for (const target of pins) {
      if (target.down || Math.hypot(target.x - mover.x, target.z - mover.z) > pinContactRadius)
        continue
      knock(target, target.x - mover.x, target.z - mover.z, speed * pinSpeedTransfer)
    }
  }
  if (ball.z < 28) return false
  // Freeze the impact positions for the reaction beat and mechanical sweep.
  for (const pin of pins) {
    if (pin.down) {
      pin.vx = 0
      pin.vz = 0
      pin.age = 1
    }
  }
  return true
}

// Preview the committed shot on copies so chain hits and spare leaves match live play.
export function predictedPinfall(shot: Shot, pins: readonly Pin[]) {
  const ball = { ...shot }
  const standing = pins.filter((pin) => !pin.down).map((pin) => ({ ...pin }))
  while (!step(ball, standing)) {}
  return standing.filter((pin) => pin.down).map((pin) => pin.id)
}
