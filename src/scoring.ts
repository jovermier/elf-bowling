// Rolls are counts of newly fallen pins. A frame owns any tenth-frame fill balls.
export function rackBefore(frameIndex: number, rolls: readonly number[]): number {
  if (frameIndex < 0 || frameIndex > 9 || !Number.isInteger(frameIndex))
    throw Error('Invalid frame')
  if (rolls.length === 0) return 10
  const [a, b] = rolls
  if (rolls.length === 1) return frameIndex === 9 && a === 10 ? 10 : 10 - a
  if (frameIndex === 9 && rolls.length === 2 && (a === 10 || a + b === 10)) {
    return a === 10 && b < 10 ? 10 - b : 10
  }
  return 0
}

export function complete(index: number, rolls: readonly number[]): boolean {
  if (index === 9) return rolls.length === 3 || (rolls.length === 2 && rolls[0] + rolls[1] < 10)
  return rolls[0] === 10 || rolls.length === 2
}

export function record(frames: number[][], pins: number) {
  const index = frames.length - 1
  const rolls = frames[index]
  if (
    !rolls ||
    complete(index, rolls) ||
    !Number.isInteger(pins) ||
    pins < 0 ||
    pins > rackBefore(index, rolls)
  ) {
    throw Error('Illegal roll')
  }
  rolls.push(pins)
  if (index < 9 && complete(index, rolls)) frames.push([])
}

export function totals(frames: number[][]): (number | null)[] {
  let sum = 0
  return frames.map((rolls, i) => {
    if (!complete(i, rolls)) return null
    const needed = i === 9 ? 0 : rolls[0] === 10 ? 2 : rolls[0] + rolls[1] === 10 ? 1 : 0
    const bonus = frames
      .slice(i + 1)
      .flat()
      .slice(0, needed)
    if (bonus.length !== needed) return null
    sum += [...rolls, ...bonus].reduce((a, b) => a + b, 0)
    return sum
  })
}

export function mark(index: number, rolls: number[], ball: number) {
  const value = rolls[ball]
  if (value === undefined) return ''
  const fresh =
    rackBefore(index, rolls.slice(0, ball)) === 10 &&
    (ball === 0 ||
      (index === 9 && (ball === 1 ? rolls[0] === 10 : rolls[0] !== 10 || rolls[1] === 10)))
  if (fresh && value === 10) return 'X'
  if (!fresh && rolls[ball - 1] + value === 10) return '/'
  return value === 0 ? '–' : String(value)
}

export function shotOutcome(symbol: string, knocked: number, gutter: boolean) {
  if (symbol === 'X') return 'strike'
  if (symbol === '/') return 'spare'
  return knocked === 0 && gutter ? 'gutter' : 'open'
}
