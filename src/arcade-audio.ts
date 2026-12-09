// Transposition moves the vocal resonances along with the note, like a fast tape.
const semitones: Record<string, number> = {
  pip: 6,
  wicks: 4,
  kip: 7,
  gus: 5,
  midge: 3,
  brick: 7,
  tilt: 6,
  fig: 5,
  tinsel: 3,
  patch: 6,
  crew: 4,
}
export function elfRate(actor: string) {
  return 2 ** ((semitones[actor] ?? 0) / 12)
}

export function createGameAudioContext() {
  let context: AudioContext
  try {
    context = new AudioContext({ sampleRate: 11025 })
  } catch (error) {
    // Some devices accept only their native output rate.
    if (!(error instanceof DOMException) || error.name !== 'NotSupportedError') throw error
    context = new AudioContext()
  }
  if (context.destination.maxChannelCount >= 1) context.destination.channelCount = 1
  return context
}

export function arcadeBus(context: AudioContext, destination: AudioNode, cutoff: number) {
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = cutoff
  filter.Q.value = 0.65
  filter.connect(destination)
  return filter
}
