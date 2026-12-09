import atlasUrl from './assets/elves.png'
import cast from './content.json'

const cellWidth = 64
const cellHeight = 80
const frames = {
  rest: 0,
  blink: 1,
  wave: 2,
  startled: 3,
  peek: 4,
  moon: 5,
  head: 6,
  body: 7,
} as const
export type ElfPose = keyof typeof frames

// The PNG is editable pixel art. Remap only its fabric swatches, keeping the
// ink, skin, hair and props painted for each personality.
const coatRamp = [0x163e38, 0x22604a, 0x328968, 0x80be87]
const hatRamp = [0x68253a, 0xab343f, 0xdc4d4b, 0xfa8970]

function clothPalette(ramp: number[], hex: string, palette: Map<number, number[]>) {
  const base = parseInt(hex.slice(1), 16)
  const accents = [0x192735, 0x21313a, base, 0xffeac0]
  const weights = [0.63, 0.32, 0, 0.42]
  for (const [index, swatch] of ramp.entries()) {
    const channels = [16, 8, 0].map((shift) => {
      const value = (base >> shift) & 255
      const accent = (accents[index] >> shift) & 255
      return Math.round(value + (accent - value) * weights[index])
    })
    palette.set(swatch, channels)
  }
}

const atlas = new Image()
atlas.src = atlasUrl
await atlas.decode()

const sheets = cast.characters.map((character) => {
  const sheet = document.createElement('canvas')
  sheet.width = atlas.naturalWidth
  sheet.height = cellHeight
  const ctx = sheet.getContext('2d')!
  ctx.drawImage(
    atlas,
    0,
    character.spriteRow * cellHeight,
    sheet.width,
    cellHeight,
    0,
    0,
    sheet.width,
    cellHeight,
  )
  const pixels = ctx.getImageData(0, 0, sheet.width, cellHeight)
  const rgba = pixels.data
  const palette = new Map<number, number[]>()
  clothPalette(coatRamp, character.coat, palette)
  clothPalette(hatRamp, character.hat, palette)
  for (let i = 0; i < rgba.length; i += 4) {
    const rgb = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2]
    const tint = palette.get(rgb)
    if (tint) rgba.set(tint, i)
  }
  ctx.putImageData(pixels, 0, 0)
  return sheet
})

export function drawElf(
  ctx: CanvasRenderingContext2D,
  actor: number,
  pose: ElfPose,
  scale: number,
) {
  const width = 17 * scale
  const height = (width * cellHeight) / cellWidth
  ctx.drawImage(
    sheets[actor],
    frames[pose] * cellWidth,
    0,
    cellWidth,
    cellHeight,
    -width / 2,
    (-height * 78) / cellHeight,
    width,
    height,
  )
}

export function portrait(ctx: CanvasRenderingContext2D, actor: number) {
  const { width, height } = ctx.canvas
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, width, height)
  ctx.drawImage(sheets[actor], 5, 0, 55, 55, 0, 0, width, height)
}

export function drawDance(
  ctx: CanvasRenderingContext2D,
  order: readonly number[],
  time: number,
  reduced: boolean,
  headlessActor: number,
) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.imageSmoothingEnabled = false
  const beat = reduced ? 0 : Math.sin(time * 9)
  for (const [slot, actor] of order.entries()) {
    ctx.save()
    ctx.translate(slot * 32 + 16, 40 - Math.abs(beat) * 4)
    ctx.rotate(beat * 0.15)
    if (beat < 0) ctx.scale(-1, 1)
    drawElf(ctx, actor, actor === headlessActor ? 'body' : 'wave', 1.65)
    ctx.restore()
  }
}
