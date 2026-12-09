import { rack, type Pin } from './lane.ts'

// Progress follows the game's active clock, so both cameras stop together on pause.
export type MachineCycle = 'set' | 'pickup' | 'clear' | 'replace'
const strokeSeconds = 0.94
const releaseSeconds = 0.16
// The poses and motor recordings share one clock; scale both for the in-game reset.
export const machineRate = 0.8
const setRecordingSeconds = 2 * strokeSeconds + releaseSeconds
const setterSeconds = setRecordingSeconds / machineRate
export const cycleSeconds = {
  set: setterSeconds,
  pickup: setterSeconds,
  clear: 1.8 / machineRate,
  replace: setterSeconds,
}

export function isMachineCycle(phase: string): phase is MachineCycle {
  return Object.hasOwn(cycleSeconds, phase)
}

function ease(t: number, start: number, end: number) {
  const u = Math.max(0, Math.min(1, (t - start) / (end - start)))
  return u * u * (3 - 2 * u)
}

// Sample the same depth and height curves for both directions of a fresh-rack stroke.
function placement(seconds: number) {
  return {
    travel: 1 - ease(seconds, 0, 0.845),
    lift: 31 * (1 - ease(seconds, 0.195, strokeSeconds)),
  }
}

export function machinePose(cycle: MachineCycle, t: number, emptyDeck: boolean) {
  if (cycle !== 'clear') {
    const progress = cycle === 'pickup' ? 1 - t : t
    const elapsed = progress * setRecordingSeconds
    const pins = placement(elapsed)
    const returning = elapsed > strokeSeconds + releaseSeconds
    return {
      pins,
      grip: returning ? placement((1 - progress) * setRecordingSeconds) : pins,
      jaw: ease(elapsed, strokeSeconds, strokeSeconds + releaseSeconds),
      retract: 0,
      sweep: null,
    }
  }

  // Survivors have already been lifted into the tunnel before the blade enters.
  const pins = emptyDeck ? { travel: 0, lift: 0 } : placement(0)
  return {
    pins,
    grip: pins,
    jaw: 0,
    retract: 1,
    sweep: scraperPose(t, emptyDeck),
  }
}

export function scraperPose(t: number, all: boolean) {
  return {
    all,
    z: 14.9 + 8.1 * ease(t, 0.24, 0.93),
    raised: 1 - ease(t, 0.04, 0.24),
  }
}

type Sweep = ReturnType<typeof scraperPose>
const slots = rack()

// Both cameras and the audio director use the same compressed pile and blade edge.
export function sweptPinPose(pin: Pin, sweep?: Sweep | null) {
  const slot = slots[pin.id]
  const settledZ = slot.z + Math.tanh((pin.z - slot.z) * 0.7) * 1.4
  const edge = sweep && (sweep.all || pin.down) ? sweep.z + 0.7 : settledZ
  const push = Math.max(0, edge - settledZ)
  const sink = push > 0 ? Math.max(0, Math.min(1, (edge - 21.75) / 1.35)) : 0
  return { deckZ: Math.min(22.15, settledZ + push), push, sink }
}

export function sweepSoundStage(pins: readonly Pin[], sweep: Sweep) {
  let contact = false
  for (const pin of pins) {
    const { push, sink } = sweptPinPose(pin, sweep)
    if (sink >= 0.5) return 2
    if (push > 0) contact = true
  }
  return contact ? 1 : 0
}
