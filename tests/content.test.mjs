import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import catalog from '../src/content.json' with { type: 'json' }
import laneCues from '../src/assets/lane-audio.json' with { type: 'json' }
import taunts from '../src/taunts.json' with { type: 'json' }
import {
  compatibleWithMissingHead,
  selectCue,
  selectOpeningCue,
  shuffleCast,
  resultTrigger,
} from '../src/events.ts'
test('catalog records use registered actors, palettes, triggers and performances', () => {
  const ids = new Set(catalog.characters.map((c) => c.id))
  assert.equal(catalog.characters.length, 10)
  assert.equal(ids.size, 10)
  assert.equal(new Set(catalog.characters.map((c) => c.role)).size, 10)
  assert.equal(new Set(catalog.characters.map((c) => c.spriteRow)).size, 10)
  for (const c of catalog.characters) {
    assert.ok(Number.isInteger(c.spriteRow) && c.spriteRow >= 0 && c.spriteRow < 10)
    assert.match(c.id, /^[a-z][a-z0-9-]*$/)
    assert.ok(c.name && c.role)
    assert.match(c.coat, /^#[0-9a-f]{6}$/i)
    assert.match(c.hat, /^#[0-9a-f]{6}$/i)
    assert.ok(['bob', 'sway', 'doze', 'peek'].includes(c.idle))
  }
  assert.equal(new Set(catalog.events.map((e) => e.id)).size, catalog.events.length)
  for (const e of catalog.events) {
    assert.match(e.id, /^[a-z][a-z0-9-]*$/)
    assert.equal(e.trigger, 'turn')
    assert.ok(e.actors.length && e.actors.every((a) => ids.has(a)))
    assert.ok(e.weight > 0 && Number.isFinite(e.weight))
    assert.ok(e.cooldown >= 0 && Number.isInteger(e.cooldown))
    assert.ok(['wave', 'duck', 'sway', 'stamp'].includes(e.reaction))
    assert.ok(e.line.length && e.line.length <= 100)
  }
})
test('each elf has a repertoire of at least twenty different playable gags', () => {
  for (const actor of catalog.characters) {
    const gags = catalog.events.filter(
      (cue) => cue.trigger === 'turn' && cue.actors.includes(actor.id),
    )
    assert.ok(new Set(gags.map((cue) => cue.line)).size >= 20, actor.name)
  }
})

test('every elf has a speaking part and every eligible speaker has their own take', () => {
  const speaking = new Set()
  for (const cue of catalog.events) {
    const takes = new Set()
    for (const actor of cue.actors) {
      const clip = readFileSync(new URL(`../public/voices/${actor}/${cue.id}.wav`, import.meta.url))
      assert.ok(clip.length > 0)
      takes.add(createHash('sha256').update(clip).digest('hex'))
      speaking.add(actor)
    }
    assert.equal(takes.size, cue.actors.length, cue.id)
  }
  assert.deepEqual(speaking, new Set(catalog.characters.map((actor) => actor.id)))
})
const first = {
  id: 'one',
  actors: ['a', 'b'],
  trigger: 'rack',
  weight: 1,
  cooldown: 2,
  reaction: 'duck',
  line: 'One',
}
const second = { ...first, id: 'two', weight: 3 }
test('weighted boundaries and actor filtering', () => {
  for (const [random, id] of [
    [0, 'one'],
    [0.249, 'one'],
    [0.25, 'two'],
    [0.99, 'two'],
  ]) {
    const pick = selectCue([first, second], 'rack', ['b'], 0, new Map(), () => random)
    assert.equal(pick.cue.id, id)
    assert.equal(pick.actor, 'b')
  }
})
test('empty rosters stay quiet and a lone survivor can speak on consecutive throws', () => {
  const history = new Map()
  const choose = (trigger, actors, roll) =>
    selectCue([first], trigger, actors, roll, history, () => 0)
  assert.equal(choose('approach', ['a'], 1), undefined)
  assert.equal(choose('rack', ['c'], 1), undefined)
  assert.equal(choose('rack', ['a'], 1).cue.id, 'one')
  assert.equal(choose('rack', ['a'], 2).actor, 'a')
  assert.equal(choose('rack', [], 3), undefined)
  assert.equal(choose('rack', ['a'], 4).cue.id, 'one')
  assert.equal(selectCue([first], 'rack', ['a'], 0, new Map(), () => 0).cue.id, 'one')
})

test('opening lines prefer fresh cues and fall back only within the standing cast', () => {
  const history = new Map([
    ['one', 4],
    ['two', 5],
  ])
  const fallenOnly = { ...first, id: 'three', actors: ['fallen'] }
  const cues = [first, second, fallenOnly]
  const pick = (roll) => selectCue(cues, 'rack', ['a'], roll, history, () => 0.99)
  assert.equal(pick(6).cue.id, 'one')
  assert.equal(pick(7).cue.id, 'two')
  history.delete('one')
  assert.equal(pick(8).cue.id, 'one')
})

test('fresh cast orders permute the ten actors without changing their catalog identities', () => {
  const ids = Array.from({ length: 10 }, (_, index) => index)
  const first = shuffleCast(ids.length, () => 0.01)
  const next = shuffleCast(ids.length, () => 0.6)
  assert.notDeepEqual(first, next)
  for (const order of [first, next])
    assert.deepEqual(
      [...order].sort((a, b) => a - b),
      ids,
    )
})

test('taunts resolve to voiced survivors or a cast chorus', () => {
  const cast = new Set(catalog.characters.map((c) => c.id))
  const ids = new Set()
  for (const t of taunts) {
    assert.ok(!ids.has(t.id))
    ids.add(t.id)
    assert.ok(t.actors.length && t.actors.every((a) => cast.has(a)))
    if (t.trigger === 'chant') {
      for (const actor of t.actors) assert.ok(laneCues['chant-' + actor], actor)
      continue
    }
    if (t.chorus) assert.ok(t.chorus.every((a) => cast.has(a)))
    for (const who of t.chorus ? ['crew'] : t.actors)
      assert.ok(
        readFileSync(new URL('../public/voices/' + who + '/' + t.id + '.wav', import.meta.url))
          .length > 0,
      )
  }
})
test('outcome taunts respect real pinfall, spare attempts and tenth-frame resets', () => {
  assert.equal(resultTrigger(0, [], 0, 10, true), 'gutter')
  assert.equal(resultTrigger(0, [], 2, 10, true), 'poor')
  assert.equal(resultTrigger(0, [], 8, 10, false), 'heavy')
  assert.equal(resultTrigger(0, [], 10, 10, false), null)
  assert.equal(resultTrigger(0, [8], 2, 2, false), null)
  assert.equal(resultTrigger(0, [0], 0, 10, true), 'missedSpare')
  assert.equal(resultTrigger(9, [10], 2, 10, false), 'poor')
  assert.equal(resultTrigger(9, [10, 0], 0, 10, true), 'missedSpare')
  assert.equal(resultTrigger(9, [2, 8], 0, 10, true), 'gutter')
})

test('opening draws favor varied character gags and space out picket performances', () => {
  const pool = [...catalog.events, ...taunts]
  const actors = catalog.characters.map((c) => c.id)
  const history = new Map()
  let previous,
    lastPicket = -Infinity,
    lastChant = -Infinity,
    chants = 0
  let seed = 17
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
  const seen = new Set()
  for (let roll = 1; roll <= 1000; roll++) {
    const { cue, actor } = selectOpeningCue(pool, actors, true, roll, history, previous, random)
    seen.add(cue.id)
    assert.notEqual(actor, previous)
    if (['chant', 'signature', 'protest'].includes(cue.trigger)) {
      assert.ok(roll - lastPicket > 3)
      lastPicket = roll
    }
    if (cue.trigger === 'chant') {
      assert.ok(roll - lastChant > 8)
      lastChant = roll
      chants++
    } else previous = actor
  }
  assert.ok(chants > 0 && chants < 50)
  assert.ok(seen.size > 150)
  for (const random of [() => 0, () => 0.999]) {
    const { actor, cue } = selectOpeningCue(pool, ['pip'], false, 1002, history, 'pip', random)
    assert.equal(actor, 'pip')
    assert.ok(!['protest', 'signature'].includes(cue.trigger))
  }
})

test('the missing head blocks rack-wide mooning and any recording containing its voice', () => {
  const compatible = (id, elf, standing = true) =>
    compatibleWithMissingHead(
      taunts.find((cue) => cue.id === id),
      elf,
      standing,
      catalog.pinsetterGag.incompatibleReactions,
    )
  assert.equal(compatible('taunt-want-some-crack', 'pip'), false)
  assert.equal(compatible('taunt-want-some-crack', 'pip', false), true)
  assert.equal(compatible('taunt-want-some-crack', undefined), true)
  assert.equal(compatible('taunt-picket-ho', 'brick', false), false)
  assert.equal(compatible('taunt-elf-baby', 'tinsel', false), false)
  assert.equal(compatible('taunt-elf-baby', 'pip'), true)
})
