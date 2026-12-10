import { drawVisitor, drawReindeer } from './visitors'
import { antlerFlightSeconds } from './encounters'
import type { Visitor, AnimalPose } from './encounters'
import pinsetterUrl from './assets/pinsetter.png'
import santaAtlasUrl from './assets/santa-bowling.png'
import bulbAtlasUrl from './assets/holiday-bulbs.png'
import { sweptPinPose, type machinePose } from './pinsetter'
import cast from './content.json'
import {
  rack,
  ballExitZ,
  confettiRadius,
  gutterCenter,
  gutterEdge,
  type Pin,
  type Shot,
} from './lane'
import { drawElf, type ElfPose } from './elf-sprites'

type Ctx = CanvasRenderingContext2D
const arcadeFont = getComputedStyle(document.documentElement).getPropertyValue('--pixel').trim()
export const laneView = { width: 320, height: 432 }
function rect(c: Ctx, color: string | CanvasGradient, x: number, y: number, w: number, h: number) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
// Scanline fill keeps the silhouettes on the pixel grid.
function poly(c: Ctx, color: string | CanvasGradient, pts: number[][]) {
  const ys = pts.map((p) => p[1])
  for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++) {
    const cuts: number[] = []
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i],
        [x2, y2] = pts[(i + 1) % pts.length]
      if ((y1 <= y && y < y2) || (y2 <= y && y < y1))
        cuts.push(x1 + ((x2 - x1) * (y - y1)) / (y2 - y1))
    }
    cuts.sort((a, b) => a - b)
    for (let j = 0; j + 1 < cuts.length; j += 2)
      rect(c, color, cuts[j], y, Math.round(cuts[j + 1]) - Math.round(cuts[j]), 1)
  }
}
function pine(c: Ctx, x: number, y: number, h: number, dark: string, light: string, snow: string) {
  const rand = noise(Math.round(x * 107 + y * 53))
  const trunk = Math.max(1, h * 0.045)
  rect(c, dark, x - trunk, y - h * 0.28, 2 * trunk, h * 0.28)
  rect(c, light, x - trunk, y - h * 0.23, trunk * 0.65, h * 0.22)
  // Paint from the lowest bough up so snow shelves overlap the needles below.
  for (let tier = 5; tier >= 0; tier--) {
    const tip = y - h + tier * h * 0.12
    const depth = h * (0.22 + tier * 0.018)
    const width = h * (0.065 + tier * 0.036)
    const center = x + (rand() - 0.5) * width * 0.18
    for (const side of [-1, 1]) {
      const run = width * side * (0.85 + rand() * 0.28)
      const at = (u: number, v: number) => [center + run * u, tip + depth * v]
      poly(c, dark, [
        at(0, 0),
        at(0.48, 0.58),
        at(1, 0.83),
        at(0.86, 0.92),
        at(0.68, 0.9),
        at(0.73, 1.01),
        at(0.4, 0.92),
        at(0.24, 1.09),
        at(-0.07, 0.88),
      ])
      poly(c, light, [
        at(0, 0.04),
        at(0.39, 0.58),
        at(0.95, 0.83),
        at(0.63, 0.85),
        at(0.43, 0.76),
        at(0.53, 0.89),
        at(0.17, 0.73),
      ])
      poly(c, snow, [
        at(0, 0),
        at(0.5, 0.55),
        at(0.96, 0.78),
        at(0.84, 0.82),
        at(0.67, 0.77),
        at(0.62, 0.82),
        at(0.29, 0.61),
        at(0.33, 0.72),
        at(0, 0.47),
      ])
    }
  }
}
export function project(x: number, z: number) {
  const depth = 1 / (1 + z * 0.18)
  return { x: 160 + x * 39 * depth, y: 123 + 306 * depth, scale: depth }
}
const bulbAtlas = new Image()
bulbAtlas.src = bulbAtlasUrl
const santaAtlas = new Image()
santaAtlas.src = santaAtlasUrl
const pinsetterAtlas = new Image()
pinsetterAtlas.src = pinsetterUrl
await Promise.all([bulbAtlas.decode(), santaAtlas.decode(), pinsetterAtlas.decode()])

// The landscape is baked once at twice the design resolution. The two cameras
// still use the same lane-space coordinates for the set, arms and action.
function paintedSurface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width * 2
  canvas.height = height * 2
  const c = canvas.getContext('2d')!
  c.scale(2, 2)
  c.imageSmoothingEnabled = false
  return c
}
const lampColors = ['#ff715c', '#ffd06b', '#74deba', '#ccaaeb']
function bulbs(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  fall: number,
  count: number,
  size: number,
  glow = true,
) {
  c.save()
  const cableY = (t: number) => y + fall * 4 * t * (1 - t)
  c.beginPath()
  c.moveTo(x, y)
  c.quadraticCurveTo(x + w / 2, y + fall * 2, x + w, y)
  c.strokeStyle = '#243438'
  c.lineWidth = Math.max(0.6, size * 0.075)
  c.stroke()
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count
    const bx = x + w * t,
      by = cableY(t)
    const tint = i % lampColors.length
    c.save()
    c.translate(bx, by)
    c.rotate(0.14 * Math.sin(i * 2) + 0.1 * (2 * t - 1))
    if (glow) {
      const cy = size * 0.46
      const halo = c.createRadialGradient(0, cy, 0, 0, cy, size * 0.75)
      halo.addColorStop(0, lampColors[tint] + '85')
      halo.addColorStop(0.36, lampColors[tint] + '35')
      halo.addColorStop(1, lampColors[tint] + '00')
      c.fillStyle = halo
      c.fillRect(-size, cy - size, 2 * size, 2 * size)
    }
    c.drawImage(bulbAtlas, tint * 40, 0, 40, 48, (-size * 20) / 48, 0, (size * 40) / 48, size)
    c.restore()
  }
  c.restore()
}
function noise(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function paintAurora(c: Ctx) {
  // Translucent folded curtains taper into the darker night sky.
  for (let x = 0; x < 640; x++) {
    const fold = Math.sin(x * 0.031 + 1.3)
    const hem = 37 + 12 * Math.sin(x * 0.018) + 9 * fold
    const height = 18 + 13 * (1 + Math.sin(x * 0.053))
    const curtain = c.createLinearGradient(0, hem - height, 0, hem + 2)
    curtain.addColorStop(0, '#6ecfc100')
    curtain.addColorStop(0.75, '#70d1c31a')
    curtain.addColorStop(0.94, '#98ead535')
    curtain.addColorStop(1, '#b1e9d300')
    c.fillStyle = curtain
    c.globalAlpha = 0.56 + 0.3 * fold
    c.fillRect(x, hem - height, 1, height + 2)
  }
  c.globalAlpha = 1
}
function snowBanks(c: Ctx) {
  const rand = noise(154)
  for (let row = 0; row < 7; row++) {
    const y = 162 + row * 8 + row * row * 5
    const crest = (x: number) =>
      y + (4 + row * 1.5) * Math.sin(x * 0.014 + row * 2) + 2 * Math.sin(x * 0.048 - row)
    const slope = c.createLinearGradient(0, y - 8, 0, y + 24)
    slope.addColorStop(0, '#d7e2de')
    slope.addColorStop(0.4, '#bbd1d6')
    slope.addColorStop(1, '#b2cdd3')
    c.beginPath()
    c.moveTo(0, 432)
    for (let x = 0; x <= 640; x += 4) c.lineTo(x, crest(x))
    c.lineTo(640, 432)
    c.fillStyle = slope
    c.fill()
    for (let i = 0; i < 20; i++) {
      const x = rand() * 640
      rect(c, '#e4eae2', x, crest(x) + 1, 2 + rand() * 9, 1)
    }
  }
}
function winterScene() {
  const c = paintedSurface(640, 432)
  const rand = noise(809)
  const sky = c.createLinearGradient(0, 0, 0, 160)
  sky.addColorStop(0, '#192d49')
  sky.addColorStop(0.5, '#576789')
  sky.addColorStop(1, '#ddb49c')
  c.fillStyle = sky
  c.fillRect(0, 0, 640, 432)
  paintAurora(c)
  for (let i = 0; i < 100; i++) {
    const x = rand() * 640,
      y = rand() * 106
    rect(c, '#c0c9ca', x, y, 1, 1)
    if (i % 17 === 0) {
      rect(c, '#fff3ce', x - 2, y, 5, 1)
      rect(c, '#fff3ce', x, y - 2, 1, 5)
    }
  }
  const moonlight = c.createRadialGradient(487, 42, 8, 487, 42, 39)
  moonlight.addColorStop(0, '#ffe7a65c')
  moonlight.addColorStop(1, '#ffe7a600')
  c.fillStyle = moonlight
  c.fillRect(448, 3, 78, 78)
  for (let y = -13; y <= 13; y += 0.5) {
    const span = Math.sqrt(175 - y * y)
    c.fillStyle = y > 8 ? '#f2d297' : '#ffebbb'
    c.fillRect(487 - span, 42 + y, span * 2, 0.5)
  }
  for (const [x, y, r] of [
    [481, 40, 2.5],
    [491, 47, 3],
    [487, 51, 1.4],
    [493, 36, 1.8],
  ]) {
    c.fillStyle = '#eacd98'
    c.beginPath()
    c.ellipse(x, y, r, r * 0.65, -0.35, 0, 2 * Math.PI)
    c.fill()
  }
  for (let layer = 0; layer < 2; layer++) {
    for (let x = -70; x < 780; x += 48 + rand() * 42) {
      const y = layer ? 88 + rand() * 44 : 61 + rand() * 38,
        w = 60 + rand() * 53
      poly(c, layer ? '#5a7188' : '#788aa2', [
        [x - w, 160],
        [x - 16, y + 19],
        [x, y],
        [x + w, 160],
      ])
      poly(c, layer ? '#465d78' : '#667b96', [
        [x, y],
        [x + w, 160],
        [x + 11, 150],
        [x - 4, y + 17],
      ])
      poly(c, layer ? '#c4d5da' : '#ced8de', [
        [x - w * 0.42, y + (160 - y) * 0.44],
        [x, y],
        [x + w * 0.37, y + (160 - y) * 0.37],
        [x + 9, y + 15],
        [x + 7, y + 21],
        [x - 2, y + 9],
        [x - 7, y + 20],
        [x - 9, y + 17],
      ])
      // Fractured rock faces and stepped snow gullies follow each summit.
      for (const side of [-1, 1]) {
        for (let ridge = 0; ridge < 5; ridge++) {
          const dx = side * (0.05 + rand() * 0.45) * w
          const drop = Math.abs(dx / w) * (160 - y) + 5 + rand() * 12
          const run = side * (4 + rand() * 10)
          const baseY = y + drop
          poly(c, side < 0 ? '#abbcc9' : '#778aa5', [
            [x + dx, baseY],
            [x + dx + run, baseY + 8],
            [x + dx + run * 0.8, baseY + 7],
            [x + dx + run * 1.5, baseY + 15],
            [x + dx + run * 0.34, baseY + 8],
          ])
        }
      }
    }
  }
  rect(c, '#a4c2cc', 0, 148, 640, 432 - 148)
  for (let x = -5; x < 650; x += 6 + rand() * 5)
    pine(c, x, 153 + rand() * 4, 13 + rand() * 28, '#425e70', '#536e7b', '#92aab3')
  poly(c, '#bdd6d5', [
    [0, 163],
    [116, 150],
    [206, 157],
    [297, 149],
    [415, 150],
    [550, 157],
    [640, 144],
    [640, 432],
    [0, 432],
  ])
  snowBanks(c)
  // Workshop with beam ends, lit panes, snow eaves and a smoking chimney.
  const wx = 439,
    wy = 121
  rect(c, '#55404a', wx + 5, wy + 1, 73, 34)
  for (let i = 0; i < 6; i++) {
    rect(c, '#896457', wx + 5, wy + 3 + i * 5, 73, 2)
    rect(c, '#624b4c', wx + 3, wy + 4 + i * 5, 77, 2)
  }
  rect(c, '#594953', wx + 55, wy - 30, 7, 18)
  rect(c, '#cbdadc', wx + 54, wy - 31, 9, 3)
  for (let i = 0; i < 4; i++) rect(c, '#a8b2bf', wx + 57 + i * 4, wy - 34 - i * 4, 4 + i, 2)
  poly(c, '#373c4e', [
    [wx - 5, wy + 3],
    [wx + 16, wy - 20],
    [wx + 67, wy - 20],
    [wx + 86, wy + 3],
  ])
  poly(c, '#dce3db', [
    [wx - 7, wy + 1],
    [wx + 15, wy - 23],
    [wx + 69, wy - 23],
    [wx + 86, wy],
    [wx + 69, wy - 1],
    [wx + 63, wy + 1],
    [wx + 53, wy - 1],
    [wx + 43, wy + 1],
  ])
  for (const n of [13, 33, 59]) {
    rect(c, '#483a41', wx + n, wy + 10, 13, 15)
    rect(c, '#ffbf67', wx + n + 2, wy + 12, 9, 10)
    rect(c, '#fff0a8', wx + n + 3, wy + 13, 3, 4)
    rect(c, '#895e48', wx + n + 6, wy + 12, 1, 10)
    rect(c, '#895e48', wx + n + 2, wy + 17, 9, 1)
  }
  // A timber gable, mullioned loft and uneven eaves give the workshop depth.
  poly(c, '#443440', [
    [wx + 21, wy + 3],
    [wx + 47, wy - 22],
    [wx + 70, wy + 3],
  ])
  poly(c, '#9d6350', [
    [wx + 26, wy + 1],
    [wx + 47, wy - 18],
    [wx + 64, wy + 1],
  ])
  poly(c, '#b4c7d2', [
    [wx + 19, wy + 2],
    [wx + 46, wy - 25],
    [wx + 72, wy + 1],
    [wx + 66, wy + 2],
    [wx + 46, wy - 18],
    [wx + 24, wy + 5],
  ])
  poly(c, '#f4eee0', [
    [wx + 18, wy + 1],
    [wx + 46, wy - 26],
    [wx + 71, wy - 1],
    [wx + 65, wy - 2],
    [wx + 46, wy - 21],
    [wx + 27, wy],
  ])
  rect(c, '#403843', wx + 42, wy - 9, 9, 9)
  rect(c, '#ffc778', wx + 43, wy - 8, 7, 7)
  rect(c, '#8e5c46', wx + 46, wy - 8, 1, 7)
  rect(c, '#8e5c46', wx + 43, wy - 5, 7, 1)
  for (const n of [13, 33, 59]) {
    rect(c, '#c9dadd', wx + n - 2, wy + 25, 17, 1)
    rect(c, '#543e3f', wx + n - 1, wy + 26, 15, 1)
  }
  bulbs(c, wx, wy + 2, 81, 2.2, 10, 6.5)
  for (const [x, y, h] of [
    [9, 179, 89],
    [47, 174, 65],
    [90, 178, 96],
    [134, 162, 47],
    [165, 166, 58],
    [212, 155, 34],
    [392, 152, 33],
    [552, 172, 73],
    [591, 171, 87],
    [628, 162, 63],
  ])
    pine(c, x, y, h, '#284857', '#3c626e', '#c8d8d9')
  for (let i = 0; i < 310; i++) {
    const y = 155 + rand() * (432 - 155)
    rect(
      c,
      i % 4 ? '#a7c6cf' : '#e3e7db',
      rand() * 640,
      y,
      1 + (y - 140) * 0.048 * rand(),
      1 + Math.floor(rand() * 2),
    )
  }
  for (const [x, y, h] of [
    [-2, 230, 150],
    [32, 218, 106],
    [618, 204, 99],
    [651, 235, 140],
  ])
    pine(c, x, y, h, '#213e49', '#325561', '#dae4df')
  bulbs(c, 194, -8, 350, 23, 19, 12)
  return c.canvas
}
const scenery = winterScene()

// Both cameras look into the same snow tunnel at the back of the pin deck.
const tunnelOpening = [
  [17, 142],
  [23, 100],
  [39, 69],
  [61, 49],
  [95, 36],
  [151, 25],
  [211, 28],
  [249, 40],
  [276, 62],
  [293, 98],
  [303, 142],
]

function iceTunnel() {
  const c = paintedSurface(320, 142)
  poly(c, '#667c9e', [
    [0, 142],
    [3, 104],
    [16, 65],
    [44, 29],
    [76, 14],
    [122, 12],
    [149, 2],
    [224, 8],
    [252, 19],
    [290, 47],
    [309, 85],
    [320, 142],
  ])
  poly(c, '#b6d1e6', [
    [1, 129],
    [6, 90],
    [24, 52],
    [53, 22],
    [112, 11],
    [147, 0],
    [220, 4],
    [256, 18],
    [292, 47],
    [306, 82],
    [288, 68],
    [265, 39],
    [226, 26],
    [150, 20],
    [84, 33],
    [53, 47],
    [26, 88],
    [15, 130],
  ])
  poly(c, '#eef3e8', [
    [9, 86],
    [28, 44],
    [60, 18],
    [117, 8],
    [147, 0],
    [215, 3],
    [257, 17],
    [277, 32],
    [251, 23],
    [219, 16],
    [166, 12],
    [120, 20],
    [78, 25],
    [47, 38],
    [30, 56],
  ])
  const interior = c.createLinearGradient(0, 30, 0, 142)
  interior.addColorStop(0, '#152132')
  interior.addColorStop(0.8, '#25374a')
  interior.addColorStop(1, '#557587')
  poly(c, interior, tunnelOpening)
  // Receding facets catch reflected ice light at the mouth of the tunnel.
  poly(c, '#293b50', [
    [17, 140],
    [25, 101],
    [40, 70],
    [60, 51],
    [106, 36],
    [70, 59],
    [54, 86],
    [35, 105],
    [31, 131],
  ])
  poly(c, '#31475d', [
    [280, 89],
    [294, 106],
    [302, 142],
    [288, 137],
    [281, 118],
    [266, 99],
    [251, 67],
  ])
  poly(c, '#344b61', [
    [23, 139],
    [34, 126],
    [43, 125],
    [52, 111],
    [48, 132],
    [62, 141],
  ])
  poly(c, '#425a6a', [
    [278, 141],
    [286, 131],
    [299, 138],
    [302, 142],
  ])
  poly(c, '#90a8c0', [
    [0, 140],
    [10, 118],
    [19, 112],
    [14, 137],
    [27, 139],
    [25, 142],
  ])
  poly(c, '#d7e7e9', [
    [284, 141],
    [292, 130],
    [299, 130],
    [304, 112],
    [310, 118],
    [319, 139],
  ])
  // Narrow blue fractures and snow ledges describe the curvature of the arch.
  for (const [x, y, angle, length] of [
    [12, 86, -1.08, 29],
    [30, 53, -0.8, 22],
    [62, 29, -0.42, 28],
    [98, 21, -0.19, 19],
    [154, 12, 0.04, 37],
    [209, 15, 0.16, 24],
    [253, 29, 0.58, 20],
    [283, 54, 1.02, 26],
    [303, 99, 1.24, 21],
  ]) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    poly(c, '#a5c3d8', [
      [0, 0],
      [length * 0.37, -1],
      [length * 0.52, 1],
      [length, -1],
      [length * 0.54, 3],
      [length * 0.35, 1],
    ])
    poly(c, '#e5f2ee', [
      [0, -1],
      [length * 0.35, -2],
      [length * 0.46, 0],
      [length * 0.32, -0.5],
    ])
    c.restore()
  }
  c.drawImage(iceTrim(true), 0, 0, 320, 142)
  return c.canvas
}

function iceTrim(glow: boolean) {
  const c = paintedSurface(320, 142)
  for (const [x, y, h, w] of [
    [39, 69, 28, 7],
    [58, 49, 12, 4],
    [86, 39, 18, 5],
    [130, 29, 11, 4],
    [196, 28, 14, 5],
    [231, 35, 22, 6],
    [272, 61, 13, 4],
    [289, 89, 27, 6],
  ]) {
    poly(c, '#96b9d1', [
      [x, y],
      [x + w, y - 3],
      [x + 2, y + h],
    ])
    rect(c, '#daedf0', x + 1, y, 1, h * 0.55)
  }
  bulbs(c, 53, 37, 214, 15, 12, 16, glow)
  return c.canvas
}
const tunnelTrim = iceTrim(false)
const tunnel = iceTunnel()
const pitFront = 21.55
function tunnelProjection(camera: typeof project) {
  const mouth = camera(0, 22)
  const width = (camera(4.35, 22).x - mouth.x) * 2
  const scale = width / 320
  const height = 142 * scale
  const left = mouth.x - width / 2,
    top = mouth.y - height
  // The opening continues onto the deck below the pit. Use the same rim
  // vertices as the painted arch so the shaft disappears behind the ice.
  const passage = new Path2D()
  passage.moveTo(0, mouth.y)
  for (const [x, y] of tunnelOpening) passage.lineTo(left + x * scale, top + y * scale)
  passage.lineTo(laneView.width, mouth.y)
  passage.lineTo(laneView.width, laneView.height)
  passage.lineTo(0, laneView.height)
  passage.closePath()
  return { left, top, width, height, passage }
}
const laneTunnel = tunnelProjection(project)
const deckTunnel = tunnelProjection(deckCamera)
function drawTunnel(c: Ctx, camera: typeof project, portal: typeof laneTunnel) {
  const mouth = camera(0, 22)
  c.imageSmoothingEnabled = false
  c.drawImage(tunnel, portal.left, portal.top, portal.width, portal.height)
  const lip = camera(3.62, pitFront)
  const left = 2 * mouth.x - lip.x
  const far = camera(3.6, 22)
  poly(c, '#253241', [
    [2 * mouth.x - far.x, mouth.y],
    [far.x, mouth.y],
    [lip.x, lip.y],
    [left, lip.y],
  ])
  rect(c, '#6b8291', left, lip.y, lip.x - left, Math.max(1, lip.scale * 3))
}

function drawIce(c: Ctx, camera: typeof project, near: number) {
  // Each narrow strip converges toward the same deck in either camera.
  const bands = 56
  for (let i = 0; i < bands; i++) {
    const left = -3.6 + (7.2 * i) / bands
    const right = left + 7.2 / bands
    const light = 1 - Math.pow(Math.abs(((i + 0.5) * 2) / bands - 1), 2.4)
    const color =
      'rgb(' +
      [117 + 91 * light, 174 + 57 * light, 198 + 38 * light].map(Math.round).join(',') +
      ')'
    const a = camera(left, near),
      b = camera(left, 22),
      d = camera(right, 22),
      e = camera(right, near)
    poly(c, color, [
      [a.x, a.y],
      [b.x, b.y],
      [d.x, d.y],
      [e.x, e.y],
    ])
  }
}

function laneBackground() {
  const c = paintedSurface(laneView.width, laneView.height)
  const rand = noise(419)
  c.drawImage(scenery, 420, 0, 640, 864, 0, 0, 320, 432)
  // The camera looks down a long strip. Carry the gutters past the foul line
  // so the ice continues naturally to the bottom of the picture.
  function strip(x1: number, x2: number, col: string | CanvasGradient) {
    const a = project(x1, -0.08),
      b = project(x1, 22),
      d = project(x2, -0.08),
      e = project(x2, 22)
    poly(c, col, [
      [a.x, a.y],
      [b.x, b.y],
      [e.x, e.y],
      [d.x, d.y],
    ])
  }
  strip(-4.52, 4.62, '#789cae')
  strip(-4.45, 4.45, '#e5efe5')
  strip(-4.23, 4.23, '#638da4')
  drawIce(c, project, -0.08)
  drawTunnel(c, project, laneTunnel)
  for (let i = 0; i < 225; i++) {
    const x = rand() * 7.1 - 3.55,
      z = rand() * 21.8,
      p = project(x, z)
    rect(c, i % 4 ? '#b8dfe3' : '#d5ebea', p.x, p.y, 1 + rand() * 13 * p.scale, 1)
  }
  for (let i = -2; i <= 2; i++) {
    const p = project(i * 0.95, 6.5 + Math.abs(i) * 0.7)
    poly(c, '#709eaf', [
      [p.x, p.y - 3],
      [p.x + 2, p.y + 2],
      [p.x, p.y],
      [p.x - 2, p.y + 2],
    ])
  }
  for (const s of [-1, 1]) {
    for (let z = 0; z <= 22; z += 3.5) {
      const { x, y, scale } = project(s * 4.45, z)
      const h = 12 * scale
      rect(c, '#567780', x - scale, y - h, Math.max(1, 3 * scale), h)
      rect(c, '#f4d49d', x - scale, y - h, Math.max(1, 3 * scale), Math.max(1, 3 * scale))
    }
  }
  pine(c, 15, 235, 73, '#284857', '#3c626e', '#c8d8d9')
  pine(c, 302, 210, 48, '#284857', '#3c626e', '#c8d8d9')
  return c.canvas
}
const background = laneBackground()
function drawBall(
  c: Ctx,
  x: number,
  y: number,
  r: number,
  spin: number,
  z: number,
  magic: boolean,
) {
  const [shadow, red, light] = magic
    ? ['#981541', '#ed173b', '#ffb388']
    : ['#8f3444', '#c84a50', '#ef7f68']
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy))
    rect(c, dy > r * 0.4 ? shadow : dy < -r * 0.72 ? light : red, x - half, y + dy, half * 2 + 1, 1)
  }
  rect(c, magic ? '#fff0a7' : '#ff9d83', x - r * 0.6, y - r * 0.52, r * 0.5, Math.max(1, r * 0.2))
  if (magic) {
    rect(c, '#fff5c0', x + r - 2, y - r, 1, 5)
    rect(c, '#fff5c0', x + r - 4, y - r + 2, 5, 1)
  }
  // The holes roll around a tilted axis. The reflection stays under the lane lights.
  c.save()
  c.translate(x, y)
  c.rotate(-spin * 1.15)
  const roll = z * (1.3 + 0.65 * Math.abs(spin))
  for (const [across, phase] of [
    [-0.2, 0],
    [0.25, 0.12],
    [0.04, 0.65],
  ]) {
    const angle = roll + phase
    const facing = Math.cos(angle)
    if (facing <= 0.1) continue
    c.fillStyle = '#603345'
    c.beginPath()
    c.ellipse(
      across * r,
      -0.8 * r * Math.sin(angle),
      0.13 * r,
      0.14 * r * facing,
      0,
      0,
      2 * Math.PI,
    )
    c.fill()
  }
  c.restore()
}
function drawRollingBall(
  c: Ctx,
  p: ReturnType<typeof project>,
  r: number,
  ball: Shot,
  magic: boolean,
) {
  const spin = ball.spin + ball.slimySpin * 0.3
  if (!ball.gutter) {
    drawBall(c, p.x, p.y - r, r, spin, ball.z, magic)
    return
  }
  const drop = Math.min(1, (Math.abs(ball.x) - gutterEdge) / (gutterCenter - gutterEdge))
  c.save()
  c.beginPath()
  c.rect(p.x - r - 2, p.y - 2 * r - 2, 2 * r + 4, 2 * r + 3)
  c.clip()
  drawBall(c, p.x, p.y - r + drop * r, r, spin, ball.z, magic)
  c.restore()
}
export type SantaCelebration = { kind: 'spare' | 'strike'; start: number }
export type LaneEffect = { x: number; z: number; start: number }
type View = {
  celebration: SantaCelebration | null
  time: number
  actor: number
  castOrder: readonly number[]
  reaction: string
  chantAge: number | null
  reactionAge: number
  reduced: boolean
  releaseX: number
  impact: string
  dodger: number
  dodgeAge: number
  visitor: Visitor | null
  antlersRaised: boolean
  visitAge: number
  bird: AnimalPose | null
  animalPose: AnimalPose | null
  rabbitTrail: number
  rabbitFoot: LaneEffect | null
  confetti: LaneEffect | null
  magicBall: boolean
  encounterFlightAge: number
  critterHitAt: number
  headlessActor: number
  legLamp: boolean
  snagging: boolean
  releaseAge: number
  machine: ReturnType<typeof machinePose> | null
}

function drawClipboard(c: Ctx, scale: number, age: number, reduced: boolean) {
  if (age < 0.12) return
  c.save()
  c.scale(scale, scale)
  c.translate(-5, -7)
  c.rotate(-0.1)
  c.scale(0.25, 0.25)
  rect(c, '#4d3735', -16, -17, 32, 39)
  rect(c, '#ac734c', -14, -15, 28, 35)
  rect(c, '#faf0d0', -12, -13, 24, 30)
  rect(c, '#50646a', -7, -16, 14, 5)
  rect(c, '#c7d4c8', -5, -17, 10, 3)
  for (const y of [-6, -2, 2]) rect(c, '#ada991', -8, y, y === 2 ? 7 : 16, 1)
  if (age >= 0.32) {
    c.strokeStyle = '#b63d46'
    c.lineWidth = 1.8
    c.strokeRect(-8, 6, 16, 6)
    rect(c, '#b63d46', -5, 8, 10, 2)
  }
  const lift = reduced ? 0 : Math.min(1, Math.abs(age - 0.32) / 0.13)
  if (age < 0.49) {
    c.translate(3, -lift * 14)
    rect(c, '#643e3b', -6, -9, 10, 6)
    rect(c, '#bd5a47', -5, -10, 8, 3)
    rect(c, '#644940', -3, -4, 4, 8)
    rect(c, '#8d5445', -9, 3, 16, 4)
    rect(c, '#44343b', -10, 7, 18, 3)
  }
  c.restore()
}
// Stretch the painted cross sections along the stroke; keep collars and joints at their native proportions.
function drawPiston(
  c: Ctx,
  mountX: number,
  mountY: number,
  endX: number,
  endY: number,
  scale: number,
) {
  const dx = endX - mountX
  const dy = endY - mountY
  const length = Math.hypot(dx, dy)
  if (length < scale) return
  c.save()
  c.translate(mountX, mountY)
  c.rotate(Math.atan2(-dx, dy))
  const sleeve = length * 0.48
  const collar = Math.min(1.4 * scale, sleeve)
  c.drawImage(pinsetterAtlas, 0, 70, 8, 1, -0.8 * scale, 0, 1.6 * scale, length)
  c.drawImage(pinsetterAtlas, 0, 72, 9, 1, -1.4 * scale, 0, 2.8 * scale, sleeve)
  c.drawImage(pinsetterAtlas, 0, 74, 8, 1, -1.7 * scale, sleeve - collar, 3.4 * scale, collar)
  c.restore()
}

function drawClamp(
  c: Ctx,
  x: number,
  hatY: number,
  scale: number,
  mountX: number,
  mountY: number,
  jaw: number,
  retract: number,
) {
  const headX = x + (mountX - x) * retract
  const headY = hatY + (mountY - hatY) * retract
  const socketY = headY - 6 * scale
  if (socketY > mountY) drawPiston(c, mountX, mountY, headX, socketY, scale)
  const unit = 0.27 * scale
  const frame = Math.round(jaw * 4)
  c.drawImage(
    pinsetterAtlas,
    frame * 48,
    0,
    48,
    42,
    headX - 24 * unit,
    headY - 27 * unit,
    48 * unit,
    42 * unit,
  )
}

function drawSweeper(
  c: Ctx,
  camera: typeof project,
  spriteScale: number,
  sweep: { z: number; raised: number },
) {
  if (sweep.raised >= 1) return
  const left = camera(-3.6, sweep.z),
    right = camera(3.6, sweep.z)
  const s = left.scale * spriteScale
  const y = left.y - (1.5 + 25 * sweep.raised) * s
  c.save()
  c.globalAlpha = Math.min(1, (1 - sweep.raised) * 5)
  for (const side of [-1, 1]) {
    const pivot = camera(side * 3.6, 22)
    const tip = side < 0 ? left.x : right.x
    drawPiston(c, pivot.x, pivot.y - 8 * pivot.scale * spriteScale, tip, y - 2 * s, s)
  }
  c.drawImage(pinsetterAtlas, 0, 45, 224, 22, left.x, y - 5 * s, right.x - left.x, 7 * s)
  c.restore()
}
function rackPosition(
  camera: typeof project,
  x: number,
  deckZ: number,
  travel: number,
  lift: number,
  spriteScale: number,
  mountY: number,
) {
  const z = deckZ + (22.15 - deckZ) * travel
  const point = camera(x, z)
  const scale = point.scale * spriteScale
  const liftedY = point.y - lift * scale
  const feetY = liftedY + (mountY - liftedY) * travel
  return { z, point, scale, feetY }
}

function drawLegLamp(c: Ctx, scale: number, swing: number) {
  c.save()
  c.scale(scale, scale)
  // A single stocking and curled elf shoe hang below the crooked gold shade.
  c.rotate(-0.12)
  rect(c, '#543b43', -2.6, -13, 4.6, 12.5)
  rect(c, '#f8dfad', -2, -13, 3.4, 11)
  for (const y of [-11, -8, -5]) rect(c, '#b13e46', -2, y, 3.4, 1.4)
  poly(c, '#294638', [
    [-2.4, -2.6],
    [1.6, -2.6],
    [2.6, -1],
    [5.5, -2.7],
    [4.8, 0.3],
    [-2.4, 0.3],
  ])
  poly(c, '#70472c', [
    [-5, -20],
    [4, -20],
    [9, -10],
    [-8, -10],
  ])
  poly(c, '#edb753', [
    [-4.5, -19.4],
    [3.7, -19.4],
    [7.7, -11],
    [-6.8, -11],
  ])
  poly(c, '#ffdf88', [
    [-2, -19.4],
    [0, -19.4],
    [0.8, -11],
    [-4.2, -11],
  ])
  for (let x = -7; x < 8; x += 2) rect(c, '#b9843d', x, -10.7, 0.8, 2)
  c.restore()

  c.save()
  c.scale(scale, scale)
  c.translate(2, -19)
  c.rotate(swing)
  rect(c, '#704531', 0, 0, 0.5, 4.6)
  rect(c, '#653c30', -2, 4, 13.5, 4.7)
  rect(c, '#f8e4b8', -1.7, 4.3, 12.9, 4.1)
  c.fillStyle = '#6b2a24'
  c.font = 'bold 2.8px monospace'
  c.textAlign = 'left'
  c.fillText('FRAGILE', -1, 7.4)
  c.restore()
}

const startingSlots = rack()
function drawRack(
  c: Ctx,
  pins: Pin[],
  camera: typeof project,
  spriteScale: number,
  portal: typeof laneTunnel,
  ball: Shot | null,
  view: View,
) {
  const { time, actor, reaction, reduced } = view
  const machine = view.machine
  const mountY = portal.top
  const actors = pins
    .map((pin) => {
      const slot = startingSlots[pin.id]
      // Compress the tumble for the cameras so the pile stays on the ice.
      const x = slot.x + Math.tanh((pin.x - slot.x) * 0.8)
      const travel = !pin.down && machine ? machine.pins.travel : 0
      const { deckZ, push, sink } = sweptPinPose(pin, machine?.sweep)
      const lift = !pin.down && machine ? machine.pins.lift : 0
      const body = rackPosition(camera, x, deckZ, travel, lift, spriteScale, mountY)
      const tilt = pin.down ? pin.age * 7 : push * 2
      const fall = ((pin.down ? pin.x < slot.x : x < 0) ? -1 : 1) * Math.min(1.48, tilt)
      return { pin, slot, x, deckZ, ...body, lift, sink, travel, fall }
    })
    .sort((a, b) => a.point.y - b.point.y)

  // Paint the ground first so no elf's shadow can cross another elf's costume.
  c.fillStyle = 'rgba(55, 87, 105, 0.27)'
  for (const { point, scale, fall, lift, sink } of actors) {
    c.globalAlpha = (1 - sink) * Math.max(0, 1 - lift / 30)
    const lean = Math.sin(fall)
    const spread = Math.abs(lean)
    c.beginPath()
    c.ellipse(
      point.x + 9 * scale * lean,
      point.y + (0.2 + 3.1 * spread) * scale,
      (6.2 + 3.7 * spread) * scale,
      (1.2 + 0.7 * spread) * scale,
      0,
      0,
      Math.PI * 2,
    )
    c.fill()
  }

  c.globalAlpha = 1
  let sweep = machine?.sweep
  for (const { pin, slot, x, deckZ, point: p, scale: s, feetY, fall, z, sink, travel } of actors) {
    // Draw the blade in depth order as it moves through the rack.
    if (sweep && z < sweep.z) {
      drawSweeper(c, camera, spriteScale, sweep)
      sweep = null
    }
    if (sink >= 1 || travel >= 1) continue
    const character = view.castOrder[pin.id]
    const ch = cast.characters[character]
    const snag = character === view.headlessActor && view.snagging
    const headless = character === view.headlessActor && (!snag || machine?.jaw === 1)
    const bob =
      reduced || pin.down || machine
        ? 0
        : Math.sin(time * (ch.idle === 'sway' ? 2.8 : 4) + pin.id) * 1.2
    // The picketers lift a fist together on the stressed word of the two-second chant.
    const chantBeat = view.chantAge === null ? -1 : (view.chantAge + pin.id * 0.009) % 2
    const punch = !reduced && !pin.down && chantBeat >= 0.58 && chantBeat < 0.98
    c.save()
    if (!pin.down && machine) c.clip(portal.passage)
    if (sink > 0) {
      // The ice lip occludes the body as it tips into the pit.
      c.beginPath()
      c.rect(0, 0, laneView.width, camera(0, pitFront).y)
      c.clip()
    }
    if (!pin.down && machine && machine.grip.travel < 1 && machine.retract < 1) {
      const grip = rackPosition(
        camera,
        x,
        deckZ,
        machine.grip.travel,
        machine.grip.lift,
        spriteScale,
        mountY,
      )
      if (snag && headless) {
        c.save()
        c.translate(Math.round(grip.point.x), Math.round(grip.feetY))
        drawElf(c, character, 'head', grip.scale)
        c.restore()
      }
      drawClamp(
        c,
        grip.point.x,
        grip.feetY - (headless && !snag ? 9 : 19.2) * grip.scale,
        grip.scale,
        camera(slot.x, 22).x,
        mountY,
        snag ? 0 : machine.jaw,
        machine.retract,
      )
    }
    c.translate(Math.round(p.x), Math.round(feetY + bob + sink * 14 * s))
    if (view.legLamp && !pin.down && machine && machine.jaw < 0.1) {
      drawLegLamp(c, s, reduced ? -0.18 : -0.18 + Math.sin(time * 9) * 0.16)
      c.restore()
      continue
    }
    if (fall) c.rotate(fall)
    else if (pin.id === actor && reaction === 'duck') c.scale(1, 0.74)
    else if (pin.id === actor && reaction === 'wave' && !reduced)
      c.rotate(Math.sin(time * 6) * 0.13)
    else if (pin.id === actor && reaction === 'sway' && !reduced) c.rotate(Math.sin(time * 3) * 0.2)
    else if (ch.idle === 'sway' && !reduced) c.rotate(bob * 0.04)
    const group = reaction === 'moon' || reaction === 'sign'
    const active = !headless && !pin.down && (pin.id === actor || group) ? reaction : ''
    if (active === 'peer') {
      c.rotate((slot.x < 0 ? -1 : 1) * 0.28)
      c.scale(1, 0.86)
    }
    if (active === 'look-around' && !reduced && view.reactionAge < 0.55) {
      c.scale(view.reactionAge < 0.27 ? -1 : 1, 1)
      c.rotate(-0.12)
    }
    if (active === 'moon' && !reduced) {
      const t = Math.min(1, view.reactionAge / 0.24)
      c.scale(0.18 + 0.82 * Math.abs(Math.cos(t * Math.PI)), 1 - 0.1 * t)
    }
    if (pin.id === view.dodger && !pin.down && !reduced && view.dodgeAge < 0.65) {
      const hop = Math.sin((view.dodgeAge / 0.65) * Math.PI)
      c.translate((slot.x < 0 ? -1 : 1) * s * 5 * hop, -s * 2 * hop)
      c.rotate(hop * 0.17)
    }
    let pose: ElfPose = 'rest'
    if (pin.down || fall || (view.releaseAge >= 0 && view.releaseAge < 0.85)) pose = 'startled'
    else if (active === 'stamp' || active === 'ballot')
      pose = view.reactionAge < 0.32 ? 'wave' : 'rest'
    else if (active === 'wave') pose = 'wave'
    else if (active === 'duck' || (!active && ch.idle === 'peek' && (reduced || time % 3 < 2)))
      pose = 'peek'
    else if (ball && ball.z > slot.z - 5 && ball.z < slot.z + 0.6) pose = 'startled'
    else if (!reduced && (time + pin.id * 0.73) % 3.7 < 0.14) pose = 'blink'
    if (active === 'moon' && (reduced || view.reactionAge > 0.12)) pose = 'moon'
    if (active === 'sign' || (!active && punch)) pose = 'wave'
    drawElf(c, character, headless ? 'body' : pose, s)
    if (active === 'sign' && (slot.z < 17 || (pin.id + 1) % 4 === 0)) {
      c.save()
      c.scale(s * 0.25, s * 0.25)
      c.rotate(reduced ? -0.06 : -0.07 + Math.sin(time * 8) * 0.07)
      rect(c, '#65452e', 16, -87, 3, 62)
      rect(c, '#3e3135', -15, -106, 64, 29)
      rect(c, '#f7dda2', -13, -104, 60, 25)
      c.fillStyle = '#80332d'
      c.font = `10px ${arcadeFont}`
      c.textAlign = 'center'
      c.fillText(pin.id === 0 ? 'SANTA' : 'NO', 17, -93)
      c.fillText(pin.id === 0 ? 'SUX!' : 'HO!', 17, -82)
      c.restore()
    }
    if (active === 'count') {
      c.save()
      c.scale(s, s)
      const fingers = reduced ? 3 : Math.min(3, 1 + Math.floor(view.reactionAge / 0.45))
      rect(c, '#795448', 4, -13, 5.5, 4)
      rect(c, '#ffc69b', 4.4, -12.6, 4.7, 3)
      for (let i = 0; i < fingers; i++) rect(c, '#ffc69b', 4.4 + i * 1.75, -15.2, 1.2, 3.3)
      c.restore()
    }
    if (active === 'teeth') {
      c.save()
      c.scale(s, s)
      const age = view.reactionAge
      const grin = reduced || age >= 1.2
      const halfWidth = grin ? 3.5 : 2.5
      rect(c, '#4c3035', -halfWidth, -10.8, 2 * halfWidth, grin ? 2 : 2.5)
      rect(c, '#fff3cd', -halfWidth + 0.4, -10.7, 2 * halfWidth - 0.8, 1)
      if (!reduced && age < 0.35) {
        rect(c, '#693940', -1.5, -9.9, 1.8, 2.8)
        rect(c, '#edb894', -1.3, -10.3, 1.2, 2.1)
      } else if (!grin) {
        const tooth = Math.min(3, Math.floor((age - 0.35) / 0.2))
        rect(c, '#e88489', -2.1 + tooth, -9.9, 1.6, 1.3)
      } else {
        for (const x of [-1.6, 0, 1.6]) rect(c, '#bd9d90', x, -10.7, 0.25, 0.9)
        rect(c, '#4c3035', -4, -11.1, 0.8, 0.8)
        rect(c, '#4c3035', 3.2, -11.1, 0.8, 0.8)
      }
      c.restore()
    }
    if (active === 'ballot') {
      c.save()
      c.scale(s, s)
      const left = slot.x > 0 ? -22 : -2
      rect(c, '#613f36', left, -13, 24, 11)
      rect(c, '#fff0cc', left + 0.6, -12.4, 22.8, 9.8)
      c.fillStyle = '#402c33'
      c.font = 'bold 2.5px monospace'
      c.fillText('VOLUNTARY', left + 6, -9)
      c.fillText('PARTICIPATION', left + 3, -5.2)
      c.strokeStyle = '#633932'
      c.lineWidth = 0.45
      c.strokeRect(left + 1.7, -11.6, 3, 3)
      if (view.reactionAge >= 0.32) {
        c.beginPath()
        c.moveTo(left + 2, -10.3)
        c.lineTo(left + 3.2, -9.2)
        c.lineTo(left + 5.2, -12)
        c.stroke()
      }
      c.restore()
    }
    if (!pin.down && active === 'stamp') drawClipboard(c, s, view.reactionAge, reduced)
    if (!headless && !pin.down && !active && pose !== 'startled' && ch.idle === 'doze') {
      const drift = reduced ? 0 : Math.floor((time % 1.8) * 2)
      const x = (5 + drift) * s,
        y = (-19 - drift) * s
      rect(c, '#352632', x, y, 3 * s, s)
      rect(c, '#352632', x + s, y + s, s, s)
      rect(c, '#352632', x, y + 2 * s, 3 * s, s)
    }
    c.restore()
  }
  if (sweep) drawSweeper(c, camera, spriteScale, sweep)
  if (machine) c.drawImage(tunnelTrim, portal.left, portal.top, portal.width, portal.height)
}

// The pin-deck camera looks down more steeply so faces in all four rows are visible.
function deckCamera(x: number, z: number) {
  const scale = 1 / (1 + Math.max(-4, z - 16) * 0.07)
  return { x: 160 + 58 * x * scale, y: 303 - (z - 16) * 36 * scale, scale }
}
const deck = paintedSurface(laneView.width, laneView.height)
deck.drawImage(scenery, 420, 0, 640, 864, 0, 0, 320, 432)
for (const [half, color] of [
  [4.48, '#e4ece6'],
  [4.24, '#608499'],
] as const) {
  const corners = [
    [-half, 22],
    [half, 22],
    [half, 12],
    [-half, 12],
  ].map(([x, z]) => {
    const point = deckCamera(x, z)
    return [point.x, point.y]
  })
  poly(deck, color, corners)
}
drawIce(deck, deckCamera, 12)
const frost = noise(208)
for (let i = 0; i < 230; i++) {
  const p = deckCamera((frost() - 0.5) * 7.1, 12 + frost() * 10)
  rect(deck, i % 4 ? '#c6e2e6' : '#9cc8d2', p.x, p.y, 2 + frost() * 13 * p.scale, 1)
}
drawTunnel(deck, deckCamera, deckTunnel)
export function drawCloseup(c: Ctx, pins: Pin[], ball: Shot | null, view: View) {
  c.imageSmoothingEnabled = false
  c.setTransform(c.canvas.width / laneView.width, 0, 0, c.canvas.height / laneView.height, 0, 0)
  c.drawImage(deck.canvas, 0, 0, laneView.width, laneView.height)
  drawRack(c, pins, deckCamera, 3.65, deckTunnel, ball, view)
  if (view.reaction === 'stamp' && view.reactionAge > 0.5 && !view.reduced) {
    const slot = startingSlots[view.actor]
    const hand = deckCamera(slot.x, slot.z)
    const t = Math.min(1, (view.reactionAge - 0.5) / 0.58)
    c.save()
    c.translate(hand.x - 16 - 60 * t, hand.y - 16 + 60 * t * t - 18 * Math.sin(Math.PI * t))
    c.rotate(-0.2 + 0.45 * Math.sin(t * 8))
    rect(c, '#706558', -5, -6, 10, 13)
    rect(c, '#fff0cc', -5, -7, 9, 13)
    rect(c, '#aea995', -4, -5, 6, 1)
    rect(c, '#ab3e45', -3, 0, 5, 3)
    c.restore()
  }
  if (view.impact) {
    c.save()
    c.font = `10px ${arcadeFont}`
    c.textAlign = 'center'
    c.lineJoin = 'round'
    c.lineWidth = 3
    c.strokeStyle = '#342a38'
    c.fillStyle = '#ffebaf'
    c.strokeText(view.impact, 160, 109, 299)
    c.fillText(view.impact, 160, 109, 299)
    c.restore()
  }
  if (
    ball &&
    ball.z >= 12 &&
    ball.z <= 22 &&
    !(
      view.visitor === 'reindeer' &&
      view.encounterFlightAge - view.critterHitAt < antlerFlightSeconds &&
      Number.isFinite(view.critterHitAt)
    )
  ) {
    const p = deckCamera(ball.x, ball.z)
    const r = Math.round(12 * p.scale)
    drawRollingBall(c, p, r, ball, view.magicBall)
  }
  if (view.confetti) drawConfetti(c, deckCamera, view.confetti, view.time, view.reduced)
}
// Columns are keyed poses; row 1 tips the cap and row 2 throws both fists up.
const celebrationFrames = {
  spare: [0, 1, 2, 3, 3, 3, 2, 4, 0],
  strike: [0, 1, 2, 3, 3, 4, 2, 4, 0],
}

function drawCelebration(c: Ctx, view: View, celebration: SantaCelebration) {
  const age = view.time - celebration.start
  const duration = 1.62
  if (age < 0 || age >= duration) return
  const strike = celebration.kind === 'strike'
  const poses = celebrationFrames[celebration.kind]
  const frame = view.reduced ? 3 : poses[Math.floor((age / duration) * poses.length)]
  const origin = project(view.releaseX, 0)
  const mirror = origin.x < 80
  const x = Math.max(49, Math.min(laneView.width - 49, origin.x + (mirror ? 32 : -32)))
  const hop = Math.max(0, Math.min(1, (age - 0.36) / 0.54))
  const lift = strike && !view.reduced ? 25 * 4 * hop * (1 - hop) : 0
  const slide = view.reduced ? 0 : Math.max(0, 1 - age / 0.15, (age - 1.42) / 0.2)
  c.save()
  c.translate(Math.round(x), Math.round(origin.y - 2 + 104 * slide * slide))
  c.fillStyle = '#40576855'
  c.beginPath()
  c.ellipse(0, -1, 25 - lift / 5, 3, 0, 0, 2 * Math.PI)
  c.fill()
  if (mirror) c.scale(-1, 1)
  c.drawImage(
    santaAtlas,
    frame * 96,
    strike ? 208 : 104,
    96,
    104,
    -48,
    -102 - Math.round(lift),
    96,
    104,
  )
  c.restore()
}

// The release frame's mitten is at (78, 89) in each 96 × 104 cell.
function drawSanta(c: Ctx, view: View) {
  const t = view.releaseAge
  if (t >= (view.reduced ? 0.45 : 0.82)) return
  const frame = view.reduced ? 3 : t < -0.1 ? 0 : t < 0 ? 1 : t < 0.09 ? 2 : t < 0.24 ? 3 : 4
  const origin = project(view.releaseX, 0)
  const exit = view.reduced ? 0 : Math.max(0, (t - 0.54) / 0.28)
  c.save()
  c.translate(Math.round(origin.x), Math.round(origin.y - 11 + 104 * exit * exit))
  // Face into the lane at both outer lamps, keeping his body inside the cabinet.
  if (origin.x < 80) c.scale(-1, 1)
  c.drawImage(santaAtlas, frame * 96, 0, 96, 104, -78, -89, 96, 104)
  c.restore()
}
export function draw(c: Ctx, pins: Pin[], ball: Shot | null, view: View) {
  c.imageSmoothingEnabled = false
  c.setTransform(c.canvas.width / laneView.width, 0, 0, c.canvas.height / laneView.height, 0, 0)
  c.drawImage(background, 0, 0, laneView.width, laneView.height)
  drawRack(c, pins, project, 3.55, laneTunnel, ball, view)
}

function drawRabbitFoot(c: Ctx, foot: LaneEffect, now: number, reduced: boolean) {
  const age = now - foot.start
  if (age >= 1.1) return
  const t = reduced ? 1 : Math.min(1, age / 0.42)
  const point = project(foot.x + 0.65 * t, foot.z)
  const y = point.y - (1 - t) * (6 + 38 * t)
  c.save()
  c.globalAlpha = Math.min(1, (1.1 - age) / 0.25)
  rect(c, '#583d3e', point.x - 3, y - 4, 8, 5)
  rect(c, '#c79874', point.x - 2, y - 5, 6, 5)
  rect(c, '#f9e4b9', point.x - 1, y - 6, 4, 3)
  rect(c, '#fff0ab', point.x + 6, y - 9, 1, 4)
  rect(c, '#fff0ab', point.x + 5, y - 8, 3, 1)
  c.restore()
}

const confettiColors = ['#ffd66e', '#f56583', '#a1faac', '#96dcf7', '#fff4dd']
function drawConfetti(
  c: Ctx,
  camera: typeof project,
  burst: LaneEffect,
  now: number,
  reduced: boolean,
) {
  const t = (now - burst.start) / 0.46
  if (t >= 1) return
  const spread = reduced ? 1 : Math.min(1, t * 3)
  c.save()
  c.globalAlpha = Math.min(1, (1 - t) * 2)
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * 2 * Math.PI
    const distance = confettiRadius * spread * (0.55 + (i % 4) * 0.15)
    const point = camera(burst.x + Math.cos(angle) * distance, burst.z + Math.sin(angle) * distance)
    const lift = reduced ? 5 : 4 + Math.sin(t * Math.PI) * (5 + (i % 4) * 3)
    rect(c, confettiColors[i % confettiColors.length], point.x, point.y - lift, 2, 1 + (i % 2) * 2)
  }
  c.restore()
}

// This transparent layer sits above the lamps painted on the ice.
export function drawDelivery(c: Ctx, ball: Shot | null, view: View) {
  c.imageSmoothingEnabled = false
  c.setTransform(c.canvas.width / laneView.width, 0, 0, c.canvas.height / laneView.height, 0, 0)
  c.clearRect(0, 0, laneView.width, laneView.height)
  let deflected = null
  if (view.visitor === 'reindeer') {
    const bounce = drawReindeer(
      c,
      project,
      view.visitAge,
      view.antlersRaised,
      view.encounterFlightAge,
      view.encounterFlightAge - view.critterHitAt,
      view.reduced,
      view.animalPose,
    )
    if (ball) deflected = bounce
  } else if (view.visitor && view.animalPose) {
    drawVisitor(c, project, view.visitor, view.animalPose, view.rabbitTrail, view.bird)
  }
  if (view.rabbitFoot) drawRabbitFoot(c, view.rabbitFoot, view.time, view.reduced)
  if (view.celebration) drawCelebration(c, view, view.celebration)
  else drawSanta(c, view)
  if (deflected) {
    drawBall(
      c,
      Math.round(deflected.x),
      Math.round(deflected.y),
      4,
      -1,
      view.encounterFlightAge * 12,
      view.magicBall,
    )
  } else if (ball && ball.z < ballExitZ) {
    if (ball.z < 4 && !view.reduced) {
      const origin = project(view.releaseX, 0.15)
      const spread = ball.z * 2.8
      c.save()
      c.globalAlpha = 1 - ball.z / 4
      for (const side of [-1, 1]) {
        rect(c, '#f5ffef', origin.x + side * (6 + spread), origin.y - spread, 3, 2)
        rect(c, '#658b9f', origin.x + side * (10 + spread), origin.y - spread * 0.4, 4, 2)
      }
      c.restore()
    }
    const p = project(ball.x, ball.z)
    const r = Math.max(4, Math.round(11 * p.scale))
    rect(c, '#7dabb4', p.x - r, p.y - 1, r * 2, 3)
    drawRollingBall(c, p, r, ball, view.magicBall)
  }
  if (view.confetti) drawConfetti(c, project, view.confetti, view.time, view.reduced)
}
