import assert from 'node:assert/strict'
import test from 'node:test'
import {
  visitorForFrame,
  bankPose,
  arrivalPose,
  escapeAfterHit,
  frogPickupPose,
  smallAnimalPose,
  antlerContactDelay,
  antlerRecoverySeconds,
  crossingDepth,
  crossingPose,
  hitsCrossingAnimal,
  hitsGutterLip,
  rabbitSweepRate,
  returnAntlerBall,
} from '../src/encounters.ts'
import { rack, release, releasePosition, releaseSpot, step } from '../src/lane.ts'

function rollForContact(ball, contact) {
  while (ball.z < 15) {
    const previousZ = ball.z
    step(ball, [])
    if (contact(ball, previousZ)) return true
  }
  return false
}

for (const animal of ['rabbit', 'frog']) {
  test(animal + ' can be intercepted by reading the bank cue on either side', () => {
    const bank = animal === 'rabbit' ? -5.8 : 5.8
    for (let t = 0; t < 4.5; t += 0.05) {
      assert.equal(crossingPose(animal, t).x, bank)
      assert.equal(crossingPose(animal, t).tell, false)
    }
    for (const reduced of [false, true]) {
      const speed = reduced ? 0.6 : 1
      const windup = reduced ? 0 : 0.2
      function connects(releaseAge, aim = 0) {
        const ball = release(aim, releasePosition(releaseAge * speed), 10, () => 0)
        return rollForContact(ball, (b) =>
          hitsCrossingAnimal(animal, releaseAge + windup + b.z / b.vz, b),
        )
      }
      for (const passStart of [4.5, 9, 13.5]) {
        // Follow the visible signal, then catch the next center lamp.
        let age = passStart
        while (!crossingPose(animal, age).tell && age < passStart + 4.5) age += 0.005
        const signalStart = age
        while (crossingPose(animal, age).tell) {
          assert.equal(Math.abs(crossingPose(animal, age).x), 5.8)
          age += 0.005
        }
        assert.ok(age - signalStart >= 1.35)
        const signalEnd = age
        while (releaseSpot(releasePosition(age * speed)) !== 8 && age < passStart + 4.5)
          age += 0.005
        const centered = age
        assert.ok(centered - signalEnd > 0.7 && centered - signalEnd < 0.8)
        assert.equal(Math.abs(crossingPose(animal, signalEnd + 0.99).x), 5.8)
        assert.equal(connects(signalEnd), false)
        assert.ok(connects(centered))
        assert.equal(connects(centered, 1), false)
        assert.equal(connects(centered + 0.9 / speed), false)
      }
    }
  })
  test(animal + ' clears a ball rolling beneath its hop', () => {
    const age = 4.5 + 2.5 + 0.55 / 2
    const ball = { ...release(0, 0), x: crossingPose(animal, age).x, z: crossingDepth }
    assert.equal(hitsCrossingAnimal(animal, age, ball), false)
  })
}
test('only the far-left release reaching the left gutter takes the ice lip', () => {
  for (const [origin, aim, expected] of [
    [-3.42, 0, true],
    [-3.42, 1, false],
    [-3, -1, false],
    [3.42, 0, false],
  ]) {
    assert.equal(rollForContact(release(aim, origin), hitsGutterLip), expected)
  }
})

test('the slower lucky sweep still lines up the next center lamp with the frog', () => {
  for (const reduced of [false, true]) {
    const speed = (reduced ? 0.6 : 1) * rabbitSweepRate
    const windup = reduced ? 0 : 0.2
    for (const tellEnd of [6, 10.5, 15]) {
      let releaseAge = tellEnd / rabbitSweepRate
      while (releaseSpot(releasePosition(releaseAge * speed)) !== 8) releaseAge += 0.005
      const ball = release(0, releasePosition(releaseAge * speed), 10, () => 0)
      assert.ok(
        rollForContact(ball, (b) =>
          hitsCrossingAnimal('frog', releaseAge * rabbitSweepRate + windup + b.z / b.vz, b),
        ),
      )
    }
  }
})

test('the antler return clears a full rack or the remaining pins on a spare attempt', () => {
  for (const pins of [rack(), rack().slice(-3)]) {
    const ball = release(0, -3.42, pins.length)
    assert.ok(rollForContact(ball, hitsGutterLip))
    returnAntlerBall(ball)
    assert.equal(ball.gutter, false)
    while (!step(ball, pins)) {}
    assert.ok(pins.every((pin) => pin.down))
  }
})

test('one visitor owns each three-frame visit, including all fill throws in the tenth', () => {
  assert.deepEqual(
    Array.from({ length: 10 }, (_, i) => visitorForFrame(i + 1)),
    [
      null,
      'rabbit',
      'rabbit',
      'rabbit',
      'frog',
      'frog',
      'frog',
      'reindeer',
      'reindeer',
      'reindeer',
    ],
  )
})
test('a departure moves continuously from the last pose past the camera edge', () => {
  for (const kind of ['rabbit', 'frog', 'reindeer']) {
    const trip = {
      from: { x: -4, frame: 0, direction: 1, lift: 0 },
      to: -16,
      start: 10,
      duration: 1.65,
    }
    assert.deepEqual(bankPose(trip, 10, kind, false), trip.from)
    const midway = bankPose(trip, 10.825, kind, false)
    assert.equal(midway.direction, -1)
    assert.ok(Math.abs(midway.x + 10) < 0.0001)
    assert.equal(bankPose(trip, 12, kind, false).x, -16)
  }
})

test('hitting a visitor leaves its remaining slot empty until the next species arrives', () => {
  for (const [first, kind, next] of [
    [2, 'rabbit', 'frog'],
    [5, 'frog', 'reindeer'],
    [8, 'reindeer', null],
  ]) {
    for (let frame = first; frame < first + 3; frame++) {
      assert.equal(visitorForFrame(frame), kind)
      assert.equal(visitorForFrame(frame, kind), null)
    }
    assert.equal(visitorForFrame(first + 3, kind), next)
  }
})

test('the rabbit and reindeer finish their impact poses and flee beyond the edge', () => {
  for (const kind of ['rabbit', 'reindeer']) {
    for (const reduced of [false, true]) {
      const hitTime = 12
      const age = 7.6
      const trip = escapeAfterHit(kind, age, hitTime, reduced)
      const recovery = trip.start - hitTime
      if (kind === 'reindeer') {
        assert.ok(recovery >= antlerContactDelay + antlerRecoverySeconds - 1e-9)
        assert.equal(trip.to, -16)
      } else {
        assert.ok(recovery >= 0.46)
        assert.deepEqual(trip.from, smallAnimalPose(kind, age + recovery, recovery, reduced))
      }
      assert.equal(Math.abs(bankPose(trip, trip.start + trip.duration + 0.01, kind, reduced).x), 16)
    }
  }
})

test('visitors enter from beyond their own edge and settle continuously onto the bank', () => {
  for (const [kind, bank] of [
    ['rabbit', -5.8],
    ['frog', 5.8],
    ['reindeer', -5.75],
  ]) {
    for (const reduced of [false, true]) {
      let pose = arrivalPose(kind, 0, reduced)
      assert.equal(pose.x, Math.sign(bank) * 16)
      const frames = new Set()
      for (let i = 1; i < 115; i++) {
        const next = arrivalPose(kind, i / 100, reduced)
        assert.equal(next.direction, -Math.sign(bank))
        assert.ok(Math.abs(next.x - bank) < Math.abs(pose.x - bank))
        assert.ok(Math.abs(next.x - pose.x) < 0.1)
        if (reduced) assert.equal(next.lift, 0)
        frames.add(next.frame)
        pose = next
      }
      assert.ok(Math.abs(pose.x - bank) < 0.1)
      assert.ok(reduced || frames.size >= 4)
      assert.equal(arrivalPose(kind, 1.15, reduced), null)
    }
  }
})

test('the bird reaches the squished frog before lifting it and carries it out in both motion modes', () => {
  for (const reduced of [false, true]) {
    const trip = escapeAfterHit('frog', 7.6, 12, reduced)
    assert.equal(trip.birdPickup, true)
    assert.equal(trip.from.frame, 6)
    const pose = (t) => frogPickupPose(trip, trip.start + t * trip.duration, reduced)
    assert.equal(pose(0).bird.x, -16)
    for (const t of [0, 0.2, 0.44, 0.49]) assert.deepEqual(pose(t).frog, trip.from)
    assert.ok(Math.abs(pose(0.44).bird.x - trip.from.x) < 1e-9)
    const carrying = pose(0.75)
    assert.equal(carrying.frog.frame, 7)
    assert.ok(carrying.frog.lift > 0)
    assert.equal(carrying.bird.x, carrying.frog.x)
    assert.equal(carrying.bird.lift - carrying.frog.lift, 8)
    assert.equal(pose(1.01).frog.x, 16)
  }
})
