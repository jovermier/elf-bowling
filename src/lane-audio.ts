import { arcadeBus, elfRate } from './arcade-audio'
import { machineRate } from './pinsetter'
import audioUrl from './assets/lane-audio.wav'
import clips from './assets/lane-audio.json'

type Effect =
  | 'blade-contact'
  | 'pit'
  | 'pins'
  | 'raspberry'
  | 'stamp'
  | 'antlers'
  | 'rabbit'
  | 'frog'
type Clip = keyof typeof clips

// Warm the short, frequently timed cues while the first rack is being placed.
const recording = fetch(audioUrl, { signal: AbortSignal.timeout(8000) })
  .then((r) => (r.ok ? r.arrayBuffer() : null))
  .catch(() => null)

export class LaneAudio {
  readonly recordingReady: Promise<AudioBuffer | null>
  private readonly effects: GainNode
  private readonly voices: GainNode

  constructor(private readonly context: AudioContext) {
    this.effects = context.createGain()
    this.voices = context.createGain()
    this.effects.connect(arcadeBus(context, context.destination, 5100))
    this.voices.connect(arcadeBus(context, context.destination, 4850))
    this.recordingReady = recording
      .then((data) => (data ? context.decodeAudioData(data) : null))
      .catch(() => null)
  }

  setLevels(effects: number, voices: number) {
    this.effects.gain.value = effects
    this.voices.gain.value = voices
  }

  private play(
    key: Clip,
    bus: GainNode,
    level: number,
    offset = 0,
    limit = Infinity,
    rate = elfRate(key),
  ) {
    const clock = this.context
    const requested = clock.currentTime
    let canceled = false
    let source: AudioBufferSourceNode | undefined
    const [start, length] = clips[key]
    const loop = key === 'roll' || key.startsWith('chant-')
    const duration = Math.min(limit, loop ? Infinity : length - offset)
    void this.recordingReady.then((buffer) => {
      const elapsed = (clock.currentTime - requested) * rate
      if (!buffer || canceled || elapsed >= duration) return
      const gain = clock.createGain()
      gain.gain.value = level
      gain.connect(bus)
      source = clock.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = rate
      source.connect(gain)
      source.onended = () => {
        source?.disconnect()
        gain.disconnect()
      }
      source.loop = loop
      source.loopStart = start
      source.loopEnd = start + length
      const position = start + (loop ? (offset + elapsed) % length : offset + elapsed)
      if (Number.isFinite(duration)) source.start(clock.currentTime, position, duration - elapsed)
      else source.start(clock.currentTime, position)
    })
    return () => {
      canceled = true
      source?.stop()
    }
  }

  effect(key: Effect, offset = 0, limit = Infinity) {
    return this.play(key, this.effects, 1, offset, limit)
  }

  machineStroke(key: 'set' | 'grip' | 'clear', compact: boolean) {
    if (compact) {
      // Both setter cycles seat the rack with the same clack, at full-motion pitch.
      const blade = key === 'clear'
      return this.play(
        blade ? 'clear' : 'set',
        this.effects,
        1,
        blade ? 0.65 : 0.92,
        blade ? 0.35 : 0.18,
        machineRate,
      )
    }
    return this.play(key, this.effects, 1, 0, Infinity, machineRate)
  }

  chant(actors: readonly string[], elapsed: number) {
    const volume = 0.68 / Math.sqrt(Math.max(1, actors.length))
    const stops = actors.map((actor) =>
      this.play(`chant-${actor}` as Clip, this.voices, volume, elapsed),
    )
    return () => stops.forEach((stop) => stop())
  }

  flight(actors: readonly string[]) {
    const stops = [this.play('roll', this.effects, 1)]
    const volume = 0.82 / Math.sqrt(Math.max(1, actors.length))
    for (const actor of actors) {
      if (Object.hasOwn(clips, actor)) stops.push(this.play(actor as Clip, this.voices, volume))
    }
    return () => stops.forEach((stop) => stop())
  }

  cheer() {
    return this.play('santa', this.voices, 1)
  }
}
