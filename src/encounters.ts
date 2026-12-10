import { gutterCenter, releaseSpot, type Shot } from './lane.ts'

export type CrossingAnimal = 'frog' | 'rabbit'
export type Visitor = CrossingAnimal | 'reindeer'
export const rabbitSweepRate = 0.88
// Bowling frames, including all spare attempts and tenth-frame fill balls.
export function visitorForFrame(frame: number, fled: Visitor | null = null): Visitor | null {
  if (frame >= 2 && frame <= 4) return fled === 'rabbit' ? null : 'rabbit'
  if (frame >= 5 && frame <= 7) return fled === 'frog' ? null : 'frog'
  if (frame >= 8 && frame <= 10) return fled === 'reindeer' ? null : 'reindeer'
  return null
}

export const encounterHint: Record<Visitor, string> = {
  rabbit: 'Paw taps stop? Bowl straight on the next center arrow.',
  frog: 'Throat puff settles? Bowl straight on the next center arrow.',
  reindeer: 'Antlers up? Watch for the far-left arrow.',
}

export const crossingDepth = 10
// Five half-passes of the release lamps (three at reduced speed). Each bank gets a turn.
const bankToBank = 4.5
// The next center lamp after the signal ends is at 2.25s at either sweep speed.
// Both shots reach the center landing, including the normal Santa windup.
const tellStart = 0.1
const tellEnd = 1.49
const firstHopAt = 2.5
const secondHopAt = 3.45
export function crossingPose(kind: CrossingAnimal, age: number) {
  // Let the player spot the animal before its first cue. This lead-in spans
  // whole center-to-center lamp passes at both supported sweep speeds.
  const elapsed = Math.max(0, age - bankToBank)
  const pass = Math.floor(elapsed / bankToBank)
  const t = elapsed % bankToBank
  const direction = (kind === 'rabbit' ? 1 : -1) * (pass % 2 === 0 ? 1 : -1)
  const secondHop = t >= secondHopAt
  const hop = Math.max(0, Math.min(1, (t - (secondHop ? secondHopAt : firstHopAt)) / 0.55))
  const from = secondHop ? 0 : -1
  const x = direction * 5.8 * (from + hop)
  const tell = t >= tellStart && t < tellEnd
  const lift = 4 * hop * (1 - hop) * (kind === 'frog' ? 15 : 9)
  // After landing on the far bank, turn to face the next crossing.
  const facing = secondHop && hop === 1 ? -direction : direction
  return {
    x,
    direction: facing,
    lift,
    hop,
    tell,
    pass,
    beat: (t - tellStart) / (tellEnd - tellStart),
  }
}

export type AnimalPose = { x: number; direction: number; lift: number; frame: number }
export type BankTrip = {
  from: AnimalPose
  to: number
  start: number
  duration: number
  birdPickup?: boolean
}

export function bankPose(trip: BankTrip, now: number, kind: Visitor, reduced: boolean): AnimalPose {
  const t = Math.max(0, Math.min(1, (now - trip.start) / trip.duration))
  const distance = trip.to - trip.from.x
  const direction = Math.sign(distance) || trip.from.direction
  const x = trip.from.x + distance * t
  if (t === 0) return trip.from
  if (t === 1 || Math.abs(distance) < 0.01)
    return { x, direction: -Math.sign(trip.to), frame: kind === 'reindeer' ? 6 : 0, lift: 0 }
  if (kind === 'reindeer')
    return { x, direction, frame: reduced ? 6 : Math.floor(t * 12) % 6, lift: 0 }
  const stride = (t * Math.ceil(Math.abs(distance) / 3)) % 1
  return {
    x,
    direction,
    frame: reduced ? 0 : [0, 1, 2, 3][Math.floor(stride * 4)],
    lift: trip.from.lift * (1 - t) + (reduced ? 0 : 6 * Math.sin(stride * Math.PI)),
  }
}

// At these depths ±16 leaves even the widest sprite outside the lane camera.
export function arrivalPose(kind: Visitor, age: number, reduced: boolean): AnimalPose | null {
  const duration = 1.15
  if (age >= duration) return null
  const side = kind === 'frog' ? 1 : -1
  const trip = {
    from: { x: side * 16, direction: -side, lift: 0, frame: 0 },
    to: side * (kind === 'reindeer' ? 5.75 : 5.8),
    start: 0,
    duration,
  }
  return bankPose(trip, age, kind, reduced)
}

export function smallAnimalPose(
  kind: CrossingAnimal,
  age: number,
  hit: number,
  reduced: boolean,
): AnimalPose {
  const pose = crossingPose(kind, age - Math.max(0, hit))
  let { x, lift } = pose
  let frame = 0
  if (hit >= 0) {
    if (kind === 'rabbit') {
      const t = Math.min(1, hit / 0.46)
      x += reduced ? 0 : pose.direction * 1.65 * t
      lift = reduced ? 0 : 52 * t * (1 - t)
      frame = reduced || hit >= 0.46 ? 7 : hit < 0.1 ? 4 : hit < 0.24 ? 5 : 6
    } else {
      lift = reduced || hit >= 0.14 ? 0 : 5 * Math.sin((hit / 0.14) * Math.PI)
      frame = reduced || hit >= 0.29 ? 6 : hit < 0.14 ? 4 : 5
    }
  } else if (pose.tell) {
    const accent = kind === 'rabbit' ? Math.sin(pose.beat * Math.PI * 4) > 0 : pose.beat >= 0.25
    frame = reduced || accent ? 10 : 9
  } else if (pose.hop > 0 && pose.hop < 1) {
    frame = pose.hop < 0.52 ? 1 : 2
  }
  return { x, direction: pose.direction, lift, frame }
}

export function hitsCrossingAnimal(kind: CrossingAnimal, age: number, ball: Shot) {
  if (ball.gutter || Math.abs(ball.z - crossingDepth) > 0.35) return false
  const pose = crossingPose(kind, age)
  return pose.lift <= 6 && Math.abs(ball.x - pose.x) <= 0.7
}

export const reindeerDepth = 14
export const rampX = -gutterCenter
export const antlerContactDelay = 0.23
export const antlerFlightSeconds = antlerContactDelay + 0.46
export const antlerLanding = { x: -0.35, z: 14.7 }
export const antlerRecoverySeconds = 1.1

export function returnAntlerBall(ball: Shot) {
  const slope = 0.2
  ball.x = antlerLanding.x
  ball.z = antlerLanding.z
  ball.origin = ball.x - slope * ball.z
  ball.vx = slope * ball.vz
  ball.spin = 0
  ball.slimySpin = 0
  ball.spinVelocity = 0
  ball.spinOffset = 0
  ball.gutter = false
  ball.referenceLeave = []
}
// For the deer the encounter clock starts at the ice lip, before antler contact.
export function escapeAfterHit(
  kind: Visitor,
  approachAgeAtHit: number,
  hitTime: number,
  reduced: boolean,
): BankTrip {
  const recovery = kind === 'reindeer' ? antlerContactDelay + antlerRecoverySeconds : 0.55
  const from =
    kind === 'reindeer'
      ? { x: -5.75, lift: 0, direction: 1, frame: 6 }
      : smallAnimalPose(kind, approachAgeAtHit + recovery, recovery, reduced)
  if (kind === 'frog') {
    return { from, to: 16, start: hitTime + recovery, duration: 2.2, birdPickup: true }
  }
  return {
    from,
    to: (Math.sign(from.x) || from.direction) * 16,
    start: hitTime + recovery,
    duration: reduced ? 0.65 : 0.95,
  }
}

// The bird brakes at the fallen frog, grips it, then gains height on the way out.
export function frogPickupPose(trip: BankTrip, now: number, reduced: boolean) {
  const t = Math.max(0, Math.min(1, (now - trip.start) / trip.duration))
  const descent = Math.max(0, 1 - t / 0.42)
  const ascent = Math.max(0, (t - 0.5) / 0.5)
  const carrying = t >= 0.5
  const frogX = trip.from.x + (trip.to - trip.from.x) * ascent
  const frogLift = (reduced ? 36 : 65) * ascent * (2 - ascent)
  const frog = carrying ? { ...trip.from, x: frogX, lift: frogLift, frame: 7 } : trip.from
  const bird = {
    x: frogX + (-16 - trip.from.x) * descent * descent,
    lift: frogLift + 8 + (reduced ? 36 : 65) * descent,
    frame: reduced ? 0 : Math.floor((now - trip.start) * 9) % 4,
    direction: 1,
  }
  return { frog, bird }
}

export function hitsGutterLip(ball: Shot, previousZ: number) {
  return (
    previousZ < reindeerDepth &&
    ball.z >= reindeerDepth &&
    releaseSpot(ball.origin) === 1 &&
    ball.gutter &&
    ball.x < 0
  )
}
