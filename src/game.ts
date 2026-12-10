import {
  visitorForFrame,
  bankPose,
  arrivalPose,
  smallAnimalPose,
  type BankTrip,
  type Visitor,
  encounterHint,
  hitsCrossingAnimal,
  hitsGutterLip,
  antlerContactDelay,
  antlerFlightSeconds,
  escapeAfterHit,
  frogPickupPose,
  rabbitSweepRate,
  returnAntlerBall,
} from './encounters'
import {
  draw,
  drawCloseup,
  drawDelivery,
  laneView,
  project,
  type LaneEffect,
  type SantaCelebration,
} from './art'
import { drawDance, portrait } from './elf-sprites'
import cast from './content.json'
import taunts from './taunts.json'
import { LaneAudio } from './lane-audio'
import { createGameAudioContext } from './arcade-audio'
import { ElfVoices } from './voices'
import {
  compatibleWithMissingHead,
  selectCue,
  selectOpeningCue,
  resultTrigger,
  shuffleCast,
  type Cue,
} from './events'
import {
  rack,
  release,
  step,
  stepSize,
  ballExitZ,
  headpinDepth,
  addSlimySpin,
  knockWithConfetti,
  predictedPinfall,
  releasePosition,
  releaseSpot,
  sweepWidth,
  sweepCycleSeconds,
  arrowsPerSide,
  type Shot,
  type Pin,
} from './lane'
import {
  machinePose,
  isMachineCycle,
  cycleSeconds,
  scraperPose,
  sweepSoundStage,
  type MachineCycle,
} from './pinsetter'
import { complete, mark, record, totals, shotOutcome } from './scoring'

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const button = (id: string) => get<HTMLButtonElement>(id)
const input = (id: string) => get<HTMLInputElement>(id)
const aim = input('aim')
const action = button('action')
const lane = get<HTMLCanvasElement>('lane')
const stage = get('stage')
const ctx = lane.getContext('2d')!
const delivery = get<HTMLCanvasElement>('delivery').getContext('2d')!
const face = get<HTMLCanvasElement>('face').getContext('2d')!
const closeup = get<HTMLCanvasElement>('closeup').getContext('2d')!
const sheet = get('scorecard')
const finaleFigure = sheet.querySelector('figure')!
const prefs = get<HTMLDialogElement>('prefs')
const media = matchMedia('(prefers-reduced-motion: reduce)')
let frames: number[][] = [[]]
let pins = rack()
let headlessActor = -1
let snagging = false
let lampRoll = -1
let castOrder = shuffleCast(cast.characters.length)
let shot: Shot | null = null
let phase: 'ready' | 'aim' | 'flight' | 'recap' | 'done' | MachineCycle = 'ready'
let lastSweepStage = 0
let cycleStart = 0
let freshRack = true
let matchOver = false
let paused = false,
  activeTime = 0,
  sweepTime = 0,
  releaseX = releasePosition(0),
  revealAt = 0,
  remainder = 0,
  standingBefore = 10
let gutterCount = 0
let rollNumber = 0
let visitor: Visitor | null = null
let visitStarted = 0
let bankTrip: BankTrip | null = null
let departing = false
let fledVisitor: Visitor | null = null
let rabbitTrail = -Infinity
let speaker: Pin | undefined
let speakAt = Infinity
let reaction = ''
let movieLine = false
let reactionEnd = 0
let reactionStart = 0
let finaleAt = Infinity
let impactText = ''
let impactUntil = 0
let dodger = -1
let dodgeAt = 0
let critterHitAt = Infinity
let approachAt = 0
let approachAtLaunch = 0
let flightTime = 0
const skills = new Set<Visitor>()
const skillNames: Record<Visitor, string> = {
  rabbit: 'Lucky Rabbit Foot',
  frog: 'Slimy Spin',
  reindeer: 'Magic Red Ball',
}
let rabbitFoot: LaneEffect | null = null
let confetti: (LaneEffect & { applied: boolean }) | null = null
const dancers = get<HTMLCanvasElement>('dancers').getContext('2d')!
let hitPins: number[] = []
let delayedCaption: Cue | undefined
const history = new Map<string, number>()
let audio: AudioContext | undefined
let voices: ElfVoices | undefined
let laneAudio: LaneAudio | undefined
let launchAt = 0
let launched = false
const finale = taunts.find((cue) => cue.trigger === 'finale')!
const openingGags = [...cast.events, ...taunts]
let previousOpeningSpeaker: string | undefined
let chantStart: number | null = null
let stopChant: (() => void) | undefined
let stopFlightAudio: (() => void) | undefined
let stopMachine: (() => void) | undefined
let celebration: SantaCelebration | null = null
let stopCheer: (() => void) | undefined
let pendingVoice: { actor: string; cue: string } | undefined

function saved(key: string) {
  try {
    return JSON.parse(localStorage.getItem('eos.v1.' + key) ?? 'null')
  } catch {
    return null
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem('eos.v1.' + key, JSON.stringify(value))
  } catch {
    /* Keep playing in memory. */
  }
}
const settings = saved('audio')
input('mute').checked = settings?.mute === true
input('sfx').value = typeof settings?.sfx === 'number' ? String(settings.sfx) : '60'
input('voice').value = typeof settings?.voice === 'number' ? String(settings.voice) : '85'
function bestScore() {
  const score: unknown = saved('best')
  return typeof score === 'number' && Number.isInteger(score) && score >= 0 && score <= 300
    ? score
    : null
}
let best = bestScore()
get('best').textContent = String(best ?? '—')
function syncAudio() {
  if (!audio || !voices) return
  const muted = input('mute').checked
  const volume = Number(input('voice').value) / 100
  voices.setVolume(muted ? 0 : volume)
  laneAudio?.setLevels(muted ? 0 : Number(input('sfx').value) / 100, muted ? 0 : volume)
  if (muted || volume === 0) {
    pendingVoice = undefined
    voices.stop()
  }
  if (paused || prefs.open || document.hidden) {
    void audio.suspend().catch(() => {})
    return
  }
  void audio.resume().catch(() => voices?.stop())
  if (chantStart !== null && !stopChant && laneAudio) {
    const actors = pins.filter(canSpeak).map((pin) => cast.characters[castOrder[pin.id]].id)
    stopChant = laneAudio.chant(actors, activeTime - chantStart)
  }
  if (pendingVoice) {
    void voices.play(pendingVoice.actor, pendingVoice.cue, (seconds) => {
      if (speaker) reactionEnd = Math.max(reactionEnd, activeTime + seconds)
    })
    pendingVoice = undefined
  }
}
function prepareAudio() {
  if (audio || input('mute').checked) return
  try {
    audio = createGameAudioContext()
    voices = new ElfVoices(audio)
    laneAudio = new LaneAudio(audio)
  } catch {
    /* The lane also works with captions alone. */
  }
}

function startRack() {
  if (phase !== 'ready' || paused || prefs.open || document.hidden) return
  syncAudio()
  startMachine('set')
  controls()
}

async function startOpening(playerStarted = false) {
  if (phase !== 'ready' || paused || prefs.open || document.hidden) return
  prepareAudio()
  if (audio && laneAudio && !input('mute').checked) {
    if (audio.state !== 'running') {
      if (!playerStarted) return
      try {
        await audio.resume()
      } catch {
        startRack()
        return
      }
    }
    // The reduced-motion setter accent is short enough to expire during a cold decode.
    await laneAudio.recordingReady
    if (audio.state !== 'running') return
  }
  startRack()
}

function startMachine(cycle: MachineCycle) {
  phase = cycle
  cycleStart = activeTime
  stopMachine?.()
  if (
    cycle === 'set' &&
    !snagging &&
    rollNumber - (history.get('movie-be-a-pin') ?? -Infinity) > 8 &&
    Math.random() < 0.12
  ) {
    perform('placement')
  }
  if (!laneAudio) return
  const compact = media.matches
  const key = cycle === 'pickup' ? 'grip' : cycle === 'replace' ? 'set' : cycle
  const stopCycle = laneAudio.machineStroke(key, compact)
  // Reduced motion condenses the spare service into the blade and seating accents.
  const stopGrips =
    compact && cycle === 'clear' && !freshRack && lampRoll !== rollNumber
      ? laneAudio.machineStroke('grip', true)
      : undefined
  stopMachine = () => {
    stopCycle()
    stopGrips?.()
  }
}
function clearCommentary() {
  speakAt = Infinity
  delayedCaption = undefined
  pendingVoice = undefined
  voices?.stop()
  speaker = undefined
  reaction = ''
  movieLine = false
  get('comment').setAttribute('aria-hidden', 'true')
  get('speaker').textContent = ''
  get('line').textContent = ''
}
function admitVisitor() {
  visitor = visitorForFrame(frames.length, fledVisitor)
  visitStarted = activeTime
  critterHitAt = Infinity
  rabbitTrail = -Infinity
}

function flee(kind: Visitor, flightAge: number) {
  critterHitAt = flightAge
  fledVisitor = kind
  departing = true
  const hitTime = launchAt + flightAge
  bankTrip = escapeAfterHit(kind, approachAtLaunch + flightAge, hitTime, media.matches)
}

function updateSkills() {
  get('wildlife-skills').textContent = Array.from(skills, (kind) => skillNames[kind]).join('\n')
}

function awardSkill(kind: Visitor) {
  skills.add(kind)
  updateSkills()
  impactText = skillNames[kind] + ' obtained!'
  impactUntil = activeTime + 1.4
}

function beginAim() {
  approachAt = activeTime
  rollNumber++
  if (!visitor) admitVisitor()
  if (!departing) bankTrip = null
  critterHitAt = Infinity
  phase = 'aim'
  speakAt = snagging || speaker ? Infinity : activeTime + 0.5
  snagging = false
}
function canSpeak(pin: Pin) {
  return !pin.down && castOrder[pin.id] !== headlessActor
}

function compatibleGag(cue: Cue) {
  return compatibleWithMissingHead(
    cue,
    cast.characters[headlessActor]?.id,
    pins.some((pin) => !pin.down && castOrder[pin.id] === headlessActor),
    cast.pinsetterGag.incompatibleReactions,
  )
}

function openingCue() {
  speakAt = Infinity
  const standing = pins.filter(canSpeak).map((pin) => cast.characters[castOrder[pin.id]].id)
  const standingCount = pins.filter((pin) => !pin.down).length
  const pool =
    headlessActor < 0
      ? openingGags
      : openingGags.filter(
          (cue) => compatibleGag(cue) && (cue.trigger !== 'lone' || standingCount === 1),
        )
  const pick = selectOpeningCue(
    pool,
    standing,
    standingCount === 10 && frames.at(-1)!.length === 0,
    rollNumber,
    history,
    previousOpeningSpeaker,
  )
  if (!pick) return
  if (pick.cue.trigger === 'chant') {
    chantStart = activeTime
    portrait(
      face,
      cast.characters.findIndex((c) => c.id === pick.actor),
    )
    get('speaker').textContent = 'Picket line'
    get('line').textContent = '“' + pick.cue.line + '”'
    get('comment').setAttribute('aria-hidden', 'false')
    syncAudio()
  } else {
    previousOpeningSpeaker = pick.actor
    playGag(pick.cue, pick.actor)
  }
}
function perform(trigger: string, candidates = pins) {
  const standing = candidates.filter(canSpeak)
  const actorId = (pin: Pin) => cast.characters[castOrder[pin.id]].id
  const picked = selectCue(
    taunts.filter(compatibleGag),
    trigger,
    standing.map(actorId),
    rollNumber,
    history,
  )
  if (!picked) return false
  playGag(picked.cue, picked.actor)
  return true
}
function playGag(cue: Cue, actor: string) {
  speaker = pins.find((pin) => canSpeak(pin) && cast.characters[castOrder[pin.id]].id === actor)
  movieLine = cue.id.startsWith('movie-')
  reaction = cue.reaction
  reactionStart = activeTime
  reactionEnd = activeTime + (cue.durationSeconds ?? (cue.trigger === 'turn' ? 1.1 : 1.9))
  if (reaction === 'toot') laneAudio?.effect('raspberry')
  if (['stamp', 'ballot', 'look-around'].includes(reaction)) delayedCaption = cue
  else caption(cue)
}
function caption(event: Cue) {
  if (!speaker || !canSpeak(speaker)) return
  const actorIndex = castOrder[speaker.id]
  const actor = cast.characters[actorIndex]
  get('speaker').textContent = event.chorus ? 'Picket line' : actor.name + ' · ' + actor.role
  get('line').textContent = '“' + event.line + '”'
  portrait(face, actorIndex)
  get('comment').setAttribute('aria-hidden', 'false')
  if (!input('mute').checked && Number(input('voice').value) > 0) {
    pendingVoice = { actor: event.chorus ? 'crew' : actor.id, cue: event.id }
    syncAudio()
  }
}
function pad(n: number) {
  return String(n).padStart(2, '0')
}
function updateTurn() {
  const index = frames.length - 1
  get('frame').textContent = 'FRAME ' + pad(index + 1) + '/10'
  get('roll').textContent = 'BALL ' + (frames[index].length + 1)
}

const arrowRow = get('arrows')
const arrows = Array.from({ length: arrowsPerSide * 2 + 1 }, (_, i) => {
  const tile = document.createElement('span')
  const x = ((i - arrowsPerSide) * sweepWidth) / arrowsPerSide
  const point = project(x, 1.7)
  tile.style.left = (point.x / laneView.width) * 100 + '%'
  tile.style.top = (point.y / laneView.height) * 100 + '%'
  tile.classList.toggle('midpoint', i === arrowsPerSide)
  arrowRow.append(tile)
  return tile
})
function updateReleasePosition() {
  releaseX = releasePosition(sweepTime)
  const spot = releaseSpot(releaseX)
  const single = Number.isInteger(spot)
  for (const [i, tile] of arrows.entries()) {
    const distance = Math.abs(i + 1 - spot)
    tile.classList.toggle('lit', single && distance === 0)
    tile.classList.toggle('passing', !single && distance === 0.5)
  }
  const lamps = single ? 'arrow ' + spot : 'arrows ' + Math.floor(spot) + ' and ' + Math.ceil(spot)
  const label = 'Release position: ' + lamps + ' of ' + arrows.length
  if (arrowRow.getAttribute('aria-label') !== label) arrowRow.setAttribute('aria-label', label)
}

function antlerShot() {
  return visitor === 'reindeer' && Number.isFinite(critterHitAt)
}

function canSpin() {
  return (
    launched &&
    shot !== null &&
    !shot.gutter &&
    shot.z < headpinDepth &&
    skills.has('frog') &&
    !antlerShot()
  )
}

function canBurst() {
  return (
    launched &&
    shot !== null &&
    shot.z < ballExitZ &&
    skills.has('reindeer') &&
    !confetti &&
    (!antlerShot() || flightTime - critterHitAt >= antlerFlightSeconds)
  )
}

function steer(direction: -1 | 1) {
  if (!shot || !canSpin() || paused || prefs.open || shot.slimySpin === direction) return
  addSlimySpin(shot, direction)
  hitPins = predictedPinfall(shot, pins)
}

function burstConfetti() {
  if (!shot || !canBurst() || paused || prefs.open) return
  confetti = { x: shot.x, z: shot.z, start: activeTime, applied: false }
  controls()
}

function controls() {
  const showingScores = !sheet.hidden
  const inFlight = phase === 'flight'
  const spinning = canSpin()
  const bursting = canBurst()
  action.disabled =
    (phase !== 'ready' && phase !== 'aim' && !showingScores && !bursting) || paused || prefs.open
  aim.disabled = inFlight
  button('left').disabled = inFlight && (!spinning || paused || prefs.open)
  button('right').disabled = button('left').disabled
  button('left').setAttribute('aria-label', spinning ? 'Spin left' : 'Aim left')
  button('right').setAttribute('aria-label', spinning ? 'Spin right' : 'Aim right')
  get('aim-label').textContent = spinning ? 'SPIN' : 'AIM'
  button('center').disabled = inFlight
  get('verb').textContent = {
    ready: 'Start game',
    aim: 'Bowl',
    flight: bursting ? 'Confetti' : 'Rolling…',
    set: 'Setting…',
    pickup: 'Lifting…',
    replace: 'Setting…',
    clear: 'Clearing…',
    recap: 'Next throw',
    done: 'Play again',
  }[phase]
  const flightHints = [spinning ? '←/→ to spin.' : '', bursting ? 'Space to burst near pins.' : '']
    .filter(Boolean)
    .join(' ')
  get('throw-hint').textContent = showingScores
    ? 'Click the lane to continue.'
    : flightHints ||
      (phase === 'aim' && visitor && !departing
        ? encounterHint[visitor]
        : phase === 'ready'
          ? 'Click the lane or press Space to start.'
          : 'Time your release. Outer arrows hook outward.')
  button('pause').disabled = showingScores
  button('pause').setAttribute('aria-label', paused ? 'Resume game' : 'Pause game')
  button('pause').title = paused ? 'Resume game' : 'Pause game'
  button('pause').textContent = paused ? '▶' : 'Ⅱ'
}
function renderScorecard(index: number) {
  const scores = totals(frames)
  const list = get('frames')
  list.replaceChildren()
  for (let i = 0; i < 10; i++) {
    const rolls = frames[i] ?? []
    const item = document.createElement('li')
    item.classList.toggle('last-frame', i === index)
    const heading = document.createElement('span')
    heading.className = 'frame-number'
    heading.textContent = String(i + 1)
    const marks = document.createElement('div')
    marks.className = 'delivery-boxes'
    const symbols = Array.from({ length: i === 9 ? 3 : 2 }, (_, b) => mark(i, rolls, b))
    // On paper, a first-ball strike occupies the corner box in frames 1–9.
    if (i < 9 && symbols[0] === 'X') symbols.reverse()
    for (const symbol of symbols) {
      const box = document.createElement('b')
      box.textContent = symbol
      marks.append(box)
    }
    const cumulative = document.createElement('strong')
    cumulative.textContent = String(scores[i] ?? '')
    item.setAttribute(
      'aria-label',
      'Frame ' +
        (i + 1) +
        ', rolls ' +
        (rolls.join(', ') || 'unplayed') +
        ', cumulative score ' +
        (scores[i] ?? 'pending'),
    )
    item.append(heading, marks, cumulative)
    list.append(item)
  }
  if (phase === 'done') {
    best = Math.max(scores.at(-1) ?? 0, best ?? 0, bestScore() ?? 0)
    save('best', best)
    get('best').textContent = String(best)
  }
}
let sheetSlide: Animation | undefined
let closingSheet = false

function showScorecard() {
  finaleFigure.hidden = phase !== 'done'
  if (phase === 'done') finaleFigure.querySelector('figcaption')!.hidden = !compatibleGag(finale)
  sheet.hidden = false
  if (!media.matches) {
    sheetSlide = sheet.animate(
      [{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)' }],
      { duration: 420, easing: 'cubic-bezier(0.2, 0.75, 0.3, 1)', fill: 'both' },
    )
  }
  controls()
  action.focus({ preventScroll: true })
}
media.addEventListener('change', () => {
  if (media.matches) sheetSlide?.finish()
  if (phase === 'aim' && (visitor === 'frog' || visitor === 'rabbit')) {
    // A new lamp speed needs a fresh count-in so its center pass still meets the tell.
    sweepTime = 0
    approachAt = activeTime
    updateReleasePosition()
  }
})
async function nextThrow() {
  if (sheet.hidden || closingSheet) return
  closingSheet = true
  celebration = null
  if (sheetSlide && !media.matches) {
    sheetSlide.reverse()
    await sheetSlide.finished
  }
  sheet.hidden = true
  sheetSlide?.cancel()
  sheetSlide = undefined
  closingSheet = false
  finaleAt = Infinity
  if (phase === 'done') {
    frames = [[]]
    gutterCount = 0
    rollNumber = 0
    lampRoll = -1
    headlessActor = -1
    fledVisitor = null
    visitor = null
    bankTrip = null
    departing = false
    skills.clear()
    updateSkills()
    rabbitFoot = null
    history.clear()
    previousOpeningSpeaker = undefined
  }
  clearCommentary()
  if (freshRack) {
    pins = rack()
    castOrder = shuffleCast(cast.characters.length)
    snagging =
      frames.length > 1 && headlessActor < 0 && Math.random() < cast.pinsetterGag.chancePerFreshRack
    if (snagging) headlessActor = castOrder[Math.floor(Math.random() * castOrder.length)]
    if (!visitor) admitVisitor()
    startMachine('set')
  } else beginAim()
  sweepTime = 0
  updateReleasePosition()
  updateTurn()
  controls()
  if (!prefs.open) (phase === 'set' ? lane : action).focus({ preventScroll: true })
}
function settle() {
  if (!shot) return
  const i = frames.length - 1
  const rolls = frames[i]
  const ballIndex = rolls.length
  const knocked = standingBefore - pins.filter((pin) => !pin.down).length
  const gutterBall = shot.gutter && knocked === 0
  if (gutterBall) gutterCount++
  const trigger = resultTrigger(i, rolls, knocked, standingBefore, shot.gutter)
  record(frames, knocked)
  const symbol = mark(i, rolls, ballIndex)
  const outcome = shotOutcome(symbol, knocked, shot.gutter)
  const label = {
    strike: 'Strike!',
    spare: 'Spare!',
    gutter: 'Gutter ball',
    open: knocked + ' down',
  }[outcome]
  if (outcome === 'strike' || outcome === 'spare') {
    celebration = { kind: outcome, start: activeTime }
    stopCheer = laneAudio?.cheer()
  }
  const flightAge = flightTime
  shot = null
  matchOver = i === 9 && complete(i, rolls)
  if (visitor && !departing) {
    departing = matchOver || visitor !== visitorForFrame(frames.length)
    if (visitor !== 'reindeer' || departing) {
      const from =
        visitor === 'reindeer'
          ? { x: -5.75, lift: 0, direction: 1, frame: 6 }
          : smallAnimalPose(
              visitor,
              approachAtLaunch + flightAge,
              flightAge - critterHitAt,
              media.matches,
            )
      const side = Math.sign(from.x) || from.direction
      bankTrip = {
        from,
        to: departing ? side * 16 : visitor === 'rabbit' ? -5.8 : 5.8,
        start: activeTime,
        duration: departing ? (media.matches ? 0.72 : 1.65) : 0.72,
      }
    }
  }
  freshRack = matchOver || frames.at(-1)!.length === 0 || pins.every((pin) => pin.down)
  phase = matchOver ? 'done' : 'recap'
  let taunted = Boolean(speaker)
  if (trigger && !taunted) {
    if (gutterBall && gutterCount === 3) taunted = perform('thirdGutter')
    if (knocked === 9 && standingBefore === 10) taunted = perform('nineDown')
    if (!taunted && trigger === 'missedSpare' && Math.random() < 0.18)
      taunted = perform('frameSurvivor')
    if (!taunted && (trigger === 'survivor' || trigger === 'poor') && dodger >= 0)
      taunted = perform(
        'dodge',
        pins.filter((p) => p.id === dodger),
      )
    if (!taunted) taunted = perform(trigger)
  }
  if (matchOver) finaleAt = activeTime + 2.0
  get('roll').textContent = label
  renderScorecard(i)
  // Leave a beat for the elves' response before opening the score sheet.
  revealAt = activeTime + (taunted && freshRack && media.matches ? 1.6 : 0.8)
  controls()
}
function act() {
  if (phase === 'ready') {
    void startOpening(true)
    return
  }
  if (paused || prefs.open || phase !== 'aim') return
  phase = 'flight'
  impactText = ''
  dodger = -1
  critterHitAt = Infinity
  flightTime = 0
  confetti = null
  standingBefore = pins.filter((pin) => !pin.down).length
  remainder = 0
  shot = release(Number(aim.value) / 100, releaseX, standingBefore)
  stopCheer?.()
  launched = false
  const windup = media.matches ? 0 : 0.2
  launchAt = activeTime + windup
  approachAtLaunch =
    (activeTime - approachAt) * (skills.has('rabbit') ? rabbitSweepRate : 1) + windup
  controls()
}
function setAim(value: number) {
  aim.value = String(Math.max(-100, Math.min(100, Math.round(value))))
  const n = Number(aim.value)
  get('aim-out').textContent = n === 0 ? 'CENTER' : Math.abs(n) + '% ' + (n < 0 ? 'L' : 'R')
}
function pause(value: boolean) {
  if (!sheet.hidden) return
  paused = value
  syncAudio()
  if (!value) void startOpening()
  get('veil').hidden = !value
  if (value) {
    get('overlay-title').textContent = 'Paused'
    get('overlay-info').textContent = 'The elves are on break.'
    get('resume').textContent = 'Resume'
    button('resume').focus()
  }
  controls()
}
get('pause').onclick = () => pause(!paused)
get('resume').onclick = () => {
  pause(false)
  action.focus()
}
aim.oninput = () => setAim(Number(aim.value))
get('left').onclick = () => {
  if (phase === 'flight') steer(-1)
  else setAim(Number(aim.value) - 5)
}
button('center').onclick = () => setAim(0)
get('right').onclick = () => {
  if (phase === 'flight') steer(1)
  else setAim(Number(aim.value) + 5)
}
// After a mouse/touch nudge, Space belongs to the lane again. A button reached
// by Tab still has its normal Space activation for keyboard-only aiming.
get('aim-controls').addEventListener('click', (e) => {
  if (e.detail > 0 && e.target instanceof HTMLButtonElement) {
    ;(sheet.hidden ? lane : action).focus({ preventScroll: true })
  }
})
stage.onclick = (e) => {
  if (!(e.target instanceof Element) || e.target.closest('#scorecard, .veil')) return
  if (!sheet.hidden) void nextThrow()
  else if (e.target === lane) act()
}
action.onclick = () => {
  if (canBurst()) burstConfetti()
  else if (sheet.hidden) act()
  else void nextThrow()
}
get('settings').onclick = () => {
  prefs.showModal()
  syncAudio()
  controls()
}
prefs.onclose = () => {
  syncAudio()
  void startOpening()
  controls()
  get('settings').focus()
}
for (const id of ['sfx', 'voice', 'mute']) {
  input(id).oninput = () => {
    if (id === 'mute' && !input('mute').checked) prepareAudio()
    syncAudio()
    save('audio', {
      mute: input('mute').checked,
      voice: Number(input('voice').value),
      sfx: Number(input('sfx').value),
    })
  }
}
document.addEventListener('keydown', (e) => {
  if (prefs.open || e.ctrlKey || e.altKey || e.metaKey) return
  const playSurface = e.target === document.body || e.target === lane || e.target === aim
  if (e.repeat && (e.key === 'Enter' || e.code === 'Space') && e.target === action) {
    e.preventDefault()
    return
  }
  if (phase === 'flight' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && canSpin()) {
    e.preventDefault()
    if (!e.repeat) steer(e.key === 'ArrowLeft' ? -1 : 1)
    return
  }
  if (phase === 'flight' && e.code === 'Space' && (playSurface || e.target === action)) {
    e.preventDefault()
    if (!e.repeat) burstConfetti()
    return
  }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !aim.disabled && e.target !== aim) {
    e.preventDefault()
    setAim(Number(aim.value) + (e.key === 'ArrowLeft' ? -5 : 5))
    return
  }
  if (!sheet.hidden) {
    if ((phase === 'recap' && e.key === 'Escape') || (playSurface && e.code === 'Space')) {
      e.preventDefault()
      if (!e.repeat) nextThrow()
    }
    return
  }
  if (e.key.toLowerCase() === 'p' && !e.repeat) {
    e.preventDefault()
    pause(!paused)
    return
  }
  if (e.code === 'Space' && playSurface) {
    e.preventDefault()
    if (!e.repeat) act()
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause(true)
  syncAudio()
})
let last = performance.now()
function tick(now: number) {
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.08))
  last = now
  if (!paused && !prefs.open) activeTime += dt
  const wildlifePace = skills.has('rabbit') ? rabbitSweepRate : 1
  if (departing && bankTrip && activeTime >= bankTrip.start + bankTrip.duration) {
    visitor = null
    bankTrip = null
    departing = false
    if (phase === 'aim' || phase === 'set') {
      admitVisitor()
      controls()
    }
  }
  if (!paused && !prefs.open && sheet.hidden) {
    if (phase === 'aim' && speaker && activeTime >= reactionEnd && !pendingVoice && !voices?.busy) {
      clearCommentary()
    }
    if (phase === 'aim' && activeTime >= speakAt) openingCue()
    if (
      delayedCaption &&
      activeTime - reactionStart >= (reaction === 'look-around' ? 0.55 : 0.32)
    ) {
      caption(delayedCaption)
      delayedCaption = undefined
      if (reaction === 'stamp') laneAudio?.effect('stamp')
    }
    if (phase === 'aim') {
      sweepTime += dt * (media.matches ? 0.6 : 1) * wildlifePace
      updateReleasePosition()
    } else if (isMachineCycle(phase)) {
      if (phase === 'clear') {
        const t = media.matches ? 1 : (activeTime - cycleStart) / cycleSeconds.clear
        const sweep = scraperPose(t, freshRack)
        const stage = sweepSoundStage(pins, sweep)
        if (stage > lastSweepStage) {
          laneAudio?.effect(stage === 2 ? 'pit' : 'blade-contact')
          lastSweepStage = stage
        }
      }
      // In reduced motion the snag reads as a held pose with the head in the jaws.
      const lampPickup = phase === 'pickup' && lampRoll === rollNumber
      const duration = media.matches ? (snagging || lampPickup ? 0.65 : 0) : cycleSeconds[phase]
      if (activeTime - cycleStart >= duration) {
        if (phase === 'set') {
          beginAim()
        } else if (phase === 'pickup') {
          startMachine('clear')
        } else {
          if (phase === 'clear') pins = freshRack ? [] : pins.filter((pin) => !pin.down)
          if (phase === 'clear' && !freshRack && !media.matches) startMachine('replace')
          else {
            phase = matchOver ? 'done' : 'recap'
            showScorecard()
          }
        }
        controls()
      }
    } else if ((phase === 'recap' || phase === 'done') && activeTime >= revealAt) {
      const needsSweep = freshRack || pins.some((pin) => pin.down)
      const moviePlaying = movieLine && (activeTime < reactionEnd || voices?.busy)
      if (!needsSweep && !moviePlaying) showScorecard()
      else if (needsSweep && !moviePlaying && (!speaker || !voices?.busy)) {
        if (freshRack) clearCommentary()
        lastSweepStage = 0
        const lampPickup =
          !freshRack && lampRoll < 0 && pins.filter((pin) => !pin.down).length === 1
        if (lampPickup) lampRoll = rollNumber
        startMachine(freshRack || (media.matches && !lampPickup) ? 'clear' : 'pickup')
        controls()
      }
    } else if (phase === 'flight' && shot && activeTime >= launchAt) {
      const wasSpinning = canSpin()
      const couldBurst = canBurst()
      if (!launched) {
        launched = true
        chantStart = null
        stopChant?.()
        stopChant = undefined
        clearCommentary()
        hitPins = predictedPinfall(shot, pins)
        if (laneAudio) {
          const actors = hitPins
            .filter((id) => castOrder[id] !== headlessActor)
            .map((id) => cast.characters[castOrder[id]].id)
          stopFlightAudio = laneAudio.flight(actors)
        }
      }
      remainder += Math.min(dt, activeTime - launchAt)
      while (remainder >= stepSize && shot) {
        remainder -= stepSize
        const antlerAge = flightTime - critterHitAt
        flightTime += stepSize
        if (antlerShot() && antlerAge < antlerFlightSeconds) {
          const age = flightTime - critterHitAt
          if (antlerAge < antlerContactDelay && age >= antlerContactDelay) {
            laneAudio?.effect('antlers')
            awardSkill('reindeer')
          }
          if (age >= antlerFlightSeconds) {
            returnAntlerBall(shot)
            hitPins = predictedPinfall(shot, pins)
          }
          continue
        }
        const down = pins.filter((p) => p.down).length
        if (confetti && !confetti.applied) {
          knockWithConfetti(pins, confetti.x, confetti.z)
          confetti.applied = true
        }
        const wasGutter = shot.gutter
        const previousZ = shot.z
        const finished = step(shot, pins)
        if (!wasGutter && shot.gutter && pins.length - down === standingBefore) {
          impactText = 'Gutter ball!'
          impactUntil = activeTime + 0.85
        }
        if (dodger < 0 && !shot.gutter) {
          const near = pins.find(
            (p) =>
              canSpeak(p) &&
              Math.abs(shot!.z - p.z) < 0.15 &&
              Math.abs(p.x - shot!.x) > 0.9 &&
              Math.abs(p.x - shot!.x) < 1.85,
          )
          if (near) {
            dodger = near.id
            dodgeAt = activeTime
          }
        }
        const t = flightTime
        if (!departing && critterHitAt === Infinity) {
          if (
            (visitor === 'frog' || visitor === 'rabbit') &&
            hitsCrossingAnimal(visitor, approachAtLaunch + t, shot)
          ) {
            flee(visitor, t)
            laneAudio?.effect(visitor)
            if (visitor === 'rabbit') {
              rabbitFoot = { x: shot.x, z: shot.z, start: activeTime }
            }
            awardSkill(visitor)
          }
          if (visitor === 'reindeer' && hitsGutterLip(shot, previousZ)) {
            flee(visitor, t)
            stopFlightAudio?.()
            stopFlightAudio = undefined
          }
        }
        if (pins.length - down === standingBefore && pins.filter((p) => p.down).length > down) {
          stopFlightAudio?.()
          stopFlightAudio = undefined
          laneAudio?.effect('pins', 0, standingBefore === 1 ? 0.3 : Infinity)
          // A witness can heckle the first delivery without talking over the result
          // or being knocked down halfway through their line.
          // Leave some heavy hits for the surviving elves' result lines.
          if (frames.at(-1)?.length === 0 && (hitPins.length < 6 || Math.random() < 0.5)) {
            perform(
              'impact',
              pins.filter((pin) => !hitPins.includes(pin.id)),
            )
          }
          if (activeTime >= impactUntil || wasGutter) {
            impactText = 'CRASH!'
            impactUntil = activeTime + 0.95
          }
        }
        if (stopFlightAudio && shot.z >= ballExitZ) {
          stopFlightAudio()
          stopFlightAudio = undefined
        }
        if (finished) settle()
      }
      if (shot && (wasSpinning !== canSpin() || couldBurst !== canBurst())) controls()
    }
  }
  if (!sheet.hidden && phase === 'done') {
    drawDance(dancers, castOrder, activeTime, media.matches, headlessActor)
    if (activeTime >= finaleAt && !prefs.open && !paused) {
      finaleAt = Infinity
      if (compatibleGag(finale) && !input('mute').checked && Number(input('voice').value) > 0) {
        pendingVoice = { actor: 'crew', cue: finale.id }
        syncAudio()
      }
    }
  }
  const pose = activeTime < reactionEnd ? reaction : ''
  const flightAge = launched && shot ? flightTime : activeTime - launchAt
  const approachAge =
    phase === 'aim' ? (activeTime - approachAt) * wildlifePace : approachAtLaunch + flightAge
  const trip = bankTrip && activeTime >= bankTrip.start ? bankTrip : null
  const pickup = trip?.birdPickup ? frogPickupPose(trip, activeTime, media.matches) : null
  const walking =
    pickup?.frog ?? (visitor && trip ? bankPose(trip, activeTime, visitor, media.matches) : null)
  const visitAge = activeTime - visitStarted
  const animalPose =
    walking ??
    (visitor ? arrivalPose(visitor, visitAge, media.matches) : null) ??
    (visitor && visitor !== 'reindeer'
      ? smallAnimalPose(
          visitor,
          phase === 'set' ? 0 : approachAge,
          phase === 'aim' ? -Infinity : flightAge - critterHitAt,
          media.matches,
        )
      : null)
  if (visitor === 'rabbit' && !departing && animalPose)
    rabbitTrail = Math.max(rabbitTrail, animalPose.x)
  const view = {
    time: activeTime,
    celebration,
    actor: speaker?.id ?? -1,
    castOrder,
    reaction: pose,
    chantAge: chantStart === null ? null : activeTime - chantStart,
    reactionAge: activeTime - reactionStart,
    legLamp: phase === 'pickup' && lampRoll === rollNumber,
    machine:
      phase === 'ready'
        ? machinePose('set', 0, true)
        : isMachineCycle(phase)
          ? machinePose(
              phase,
              media.matches && (snagging || (phase === 'pickup' && lampRoll === rollNumber))
                ? 0.7
                : (activeTime - cycleStart) / cycleSeconds[phase],
              freshRack,
            )
          : null,
    reduced: media.matches,
    releaseX,
    impact: activeTime < impactUntil ? impactText : '',
    dodger,
    dodgeAge: activeTime - dodgeAt,
    visitor,
    visitAge,
    // Lift the antlers on the outward center pass, before the lamps return far left.
    antlersRaised: phase === 'aim' && sweepTime % sweepCycleSeconds >= sweepCycleSeconds / 4,
    animalPose,
    bird: pickup?.bird ?? null,
    rabbitTrail,
    rabbitFoot,
    confetti,
    magicBall: skills.has('reindeer'),
    encounterFlightAge: phase === 'aim' ? -1 : flightAge,
    critterHitAt,
    headlessActor,
    snagging,
    releaseAge: phase === 'flight' ? activeTime - launchAt : Infinity,
  }
  const rollingBall = launched ? shot : null
  drawCloseup(closeup, pins, rollingBall, view)
  draw(ctx, pins, rollingBall, view)
  drawDelivery(delivery, rollingBall, view)
  requestAnimationFrame(tick)
}
updateReleasePosition()
updateTurn()
controls()
void startOpening()
// Some browsers transition to running asynchronously when autoplay is allowed.
audio?.addEventListener('statechange', () => {
  if (audio?.state === 'running') void startOpening()
})
requestAnimationFrame(tick)
