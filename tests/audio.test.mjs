import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import cast from '../src/content.json' with { type: 'json' }
import cues from '../src/assets/lane-audio.json' with { type: 'json' }
import { cycleSeconds, machineRate } from '../src/pinsetter.ts'

function pcmSamples(path) {
  const bytes = readFileSync(new URL(path, import.meta.url))
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', path)
  assert.equal(bytes.toString('ascii', 8, 12), 'WAVE', path)
  let validFormat = false
  let samples
  for (let i = 12; i + 8 <= bytes.length;) {
    const kind = bytes.toString('ascii', i, i + 4)
    const length = bytes.readUInt32LE(i + 4)
    const start = i + 8
    assert.ok(start + length <= bytes.length, path)
    if (kind === 'fmt ') {
      assert.equal(bytes.readUInt16LE(start), 1, path + ' PCM')
      assert.equal(bytes.readUInt16LE(start + 2), 1, path + ' mono')
      assert.equal(bytes.readUInt32LE(start + 4), 11025, path + ' sample rate')
      assert.equal(bytes.readUInt16LE(start + 14), 16, path + ' bit depth')
      assert.equal(bytes.readUInt16LE(start + 12), 2, path + ' block alignment')
      assert.equal(bytes.readUInt32LE(start + 8), 22050, path + ' bytes per second')
      validFormat = true
    }
    if (kind === 'data') samples = bytes.subarray(start, start + length)
    i = start + length + (length % 2)
  }
  assert.ok(validFormat && samples?.length && samples.length % 2 === 0, path)
  return samples
}

// Ignore dither and isolated clicks in an otherwise empty export.
function assertAudible(samples, id) {
  let audible = 0
  for (let i = 0; i < samples.length; i += 2) {
    if (Math.abs(samples.readInt16LE(i)) > 327) audible++
    if (audible >= 882) return
  }
  assert.fail(id + ' has less than 80 ms of signal above −40 dBFS')
}

test('all shipped voice takes contain audible 11,025 Hz, 16-bit mono PCM', () => {
  const dir = new URL('../public/voices/', import.meta.url)
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    assert.match(entry.name, /\.wav$/)
    assertAudible(pcmSamples(pathToFileURL(join(entry.parentPath, entry.name))), entry.name)
  }
})

test('every lane cue fits inside the 11,025 Hz, 16-bit mono PCM bank', () => {
  const samples = pcmSamples('../src/assets/lane-audio.wav')
  const frames = samples.length / 2
  for (const [id, [start, length]] of Object.entries(cues)) {
    assert.ok(start >= 0 && length > 0 && Math.round((start + length) * 11025) <= frames, id)
  }
  const castIds = cast.characters.map((actor) => actor.id)
  for (const id of ['santa', ...castIds, ...castIds.map((actor) => 'chant-' + actor)]) {
    const [start, length] = cues[id]
    assertAudible(
      samples.subarray(2 * Math.round(start * 11025), 2 * Math.round((start + length) * 11025)),
      id,
    )
  }
})

test('every elf has a distinct two-second voice segment for the synchronized picket chant', () => {
  const starts = new Set()
  for (const { id } of cast.characters) {
    const [start, duration] = cues[`chant-${id}`]
    assert.equal(duration, 2, id)
    starts.add(start)
  }
  assert.equal(starts.size, cast.characters.length)
})

test('setter audio follows the fresh-rack and spare-lift animation lengths', () => {
  const bank = pcmSamples('../src/assets/lane-audio.wav')
  for (const [key, seconds] of [
    ['set', cycleSeconds.set],
    ['grip', cycleSeconds.pickup],
    ['clear', cycleSeconds.clear],
  ]) {
    const [start, length] = cues[key]
    assert.equal(Math.round(length * 11025), Math.round(seconds * machineRate * 11025), key)
    const first = 2 * Math.round(start * 11025)
    const last = first + 2 * Math.round(length * 11025)
    assertAudible(bank.subarray(first, last), key)
  }
})

test('the scraper motor is silent once the blade reaches the pit', () => {
  const bank = pcmSamples('../src/assets/lane-audio.wav')
  const [start, length] = cues.clear
  const firstSample = Math.round(start * 11025)
  const parked = 2 * (firstSample + Math.ceil(length * 0.93 * 11025))
  const end = 2 * (firstSample + Math.round(length * 11025))
  assertAudible(bank.subarray(2 * firstSample, parked), 'scraper')
  assert.ok(bank.subarray(parked, end).every((byte) => byte === 0))
})

test('spare pickup plays the full fresh-rack motors in pickup order at matching pitch and level', () => {
  const bank = pcmSamples('../src/assets/lane-audio.wav')
  for (const [freshStart, pickupStart] of [
    [0.025, 1.105],
    [1.105, 0.025],
  ]) {
    const motor = (key, at) => {
      // Avoid the latch and seat accents at the ends of the strokes.
      const sample = Math.round(cues[key][0] * 11025) + Math.round(at * 11025) + 2600
      return bank.subarray(sample * 2, (sample + 6400) * 2)
    }
    assert.deepEqual(motor('grip', pickupStart), motor('set', freshStart))
  }
})
