import {
  crossingDepth,
  type AnimalPose,
  reindeerDepth,
  rampX,
  antlerContactDelay,
  antlerFlightSeconds,
  antlerLanding,
  antlerRecoverySeconds,
  type CrossingAnimal,
} from './encounters'
import reindeerUrl from './assets/reindeer.png'
import atlasUrl from './assets/lane-visitors.png'

const atlas = new Image()
atlas.src = atlasUrl
const stag = new Image()
stag.src = reindeerUrl
await Promise.all([atlas.decode(), stag.decode()])
// Rabbit and frog cells share a ground pivot.
function drawAnimalCell(
  c: CanvasRenderingContext2D,
  row: number,
  frame: number,
  x: number,
  y: number,
  size: number,
) {
  c.drawImage(
    atlas,
    frame * 80,
    row * 80,
    80,
    80,
    Math.round(x - size / 2),
    Math.round(y - size * 0.925),
    size,
    size,
  )
}

export function drawVisitor(
  c: CanvasRenderingContext2D,
  project: (x: number, z: number) => { x: number; y: number },
  kind: CrossingAnimal,
  pose: AnimalPose,
  furthestX: number,
  bird: AnimalPose | null,
) {
  const ground = project(pose.x, crossingDepth)
  const rabbit = kind === 'rabbit'
  if (rabbit) {
    for (const drop of [-2.1, -0.9, 0.3]) {
      if (furthestX <= drop) continue
      const d = project(drop, crossingDepth)
      c.fillStyle = '#674842'
      c.fillRect(Math.round(d.x), Math.round(d.y) - 1, 3, 2)
      c.fillStyle = '#b68e67'
      c.fillRect(Math.round(d.x), Math.round(d.y) - 1, 1, 1)
    }
  }

  const size = rabbit ? 45 : 48
  const footX = ground.x
  const footY = ground.y - pose.lift
  if (pose.lift < 34) {
    c.fillStyle = '#4d56704a'
    c.beginPath()
    c.ellipse(footX, ground.y, Math.max(4, 11 - pose.lift * 0.2), 1.8, 0, 0, Math.PI * 2)
    c.fill()
  }
  c.save()
  c.translate(Math.round(footX), Math.round(footY))
  c.scale(pose.direction, 1)
  drawAnimalCell(c, rabbit ? 0 : 1, pose.frame, 0, 0, size)
  c.restore()
  if (bird) {
    const point = project(bird.x, crossingDepth)
    drawAnimalCell(c, 2, bird.frame, point.x, point.y - bird.lift, 62)
  }
}

// The front hooves stay on the left snowbank. The far-left gutter sends the
// ball up to the antlers, which send it back onto the ice.
export function drawReindeer(
  c: CanvasRenderingContext2D,
  project: (x: number, z: number) => { x: number; y: number },
  age: number,
  antlersRaised: boolean,
  flightAge: number,
  interceptAge: number,
  reduced: boolean,
  walking: AnimalPose | null,
) {
  const lip = project(rampX, reindeerDepth)
  c.save()
  c.translate(Math.round(lip.x), Math.round(lip.y))
  c.fillStyle = '#536f86'
  c.beginPath()
  c.moveTo(-6, -5)
  c.lineTo(0, -4)
  c.lineTo(3, 3)
  c.lineTo(0, 5)
  c.lineTo(-5, 1)
  c.closePath()
  c.fill()
  c.fillStyle = '#a4cfda'
  c.fillRect(-6, -5, 6, 2)
  c.fillRect(-4, -3, 5, 2)
  c.fillStyle = '#eff9e9'
  c.fillRect(-6, -6, 4, 2)
  c.fillRect(-2, -5, 2, 1)
  c.restore()
  const ground = project(walking?.x ?? -5.75, 9.5)
  const x = Math.round(ground.x)
  const y = Math.round(ground.y)
  const incoming = flightAge >= 0 && flightAge < 1.9
  const caught = interceptAge >= 0
  const impact = interceptAge - antlerContactDelay
  let frame = 6
  if (walking) frame = walking.frame
  else if (caught && impact >= 0) {
    if (impact < 0.74) frame = reduced ? 14 : Math.min(14, 10 + Math.floor(impact / 0.095))
    else if (!reduced && impact < antlerRecoverySeconds)
      frame = 14 - Math.floor((impact - 0.74) / 0.09)
    else frame = 6
  } else if (incoming) frame = 9
  else if (antlersRaised) frame = 9
  else if (!reduced) {
    const idle = age % 3.2
    if (idle > 2.85 && idle < 3.0) frame = 7
    else if (idle > 1.65 && idle < 2.4) frame = 8
  }
  c.fillStyle = '#45667b52'
  c.beginPath()
  c.ellipse(x - 4, y - 1, 20, 2.3, 0, 0, Math.PI * 2)
  c.fill()
  c.save()
  c.translate(x, y)
  if (walking && walking.direction < 0) c.scale(-1, 1)
  c.drawImage(stag, (frame % 5) * 120, Math.floor(frame / 5) * 112, 120, 112, -35, -68, 78, 73)
  c.restore()
  if (!caught || interceptAge >= antlerFlightSeconds) return null

  const antlers = { x: x + 14, y: y - 58 }
  if (impact < 0) {
    const from = lip
    const t = Math.min(1, interceptAge / antlerContactDelay)
    return {
      x: from.x + (antlers.x - from.x) * t,
      y: from.y - 4 + (antlers.y - from.y + 4) * t - 8 * t * (1 - t),
    }
  }
  const t = impact / (antlerFlightSeconds - antlerContactDelay)
  const landing = project(antlerLanding.x, antlerLanding.z)
  return {
    x: antlers.x + (landing.x - antlers.x) * t,
    y: antlers.y + (landing.y - 4 - antlers.y) * t * t - (reduced ? 0 : 40 * t * (1 - t)),
  }
}
