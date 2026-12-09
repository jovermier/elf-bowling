export type Cue = {
  id: string
  trigger: string
  chorus?: string[]
  actors: string[]
  weight: number
  cooldown: number
  durationSeconds?: number
  reaction: string
  line: string
}
export function compatibleWithMissingHead(
  cue: Cue,
  headlessId: string | undefined,
  headlessStanding: boolean,
  incompatibleReactions: readonly string[],
) {
  if (!headlessId) return true
  if (cue.chorus?.includes(headlessId)) return false
  return !headlessStanding || !incompatibleReactions.includes(cue.reaction)
}

export function selectCue(
  cues: Cue[],
  trigger: string,
  actors: string[],
  roll: number,
  history: Map<string, number>,
  random = Math.random,
) {
  const available = cues.filter(
    (c) => c.trigger === trigger && c.actors.some((a) => actors.includes(a)),
  )
  if (!available.length) return
  const lastPlayed = (cue: Cue) => history.get(cue.id) ?? -Infinity
  let eligible = available.filter((cue) => roll - lastPlayed(cue) > cue.cooldown)
  // A lone survivor can have just one line. Prefer the least recent when all are cooling.
  if (!eligible.length) {
    const oldest = Math.min(...available.map(lastPlayed))
    eligible = available.filter((cue) => lastPlayed(cue) === oldest)
  }
  let ticket = random() * eligible.reduce((sum, c) => sum + c.weight, 0)
  for (const cue of eligible) {
    ticket -= cue.weight
    if (ticket < 0) {
      const cast = cue.actors.filter((a) => actors.includes(a))
      history.set(cue.id, roll)
      return { cue, actor: cast[Math.floor(random() * cast.length)] }
    }
  }
}

// Weight the families separately so adding dialogue doesn't crowd out other performances.
const openingWeights = { turn: 64, heckle: 25, lone: 14, protest: 4, signature: 2, chant: 3 }

export function selectOpeningCue(
  cues: Cue[],
  standing: string[],
  fullFirstBall: boolean,
  roll: number,
  history: Map<string, number>,
  previousSpeaker: string | undefined,
  random = Math.random,
) {
  const actors = standing.length > 1 ? standing.filter((id) => id !== previousSpeaker) : standing
  const fresh = cues.filter((c) => roll - (history.get(c.id) ?? -Infinity) > c.cooldown)
  const picketReady = roll - (history.get('last-picket-opening') ?? -Infinity) > 3
  const groups = Object.entries(openingWeights).filter(([trigger]) => {
    if (trigger === 'lone' && standing.length !== 1) return false
    if (['protest', 'signature'].includes(trigger) && !fullFirstBall) return false
    if (['chant', 'protest', 'signature'].includes(trigger) && !picketReady) return false
    return fresh.some((c) => c.trigger === trigger && c.actors.some((a) => actors.includes(a)))
  })
  let ticket = random() * groups.reduce((sum, [, weight]) => sum + weight, 0)
  for (const [trigger, weight] of groups) {
    ticket -= weight
    if (ticket < 0) {
      const pick = selectCue(fresh, trigger, actors, roll, history, random)
      if (pick && ['chant', 'protest', 'signature'].includes(trigger))
        history.set('last-picket-opening', roll)
      return pick
    }
  }
  return selectCue(cues, 'turn', actors, roll, history, random)
}

export function shuffleCast(count: number, random = Math.random) {
  const order = Array.from({ length: count }, (_, index) => index)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const actor = order[i]
    order[i] = order[j]
    order[j] = actor
  }
  return order
}

// A gutter after pin contact is a scoring throw. In frame ten the second ball
// after a strike and the fill after a spare both start a new rack.
export function resultTrigger(
  frame: number,
  previous: readonly number[],
  down: number,
  standing: number,
  gutter: boolean,
) {
  if (down === standing) return null
  const spareAttempt =
    (previous.length === 1 && previous[0] !== 10) ||
    (frame === 9 && previous.length === 2 && previous[0] === 10 && previous[1] !== 10)
  if (spareAttempt) return 'missedSpare'
  if (!down && gutter) return 'gutter'
  if (down >= 6) return 'heavy'
  if (down <= 2) return 'poor'
  return 'survivor'
}
