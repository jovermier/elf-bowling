import test from 'node:test'
import assert from 'node:assert/strict'
import { rack } from '../src/lane.ts'
import {
  machinePose,
  cycleSeconds,
  scraperPose,
  sweptPinPose,
  sweepSoundStage,
} from '../src/pinsetter.ts'

test('the scraper takes the whole rack at frame end and the grippers stay retracted', () => {
  for (const t of [0, 0.15, 0.32, 0.5, 0.8, 1]) {
    const pose = machinePose('clear', t, true)
    assert.equal(pose.sweep.all, true)
    assert.equal(pose.pins.travel, 0)
    assert.equal(pose.pins.lift, 0)
    assert.equal(pose.retract, 1)
  }
  assert.ok(machinePose('clear', 0.93, true).sweep.z >= 22)
  const spare = machinePose('clear', 0.5, false)
  assert.equal(spare.sweep.all, false)
  assert.ok(spare.pins.lift > 0)
})

test('the scraper stays down at the pit after either kind of sweep', () => {
  for (const all of [false, true]) {
    const parked = scraperPose(0.93, all)
    assert.equal(parked.raised, 0)
    for (const t of [0.93, 0.96, 1]) assert.deepEqual(scraperPose(t, all), parked)
  }
})

test('fresh-rack grippers retrace the placement stroke after releasing the elves', () => {
  const set = (seconds) => machinePose('set', seconds / cycleSeconds.set, false)
  for (const seconds of [0, 0.1, 0.35, 0.6, 0.85, 1.05, 1.17]) {
    const down = set(seconds)
    const up = set(cycleSeconds.set - seconds)
    assert.deepEqual(down.grip, down.pins)
    assert.deepEqual(up.pins, { travel: 0, lift: 0 })
    assert.ok(Math.abs(up.grip.travel - down.grip.travel) < 1e-10)
    assert.ok(Math.abs(up.grip.lift - down.grip.lift) < 1e-10)
    assert.equal(down.jaw, 0)
    assert.equal(up.jaw, 1)
  }
  const opening = set(cycleSeconds.set / 2)
  assert.deepEqual(opening.grip, { travel: 0, lift: 0 })
  assert.ok(opening.jaw > 0 && opening.jaw < 1)
})

test('spare pickup and replacement use the full fresh-rack strokes on either side of the sweep', () => {
  assert.equal(cycleSeconds.pickup, cycleSeconds.set)
  assert.equal(cycleSeconds.replace, cycleSeconds.set)
  for (let i = 0; i <= 120; i++) {
    const t = i / 120
    assert.deepEqual(machinePose('pickup', t, false), machinePose('set', 1 - t, true))
    assert.deepEqual(machinePose('replace', t, false), machinePose('set', t, true))
    const spare = machinePose('clear', t, false)
    const full = machinePose('clear', t, true)
    assert.equal(spare.pins.travel, 1)
    assert.equal(spare.sweep.z, full.sweep.z)
    assert.equal(spare.sweep.raised, full.sweep.raised)
  }
})

test('scraper contact follows the pins selected for clearing and the visible drop into the pit', () => {
  const pins = rack()
  pins[9].down = true
  // A spare clear must pass the standing front elf before reaching this back-row pin.
  const advancing = scraperPose(0.48, false)
  assert.equal(sweepSoundStage(pins, advancing), 0)
  assert.equal(sweepSoundStage(pins, { ...advancing, all: true }), 1)
  assert.equal(sweepSoundStage(pins, scraperPose(0.65, false)), 1)
  for (let tick = 0; tick <= 180; tick++) {
    const sweep = scraperPose(tick / 180, false)
    const moved = sweptPinPose(pins[9], sweep)
    assert.equal(sweepSoundStage(pins, sweep), moved.sink >= 0.5 ? 2 : moved.push > 0 ? 1 : 0)
    assert.equal(sweepSoundStage(pins.slice(0, 9), sweep), 0)
  }
  assert.equal(sweepSoundStage(pins, scraperPose(1, false)), 2)
})
