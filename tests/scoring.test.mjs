import assert from 'node:assert/strict'
import test from 'node:test'
import { record, totals, mark, complete, rackBefore } from '../src/scoring.ts'

function play(rolls) {
  const frames = [[]]
  for (const n of rolls) record(frames, n)
  return frames
}
for (const [name, rolls, score] of [
  ['twenty misses', Array(20).fill(0), 0],
  ['nine then miss', Array.from({ length: 20 }, (_, i) => (i % 2 === 0 ? 9 : 0)), 90],
  ['all spares', Array(21).fill(5), 150],
  ['perfect game', Array(12).fill(10), 300],
  ['mixed game', [10, 7, 3, 9, 0, 10, 0, 8, 8, 2, 0, 6, 10, 10, 10, 8, 1], 167],
]) {
  test(name, () => {
    const frames = play(rolls)
    assert.equal(frames.length, 10)
    assert.equal(complete(9, frames[9]), true)
    assert.equal(totals(frames).at(-1), score)
    assert.throws(() => record(frames, 0))
  })
}
test('bonuses stay unresolved until enough actual rolls are available', () => {
  const frames = play([10, 10, 4])
  assert.deepEqual(totals(frames), [24, null, null])
  record(frames, 6)
  assert.deepEqual(totals(frames), [24, 44, null, null])
})
test('illegal counts leave the ledger untouched', () => {
  const frames = play([8])
  for (const n of [-1, 1.5, 3, NaN]) {
    assert.throws(() => record(frames, n))
    assert.deepEqual(frames, [[8]])
  }
})
test('last frame determines its own rack and fill notation', () => {
  const cases = [
    [[7, 2], ['7', '2'], 0],
    [[7, 3, 10], ['7', '/', 'X'], 0],
    [[10, 6, 4], ['X', '6', '/'], 0],
    [[10, 0, 10], ['X', '–', '/'], 0],
    [[10, 10, 10], ['X', 'X', 'X'], 0],
    [[0, 10, 10], ['–', '/', 'X'], 0],
    [[10, 6], ['X', '6'], 4],
    [[10, 10], ['X', 'X'], 10],
  ]
  for (const [rolls, marks, left] of cases) {
    const frames = play([...Array(18).fill(0), ...rolls])
    assert.deepEqual(
      frames[9].map((_, b) => mark(9, frames[9], b)),
      marks,
    )
    assert.equal(rackBefore(9, frames[9]), left)
    assert.equal(complete(9, frames[9]), left === 0)
  }
})
