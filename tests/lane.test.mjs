import test from 'node:test'
import assert from 'node:assert/strict'
import {
  rack,
  release,
  step,
  releasePosition,
  aimSlope,
  sweepWidth,
  sweepCycleSeconds,
  arrowsPerSide,
  gutterCenter,
  gutterEdge,
  releaseArrow,
  releaseSpot,
  predictedPinfall,
  addSlimySpin,
  knockWithConfetti,
} from '../src/lane.ts'

import { shotOutcome } from '../src/scoring.ts'

function shoot(aim, releaseX, pins = rack(), random = Math.random) {
  const shot = release(aim, releaseX, pins.filter((p) => !p.down).length, random)
  for (let count = 0; count < 1000; count++) {
    if (step(shot, pins)) return { shot, pins, fallen: pins.filter((p) => p.down).map((p) => p.id) }
  }
  assert.fail('Shot did not settle')
}
test('a gutter cannot reenter the lane', () => {
  for (const aim of [-1, 1]) {
    const { shot, fallen } = shoot(aim, 0)
    assert.equal(shot.gutter, true)
    assert.deepEqual(fallen, [])
  }
})
test('straight full racks match all 29 frozen light states and all three documented leaves', () => {
  // Standard bowling numbers, left to right within each row.
  const leaves = new Map([
    [5.5, [[1, 2, 3, 4, 5, 6, 8, 9, 10]]],
    [
      6,
      [
        [1, 2, 3, 5, 6, 8, 9, 10],
        [1, 2, 3, 5, 6, 9, 10],
        [1, 2, 3, 5, 6, 10],
      ],
    ],
    [
      6.5,
      [
        [1, 3, 6, 10],
        [1, 3, 9],
        [1, 3],
      ],
    ],
    [
      7,
      [
        [3, 6, 9, 10],
        [3, 6, 10],
        [6, 10],
      ],
    ],
    [7.5, [[]]],
    [
      8,
      [
        [4, 7, 10],
        [6, 7, 10],
        [7, 10],
      ],
    ],
    [8.5, [[]]],
    [
      9,
      [
        [2, 4, 7, 8],
        [2, 4, 7],
        [4, 7],
      ],
    ],
    [
      9.5,
      [
        [1, 2, 4, 7],
        [1, 2, 8],
        [1, 2],
      ],
    ],
    [
      10,
      [
        [1, 2, 3, 4, 5, 7, 8, 9],
        [1, 2, 3, 4, 5, 7, 8],
        [1, 2, 3, 4, 5, 7],
      ],
    ],
    [10.5, [[1, 2, 3, 4, 5, 6, 7, 8, 9]]],
  ])
  for (let spot = 1; spot <= 15; spot += 0.5) {
    const x = ((spot - 8) * sweepWidth) / arrowsPerSide
    assert.equal(releaseSpot(x), spot)
    for (let pattern = 0; pattern < 3; pattern++) {
      const result = shoot(0, x, rack(), () => (pattern + 0.5) / 3)
      const expected = leaves.get(spot)
      if (expected) {
        assert.deepEqual(
          result.pins.filter((p) => !p.down).map((p) => p.id + 1),
          expected[pattern % expected.length],
          'spot ' + spot,
        )
      } else {
        assert.deepEqual(result.fallen, [])
        assert.equal(result.shot.gutter, true)
        assert.equal(Math.sign(result.shot.x), Math.sign(x))
      }
    }
  }
})
test('the frozen pocket pair is a strike throughout its display window in either direction', () => {
  for (const side of [-1, 1]) {
    for (const offset of [0.331, 0.5, 0.669]) {
      const outbound = (sweepCycleSeconds / 4) * (1 + (side * offset) / arrowsPerSide)
      for (const time of [outbound, sweepCycleSeconds - outbound]) {
        const x = releasePosition(time)
        assert.equal(releaseSpot(x), 8 + side * 0.5)
        assert.equal(shoot(0, x).fallen.length, 10)
      }
    }
  }
})
test('spots 5 and 11 enter the gutter closer to the deck than spots 4 and 12', () => {
  function gutterDepth(spot) {
    const ball = release(0, ((spot - 8) * sweepWidth) / 7)
    while (ball.z < 16 && !ball.gutter) step(ball, [])
    assert.ok(ball.gutter && ball.z < 16)
    return ball.z
  }
  assert.ok(gutterDepth(5) > gutterDepth(4))
  assert.ok(gutterDepth(11) > gutterDepth(12))
})
test('a spare attempt uses contact with the remaining pin even at a pocket release', () => {
  const corner = rack().slice(-1)
  assert.deepEqual(shoot(0, (0.5 * sweepWidth) / 7, corner).fallen, [])
  assert.deepEqual(shoot(0.4, (0.5 * sweepWidth) / 7, corner).fallen, [9])
})
test('a second ball counts only new hits', () => {
  const first = shoot(-0.6, 0)
  assert.ok(first.fallen.length > 0 && first.fallen.length < 10)
  const before = first.fallen.length
  const second = shoot(1, 0, first.pins)
  assert.equal(second.fallen.length - before, 0)
})

test('the release arrows travel left to right and back every 1.8 seconds', () => {
  const quarters = [-sweepWidth, 0, sweepWidth, 0, -sweepWidth]
  for (const [i, x] of quarters.entries())
    assert.ok(Math.abs(releasePosition(i * 0.45) - x) < 1e-10)
  assert.ok(releasePosition(0.4) < releasePosition(0.41))
  assert.ok(releasePosition(1.2) > releasePosition(1.21))
})
test('timing sets the starting position and manual aim independently sets the heading', () => {
  for (const x of [-3, -1.234, 0, 2.456, 3]) {
    const straight = release(0, x, 1)
    assert.equal(straight.x, x)
    step(straight, [])
    assert.equal(straight.x, x)
    for (const aim of [-0.5, 0.5]) {
      const ball = release(aim, x)
      assert.equal(ball.referenceLeave, null)
      assert.equal(ball.z, 0)
      assert.equal(ball.x, x)
      assert.equal(ball.vz, 12)
      assert.equal(ball.vx, ((aim * 4.15) / 16) * 12)
      step(ball, [])
      assert.ok(Math.abs(ball.x - (x + aimSlope(aim) * ball.z)) < 1e-10)
    }
  }
})

test('a throw that reaches the gutter after scoring reports the pinfall', () => {
  const { shot, fallen } = shoot(0.5, 0)
  assert.equal(shot.gutter, true)
  assert.ok(fallen.length > 0 && fallen.length < 10)
  assert.equal(shotOutcome(String(fallen.length), fallen.length, shot.gutter), 'open')
  assert.equal(shotOutcome('–', 0, true), 'gutter')
  assert.equal(shotOutcome('–', 0, false), 'open')
  assert.equal(shotOutcome('X', 10, true), 'strike')
  assert.equal(shotOutcome('/', 1, true), 'spare')
})
test('both striped arrow zones roll on the ice before dropping into the matching gutter', () => {
  const spacing = sweepWidth / arrowsPerSide
  for (const side of [-1, 1]) {
    for (const offset of [0, 0.49]) {
      const origin = side * (sweepWidth - offset * spacing)
      assert.equal(releaseArrow(origin), side < 0 ? 0 : arrowsPerSide * 2)
      const ball = release(0, origin)
      const pins = rack()
      while (ball.z < 10.9) {
        assert.equal(ball.x, origin)
        assert.equal(ball.gutter, false)
        step(ball, pins)
      }
      while (!ball.gutter && ball.z < 16) step(ball, pins)
      assert.ok(ball.gutter && ball.z > 11 && ball.z < 16)
      assert.ok(Math.abs(ball.x) >= gutterEdge)
      while (!step(ball, pins)) {}
      assert.equal(ball.x, side * gutterCenter)
      assert.ok(pins.every((pin) => !pin.down))
      assert.ok(shoot(-side, origin).fallen.length > 0)
      assert.deepEqual(shoot(side, origin).fallen, [])
    }
    const inside = side * (sweepWidth - 0.51 * spacing)
    assert.equal(release(-side, inside).vx, aimSlope(-side) * 12)
  }
})

test('side spin grows outwards, mirrors across the lane and vanishes at center', () => {
  const center = release(0.25, 0, 1)
  while (center.z < 18) step(center, [])
  assert.equal(center.spin, 0)
  assert.ok(Math.abs(center.x - aimSlope(0.25) * center.z) < 1e-10)
  let previousSpin = 0
  for (const x of [0.12, 0.7, 1.5, 2.4, sweepWidth]) {
    const left = release(0.8, -x, 1)
    const right = release(-0.8, x, 1)
    assert.ok(right.spin > previousSpin)
    previousSpin = right.spin
    assert.equal(left.spin, -right.spin)
    while (right.z < right.skidEnd + 2) {
      step(left, [])
      step(right, [])
      assert.ok(Math.abs(left.x + right.x) < 1e-10)
    }
    assert.ok(right.x > x + aimSlope(-0.8) * right.z)
  }
})

test('neutral gutter lights clear the rack throughout each displayed light window', () => {
  for (let i = 0; i <= 700; i++) {
    const x = sweepWidth * ((2 * i) / 700 - 1)
    const spot = releaseSpot(x)
    if (spot > 5 && spot < 11) continue
    const { shot, fallen } = shoot(0, x)
    assert.ok(shot.gutter)
    assert.deepEqual(fallen, [])
  }
})

test('the scream cast follows actual pinfall without advancing the live shot or rack', () => {
  for (const pins of [rack(), rack().slice(-1)]) {
    for (const [aim, origin] of [
      [0, 0],
      [0, sweepWidth],
      [0, sweepWidth / 14],
      [0.5, 0],
      [0.4, sweepWidth / 14],
    ]) {
      const livePins = structuredClone(pins)
      const shot = release(aim, origin, pins.length, () => 0.5)
      const initial = { ...shot }
      const chorus = predictedPinfall(shot, livePins)
      assert.deepEqual(shot, initial)
      assert.deepEqual(livePins, pins)
      while (!step(shot, livePins)) {}
      assert.deepEqual(
        chorus,
        livePins.filter((pin) => pin.down).map((pin) => pin.id),
      )
    }
  }
})

test('slimy spin steers a rolling ball smoothly in either direction', () => {
  for (const direction of [-1, 1]) {
    const baseline = release(0, 0, 10, () => 0)
    const ball = { ...baseline }
    while (ball.z < 6) {
      step(ball, [])
      step(baseline, [])
    }
    const origin = ball.x
    addSlimySpin(ball, direction)
    assert.equal(ball.x, origin)
    assert.equal(ball.referenceLeave, null)
    step(ball, [])
    step(baseline, [])
    assert.ok(Math.abs(ball.x - baseline.x) < 0.01)
    while (ball.z < 16) {
      step(ball, [])
      step(baseline, [])
    }
    const correction = (ball.x - baseline.x) * direction
    assert.ok(correction > 0.65 && correction < 1.15)
  }
})

test('confetti only knocks down standing pins close to the release point', () => {
  const pins = rack()
  pins[2].down = true
  knockWithConfetti(pins, 0, 10)
  assert.deepEqual(
    pins.filter((pin) => pin.down).map((pin) => pin.id),
    [2],
  )
  knockWithConfetti(pins, -0.6, 16.9)
  assert.deepEqual(
    pins.filter((pin) => pin.down).map((pin) => pin.id),
    [0, 1, 2, 3, 4],
  )
  assert.ok(pins[0].vx > 0)
  assert.ok(pins[0].vz < 0)
  assert.ok(pins[1].vx < 0)
  assert.equal(pins[2].vx, 0)
})
