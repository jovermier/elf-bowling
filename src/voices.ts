import { arcadeBus, elfRate } from './arcade-audio'
// One commentary track follows the caption, even if an older take finishes loading late.
export class ElfVoices {
  private readonly gain: GainNode
  private source?: AudioBufferSourceNode
  private loading?: AbortController

  constructor(private readonly context: AudioContext) {
    this.gain = context.createGain()
    this.gain.connect(arcadeBus(context, context.destination, 4850))
  }

  setVolume(volume: number) {
    this.gain.gain.value = volume
  }

  get busy() {
    return Boolean(this.loading || this.source)
  }

  stop() {
    this.loading?.abort()
    this.loading = undefined
    this.source?.stop()
    this.source = undefined
  }

  async play(actor: string, cue: string, onStart?: (seconds: number) => void) {
    this.stop()
    const request = new AbortController()
    this.loading = request
    // A stalled optional WAV must eventually give the lane back to the scraper.
    const timeout = setTimeout(() => {
      request.abort()
      if (this.loading === request) this.loading = undefined
    }, 8000)
    const url = `${import.meta.env.BASE_URL}voices/${actor}/${cue}.wav`
    try {
      // The browser can cache the WAV. Release the decoded buffer after playback.
      const response = await fetch(url, { signal: request.signal })
      if (!response.ok || request.signal.aborted) return
      const buffer = await this.context.decodeAudioData(await response.arrayBuffer())
      if (request.signal.aborted) return
      const source = this.context.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = elfRate(actor)
      source.connect(this.gain)
      source.onended = () => {
        source.disconnect()
        if (this.source === source) this.source = undefined
      }
      source.start()
      this.source = source
      onStart?.(buffer.duration / source.playbackRate.value)
    } catch {
      // Captions and other game audio can continue if this take fails to load.
    } finally {
      clearTimeout(timeout)
      if (this.loading === request) this.loading = undefined
    }
  }
}
