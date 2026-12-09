// Ordinary full-rack leaves by release spot.
// Keys use the printed arrow numbers: 7.5 is the orange 7 + 8 pocket.
// deckX is the ball's lateral position at headpin depth in our lane coordinates.
const patterns: Record<number, { deckX: number; leaves: number[][] }> = {
  5.5: { deckX: -2.7, leaves: [[1, 2, 3, 4, 5, 6, 8, 9, 10]] },
  6: {
    deckX: -2,
    leaves: [
      [1, 2, 3, 5, 6, 8, 9, 10],
      [1, 2, 3, 5, 6, 9, 10],
      [1, 2, 3, 5, 6, 10],
    ],
  },
  6.5: {
    deckX: -1.16,
    leaves: [
      [1, 3, 6, 10],
      [1, 3, 9],
      [1, 3],
    ],
  },
  7: {
    deckX: -0.68,
    leaves: [
      [3, 6, 9, 10],
      [3, 6, 10],
      [6, 10],
    ],
  },
  7.5: { deckX: -0.43, leaves: [[]] },
  8: {
    deckX: 0,
    leaves: [
      [4, 7, 10],
      [6, 7, 10],
      [7, 10],
    ],
  },
}
const mirrorPin = [0, 1, 3, 2, 6, 5, 4, 10, 9, 8, 7]

export function fullRackImpact(spot: number, random: () => number) {
  const right = spot > 8
  const pattern = patterns[right ? 16 - spot : spot]
  if (!pattern) return null
  const leaves = pattern.leaves
  const leave = leaves.length === 1 ? leaves[0] : leaves[Math.floor(random() * leaves.length)]
  return {
    deckX: right ? -pattern.deckX : pattern.deckX,
    leave: right ? leave.map((n) => mirrorPin[n]) : leave,
  }
}
