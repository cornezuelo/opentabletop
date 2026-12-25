import type { SessionState } from './index'
import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import { applyCharacter, createCharacter, parseSheet } from '@open-tabletop/character-engine'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import {
  encounterView,
  fightStarters,
  fightWaits,
  parseEncounter,
  parseScenes,
  sceneTracks,
  participantName,
} from './encounter'
import { applyResult } from './index'
import { meetDraft } from './present'
import { beatsOf, notableLines, type RolledNode } from './journal'
import {
  partyOf,
  startTrip as startPaced,
  followUps,
  stepTrip,
  travelSystems,
  tripAvailability,
  tripFacts,
} from './trip'

/**
 * Trips whose foes play their turns one after another at once (**Foes' turns at once**): what
 * these tests read is each fight's whole round; waiting for Next is tested apart.
 */
const startTrip = (o: Parameters<typeof startPaced>[0]) => {
  const started = startPaced(o)
  const session: SessionState = { ...started.session, foesAtOnce: true }
  return { ...started, session }
}

/**
 * A made-up system whose fights go in turns: an ambush brings two goblins and starts a
 * fight; the party's members strike one goblin chosen, or flee; on each foe's turn the
 * goblins bite whoever leads; a round takes a minute; it ends with no goblin left. A party
 * played as a whole has a sheet of its own, that foes may hit too.
 */
const pack = (encounter: string) => [
  { path: 'brawl/pack.yaml', content: 'id: brawl\nversion: 0.1.0\nlocale: en\nformat: 15\n' },
  {
    path: 'brawl/system.yaml',
    content: `kind: system\nname: Brawl\ntravel: travel-rules.default\nsheet: sheet.fighter\npartySheet: sheet.band\nbestiary: [bestiary.foes]\nencounter: ${encounter}\n`,
  },
  {
    path: 'brawl/rules.yaml',
    content: `
kind: sheet
id: fighter
values: { health: { default: 10, min: 0 }, speed: { default: 1 } }
conditions: { hidden: {}, drowsy: { until: [actions.rest.done] } }
---
kind: sheet
id: band
values: { health: { default: 10, min: 0 } }
---
kind: sheet
id: foe
values: { health: { default: 8, min: 0 }, speed: { default: 3 }, rage: { default: 0 } }
conditions:
  down: { when: { self.values.health: { lte: 0 } }, leaves: true }
  dazed: { lasts: rounds }
  braced: { lasts: turns }
  hidden: {}
  marked: { until: encounter.end, givers: true }
  drowsy: { until: [actions.rest.done] }
---
kind: bestiary
id: foes
sheet: sheet.foe
templates:
  goblin: { name: Goblin }
  ogre: { name: Ogre, actions: table.ogre-turn }
  troll: { name: Troll, actions: table.troll-turn }
  chest: { name: Chest, fights: false }
  # On the party's side: it follows the party and bites the goblin it's set against.
  hound: { name: Hound, side: party, actions: table.hound-turn }
  # Whoever calls it, over again: its turns are the player's.
  double: { name: Double, side: party, sheet: sheet.fighter, copies: '{{acting.id}}', played: true, values: { health: 2 }, tags: [double] }
  bomber: { name: Bomber, actions: generator.blast }
---
kind: generator
id: swing
fields:
  atk: { roll: 1d6, label: Your swing }
  def: { roll: 1d6, label: Its guard, by: '{{params.foe}}' }
template: '{{atk}} against {{def}}'
---
kind: generator
id: blast
fields:
  all: { table: table.burnt, each: '{{party.fighters.ids}}', as: encounter.target }
template: 'Fire: {{all}}'
---
kind: table
id: burnt
entries:
  - { result: '{{characters[encounter.target].name}} burns', effects: { 'characters[encounter.target].values.health': -3 } }
---
kind: table
id: hound-turn
roll: 1d1
entries:
  - { range: 1, result: The hound bites, effects: { 'characters[encounter.target].values.health': -2 } }
---
kind: table
id: troll-turn
roll: 1d1
entries:
  - { range: 1, result: The troll sweeps, set: { target: party.members.all }, effects: { 'characters[target].values.health': '-{{1d4 + characters[target].values.speed}}' } }
---
kind: table
id: ogre-turn
roll: 1d1
entries:
  - { range: 1, result: The ogre smashes, set: { target: party.members.highest.values.health }, effects: { 'characters[target].values.health': -3 } }
---
kind: table
id: foe-turn
roll: 1d2
entries:
  - { range: 1-2, result: A blow, set: { target: party.members.random }, effects: { 'characters[target].values.health': -1 } }
---
# Aimed before it's rolled (the system's aim): read by a table it leads to.
kind: table
id: aimed-turn
roll: 1d1
entries:
  - { range: 1, result: It goes for one of you, table: table.aimed-hit }
---
kind: table
id: aimed-hit
entries:
  - { result: Hit, effects: { 'characters[encounter.target].values.health': '-{{characters[encounter.target].values.speed + 1}}' } }
---
kind: table
id: lurk
roll: 1d1
entries:
  - { range: 1, result: They were waiting, effects: { present.goblin: 2, encounter: start, encounter.first: foes } }
---
kind: table
id: taunt
roll: 1d1
entries:
  - { range: 1, result: Taunted, effects: { 'characters[params.foe].values.rage': 1, acting.values.rage: 1, characters.kael.values.rage: 1, acting.values.fury: 1 } }
---
kind: travel-rules
travel: { hoursPerDay: 8, start: '07:00' }
terrains: { plains: { multiplier: 1 } }
modes: { walk: { kmPerDay: 24 } }
actions:
  march: { do: [{ travel.move: destination }] }
  rest: { do: [{ time: 60 }] }
  whistle: { do: [{ effects: { present.hound: 1 } }] }
  call: { do: [{ effects: { present.double: 1 } }] }
  bombed: { do: [{ effects: { present.bomber: 1, encounter: start, encounter.first: foes } }] }
  ambush: { do: [{ effects: { present.goblin: 2, encounter: start } }] }
  # A chest by a goblin: a thing present that doesn't fight.
  guarded: { do: [{ effects: { present.chest: 1, present.goblin: 1, encounter: start } }] }
  strike:
    params: { foe: { from: present.ids } }
    do: [{ effects: { 'characters[params.foe].values.health': -4 } }]
  # Two rolls, each saying what it's for: the foe's defence is the foe's own.
  swing:
    params: { foe: { from: present.ids } }
    do: [{ roll: generator.swing }]
  flee: { do: [{ effects: { encounter: end } }] }
  # Right after a strike, the one who struck may put their back into it: what it follows,
  # by them and at the same foe, taking no turn.
  heave:
    follows: actions.strike
    when: { acting.values.speed: { gte: 2 } }
    params: { foe: { from: present.ids } }
    do: [{ effects: { 'characters[params.foe].values.health': -2, acting.values.speed: -1 } }]
  mark:
    params: { foe: { from: present.ids } }
    do: [{ effects: { 'characters[params.foe].conditions.marked': true } }]
  press: { do: [{ effects: { encounter.next: acting, characters.mira.values.speed: 1 } }] }
  goad:
    params: { foe: { from: present.ids } }
    do: [{ effects: { encounter.next: '{{params.foe}}' } }]
  yield:
    on: encounter.turn
    when: { encounter.side: foes, acting.conditions: braced }
    params: { answer: { choices: ['yes', 'no'] } }
    do: [{ ask: params.answer }]
  # Whom it faces, asked as it starts: one here, or someone new the player brings.
  face:
    params: { foe: { from: present.fighters.ids, meet: true } }
    do: [{ ask: params.foe }, { effects: { encounter: start, 'characters[params.foe].values.rage': 1 } }]
  # Whom it strikes asked as it goes, unless it came with it (a foe's card clicked).
  smite:
    params: { foe: { from: present.ids } }
    do: [{ ask: params.foe }, { effects: { 'characters[params.foe].values.health': -4 } }]
  daze:
    params: { foe: { from: present.ids } }
    do: [{ effects: { 'characters[params.foe].conditions.dazed': 2, 'characters[params.foe].conditions.braced': 1 } }]
  # After a fight, each of the party catches their breath: once each, with them acting.
  breathe:
    on: encounter.end
    for: party.members
    do: [{ effects: { acting.values.speed: 1 } }]
  bite:
    on: encounter.turn
    when: { encounter.side: foes }
    do: [{ effects: { characters.kael.values.health: -1 } }]
`,
  },
]

const systemOf = (encounter: string) => {
  const { registry, diagnostics } = loadPacks(pack(encounter))
  const { systems, problems } = travelSystems(registry)
  return { system: systems.find((s) => s.id === 'brawl')!, problems, diagnostics, registry }
}
const world: TravelWorld = {
  km: () => 24,
  place: () => ({ terrain: 'plains' }),
  neighbors: (h) => (h === 'a' ? ['b'] : ['a']),
  distance: (x, y) => (x === y ? 0 : 1),
  connections: () => [],
}
const BY_SIDE =
  '{ order: { by: side }, actions: [actions.strike, actions.flee], minutes: 1, ends: { present.count: 0 } }'

function begin(encounter = BY_SIDE) {
  const { system, registry } = systemOf(encounter)
  const sheet = system.sheet!
  const members = ['kael', 'mira'].map((id) =>
    createCharacter(sheet.def, sheet.id, { id, name: id[0].toUpperCase() + id.slice(1) }),
  )
  const { session } = startTrip({ system, location: 'a', time: 8 * 60, seed: 's', members })
  const options = { system, world, oracle: createOracleEngine({ registry, random: seeded(1) }) }
  return { system, options, session }
}
const codes = (entries: { code: string; data?: Record<string, unknown> }[]) =>
  entries
    .filter((e) => e.code.startsWith('ENCOUNTER_'))
    .map((e) => (e.code === 'ENCOUNTER_TURN' ? `turn ${e.data?.id}` : e.code))

describe('an encounter: a fight in turns', () => {
  it('a system declares how its fights go; what is wrong in it is a problem', () => {
    const { system, problems } = systemOf(BY_SIDE)
    expect(problems.filter((p) => p.severity === 'error')).toEqual([])
    expect(system.encounter).toEqual({
      order: { by: 'side' },
      actions: ['strike', 'flee'],
      minutes: 1,
      ends: { 'present.count': 0 },
    })
    const bad = systemOf('{ order: { by: chance }, actions: [actions.dance], minutes: -1 }')
    expect(bad.system.encounter).toBeUndefined()
    expect(bad.problems.map((p) => p.message)).toEqual(
      expect.arrayContaining([
        'expected side, participant or none',
        'the system has no action "actions.dance"',
        'expected the minutes a round takes',
      ]),
    )
  })

  it("an effect starts it: the party's side first, each member's turn waits for the player", () => {
    const { options, session } = begin()
    const done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    expect(codes(done.entries)).toEqual(['ENCOUNTER_STARTED', 'ENCOUNTER_ROUND', 'turn kael'])
    expect(done.state.encounter).toMatchObject({
      stage: 'acting',
      round: 1,
      order: ['kael', 'mira', 'goblin', 'goblin-2'],
      turn: 0,
    })
    // Whoever's turn it is acts; conditions read the encounter.
    expect(done.state.acting).toBe('kael')
    const facts = tripFacts(options, done.state)
    expect(facts.encounter).toEqual({
      scene: 'fight',
      round: 1,
      order: ['kael', 'mira', 'goblin', 'goblin-2'],
      turn: 'kael',
      side: 'party',
    })
  })

  it('a fight closes travelling and the other actions; its own only on a turn of the party', () => {
    const { options, session, system } = begin()
    const before = tripAvailability(options, session)
    expect(before.strike).toBeUndefined()
    expect(before.rest).toBeUndefined()
    const fighting = stepTrip(options, session, { type: 'action', id: 'ambush' }).state
    const now = tripAvailability(options, fighting)
    expect(now.travel).toEqual({ encounter: 'fight' })
    expect(now.rest).toEqual({ encounter: 'fight' })
    expect(now.strike).toBeUndefined()
    // What it closes isn't done, even if asked for.
    const refused = stepTrip(options, fighting, { type: 'action', id: 'rest' })
    expect(refused.state).toBe(fighting)
    expect(system.encounter).toBeDefined()
  })

  it("turns pass as the members act; the foes' go by themselves; rounds take their minutes; it ends when none is left", () => {
    const { options, session } = begin()
    let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    const start = done.state.travel.time
    const strike = (foe: string) =>
      (done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe } }))
    strike('goblin')
    expect(codes(done.entries)).toEqual(['turn mira'])
    expect(done.state.acting).toBe('mira')
    // Mira's blow: the goblins bite on their turns, Kael's turn comes in round 2.
    strike('goblin-2')
    expect(codes(done.entries)).toEqual([
      'turn goblin',
      'turn goblin-2',
      'ENCOUNTER_ROUND',
      'turn kael',
    ])
    expect(done.state.members!.find((m) => m.id === 'kael')!.values.health).toBe(8)
    expect(done.state.encounter).toMatchObject({ round: 2, turn: 0 })
    expect(done.state.travel.time).toBe(start + 1)
    // The goblins fall: the fight ends, and who acted before it acts again.
    strike('goblin')
    strike('goblin-2')
    expect(codes(done.entries)).toEqual(['ENCOUNTER_ENDED'])
    expect(done.state.encounter).toBeUndefined()
    expect(done.state.present ?? []).toEqual([])
    expect(tripAvailability(options, done.state).travel).toBeUndefined()
  })

  it('an action that follows another is open right after it alone, as whoever took it, while the fight goes on', () => {
    const { options, session: atOnce } = begin()
    // Kael has the speed to put into it (2), Mira hasn't (1).
    const session: SessionState = {
      ...atOnce,
      foesAtOnce: false,
      members: atOnce.members!.map((m) =>
        m.id === 'kael' ? { ...m, values: { ...m.values, speed: 2 } } : m,
      ),
    }
    let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    // Nothing struck yet: closed, saying what it follows.
    expect(tripAvailability(options, done.state).heave).toEqual({ follows: ['actions.strike'] })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    // Kael struck, and nothing stops: it's Mira's turn, with Heave still open to Kael.
    expect(encounterView(done.state)!.choosing).toBe(true)
    expect(done.state.acting).toBe('mira')
    expect(followUps(options, done.state)).toEqual(['heave'])
    // At the same goblin, by Kael, taking no turn: Mira still acts.
    done = stepTrip(options, done.state, { type: 'action', id: 'heave' })
    expect(done.state.present![0]!.character.values.health).toBe(2)
    expect(done.state.members![0]!.values.speed).toBe(1)
    expect(done.state.acting).toBe('mira')
    expect(encounterView(done.state)!.choosing).toBe(true)
    expect(followUps(options, done.state)).toEqual([])
    // Mira strikes without the speed for it: nothing follows; the goblins' turn is read first.
    done = stepTrip(options, done.state, {
      type: 'action',
      id: 'strike',
      with: { foe: 'goblin-2' },
    })
    expect(done.state.encounter).toMatchObject({ stage: 'shown' })
    expect(followUps(options, done.state)).toEqual([])
    // Left alone, it goes with whatever comes next: Next closes it.
    const again = stepTrip(options, session, { type: 'action', id: 'ambush' })
    let k = stepTrip(options, again.state, {
      type: 'action',
      id: 'strike',
      with: { foe: 'goblin' },
    })
    k = stepTrip(options, k.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    expect(k.state.followed).toMatchObject({ action: 'strike', who: 'mira' })
    expect(followUps(options, k.state)).toEqual([])
    k = stepTrip(options, k.state, { type: 'encounter', what: 'next' })
    expect(k.state.followed).toBeUndefined()
    // What's wrong in it is a problem.
    const files = pack(BY_SIDE).map((f) => ({
      ...f,
      content: f.content.replace('follows: actions.strike', 'follows: actions.nowhere'),
    }))
    const wrong = travelSystems(loadPacks(files).registry).problems.map((p) => p.message)
    expect(wrong.join()).toContain("expected one of the system's actions")
  })

  it('free actions leave the turn to whoever takes them, so many a round; one that ends the fight ends it', () => {
    const FREE =
      '{ order: { by: side }, actions: [actions.strike, actions.smite, actions.flee], free: { actions: [actions.smite], most: "{{acting.values.speed}}" }, ends: { present.count: 0 } }'
    const { options, session, system } = begin(FREE)
    expect(system.encounter!.free).toEqual({ actions: ['smite'], most: '{{acting.values.speed}}' })
    let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    // Smite (a free one: Kael's speed, 1, a round) asks whom, and the turn is still Kael's.
    done = stepTrip(options, done.state, { type: 'action', id: 'smite' })
    expect(done.state.travel.waiting?.ask).toBe('foe')
    expect(encounterView(done.state)!.choosing).toBe(false)
    done = stepTrip(options, done.state, { type: 'resume', choice: 'goblin' })
    expect(codes(done.entries)).toEqual([])
    expect(encounterView(done.state)!.choosing).toBe(true)
    expect(done.state.acting).toBe('kael')
    expect(done.state.present![0]!.character.values.health).toBe(4)
    // No more this round: closed, and nothing done if asked for; a strike still is.
    expect(tripAvailability(options, done.state).smite).toEqual({ encounter: 'free' })
    expect(tripAvailability(options, done.state).strike).toBeUndefined()
    const again = { type: 'action', id: 'smite', with: { foe: 'goblin' } } as const
    expect(stepTrip(options, done.state, again).state).toBe(done.state)
    done = stepTrip(options, done.state, {
      type: 'action',
      id: 'strike',
      with: { foe: 'goblin-2' },
    })
    expect(codes(done.entries)).toEqual(['turn mira'])
    // Each one's own: Mira's takes the first goblin down, and she strikes the second too.
    done = stepTrip(options, done.state, again)
    expect(encounterView(done.state)!.choosing).toBe(true)
    done = stepTrip(options, done.state, { type: 'action', id: 'flee' })
    expect(done.state.encounter).toBeUndefined()
    // A new round gives them back; with none left to fight, the fight ends on the spot.
    const last = begin(FREE)
    done = stepTrip(last.options, last.session, { type: 'action', id: 'ambush' })
    for (const foe of ['goblin', 'goblin'])
      done = stepTrip(last.options, done.state, { type: 'action', id: 'strike', with: { foe } })
    expect(done.state.encounter).toMatchObject({ round: 2 })
    const two = { type: 'action', id: 'smite', with: { foe: 'goblin-2' } } as const
    done = stepTrip(last.options, done.state, two)
    done = stepTrip(last.options, done.state, {
      type: 'action',
      id: 'strike',
      with: { foe: 'kael' },
    })
    done = stepTrip(last.options, done.state, two)
    expect(codes(done.entries)).toEqual(['ENCOUNTER_ENDED'])
    // What's wrong in it is a problem.
    const bad = systemOf(
      '{ order: { by: side }, actions: [actions.strike], free: { actions: [actions.flee], least: 1 } }',
    )
    expect(bad.problems.map((p) => p.message)).toEqual(
      expect.arrayContaining([
        'unknown key',
        `"actions.flee" isn't one of the fight's actions (encounter.actions)`,
      ]),
    )
  })

  it('nobody goes for one the rules rule out (aimWhere); with nobody left, the turn aims at no one', () => {
    const { options, session } = begin(
      '{ order: { by: side, first: foes }, actions: [actions.strike], aim: party.members.random, aimWhere: { not: { "characters[candidate].conditions": hidden } } }',
    )
    const hide = (s: SessionState, who: string) =>
      applyResult(
        s,
        { effects: { [`characters.${who}.conditions.hidden`]: true } },
        {},
        partyOf(options.system),
      )
    const aims = (s: SessionState) =>
      stepTrip(options, s, { type: 'action', id: 'ambush' })
        .entries.filter((e) => e.code === 'ENCOUNTER_TURN' && e.data?.side === 'foes')
        .map((e) => e.data?.target)
    expect(aims(hide(session, 'kael'))).toEqual(['mira', 'mira'])
    expect(aims(hide(hide(session, 'kael'), 'mira'))).toEqual([undefined, undefined])
  })

  it('a condition lasts until its moment, and keeps who gave it', () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.mark, actions.flee], ends: { present.count: 0 } }',
    )
    let s = applyResult(
      session,
      { effects: { 'characters.kael.conditions.drowsy': true } },
      {},
      partyOf(options.system),
    )
    s = stepTrip(options, s, { type: 'action', id: 'ambush' }).state
    const mark = () =>
      stepTrip(options, s, { type: 'action', id: 'mark', with: { foe: 'goblin' } }).state
    const by = () =>
      ((tripFacts(options, s).characters as Record<string, { by: unknown }>).goblin ?? {}).by
    s = mark()
    expect(by()).toEqual({ marked: ['kael'] })
    s = mark()
    // Mira's too: both keep theirs.
    expect(by()).toEqual({ marked: ['kael', 'mira'] })
    s = stepTrip(options, s, { type: 'action', id: 'flee' }).state
    expect(s.present![0]!.character.conditions.marked).toBeUndefined()
    // What lasts until a rest isn't a fight's to end.
    expect(s.members![0]!.conditions.drowsy).toBeDefined()
    s = stepTrip(options, s, { type: 'action', id: 'rest' }).state
    expect(s.members![0]!.conditions.drowsy).toBeUndefined()
  })

  it("a question as a foe's turn begins doesn't cost it its turn", () => {
    const { options, session } = begin(
      '{ order: { by: side, first: foes }, actions: [actions.strike], foes: table.foe-turn }',
    )
    const s = applyResult(
      session,
      { effects: { 'present.goblin': 1, 'present.all.conditions.braced': true } },
      {},
      partyOf(options.system),
    )
    let done = stepTrip(options, s, { type: 'encounter', what: 'start' })
    expect(done.state.travel.waiting?.ask).toBe('answer')
    expect(encounterView(done.state)!.fighters.find((f) => f.acting)?.id).toBe('goblin')
    expect(done.entries.some((e) => e.code === 'ORACLE_RESULT')).toBe(false)
    done = stepTrip(options, done.state, { type: 'resume', choice: 'no' })
    // Its turn goes on: what its table says, then the party's.
    expect(done.entries.filter((e) => e.code === 'ORACLE_RESULT')).toHaveLength(1)
    expect(codes(done.entries)).toEqual(['turn kael'])
  })

  it("an action's effect ends it; so can the player, and start one by hand", () => {
    const { options, session } = begin()
    let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    done = stepTrip(options, done.state, { type: 'action', id: 'flee' })
    expect(codes(done.entries)).toEqual(['ENCOUNTER_ENDED'])
    expect(done.state.encounter).toBeUndefined()
    // Started by hand with the goblins still here, then called off.
    done = stepTrip(options, done.state, { type: 'encounter', what: 'start' })
    expect(codes(done.entries)).toEqual(['ENCOUNTER_STARTED', 'ENCOUNTER_ROUND', 'turn kael'])
    done = stepTrip(options, done.state, { type: 'encounter', what: 'end' })
    expect(codes(done.entries)).toEqual(['ENCOUNTER_ENDED'])
  })

  it("the player's actions that start a fight: the host's own button isn't needed", () => {
    const { system } = systemOf(BY_SIDE)
    expect(fightStarters(system.rules)).toEqual(['bombed', 'ambush', 'guarded', 'face'])
  })

  it('a fight panel sees the round, who acts in order, whose turn it is and who has acted', () => {
    const { options, session } = begin()
    expect(encounterView(session)).toBeUndefined()
    let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    // Round 2, Kael's turn: the first goblin fell and left the order, the second still here.
    const view = encounterView(done.state)!
    expect(view.round).toBe(2)
    expect(view.choosing).toBe(true)
    expect(view.fighters.map((f) => [f.name, f.side, f.acting, f.done])).toEqual([
      ['Kael', 'party', true, false],
      ['Mira', 'party', false, false],
      ['Goblin 2', 'foes', false, false],
    ])
    done = stepTrip(options, done.state, {
      type: 'action',
      id: 'strike',
      with: { foe: 'goblin-2' },
    })
    const after = encounterView(done.state)!
    expect(after.fighters.map((f) => [f.id, f.acting, f.done, f.gone])).toEqual([
      ['kael', false, true, false],
      ['mira', true, false, false],
      ['goblin-2', false, false, false],
    ])
  })

  it("foes act: a template's own table, else the system's, each aimed at a member", () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.strike], foes: table.foe-turn, ends: { present.count: 0 } }',
    )
    const s = applyResult(session, { effects: { 'present.ogre': 1 } }, {}, partyOf(options.system))
    const health = (st: typeof s, id: string) => st.members!.find((m) => m.id === id)!.values.health
    let done = stepTrip(options, s, { type: 'action', id: 'ambush' })
    // Kael and Mara strike the goblins; then the foes' turns: each goblin hears the moment
    // (a bite at Kael) and rolls the system's table (a blow at one of them); the ogre rolls
    // its own: a smash at whoever has the most health.
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    const rolled = done.entries.filter((e) => e.code === 'ORACLE_RESULT').map((e) => e.data?.table)
    expect(rolled).toEqual(['brawl/ogre-turn', 'brawl/foe-turn'])
    // 20 health between them before; the bites (-1 each, two foes left), the blow (-1), the smash (-3).
    expect(health(done.state, 'kael') + health(done.state, 'mira')).toBe(20 - 2 - 1 - 3)
    expect(done.state.encounter?.round).toBe(2)
  })

  it("the player's own rolls (`mine`): a foe's turn is the computer's, never waiting", () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.strike], foes: table.foe-turn, ends: { present.count: 0 } }',
    )
    let done = stepTrip(options, { ...session, rollWay: 'mine' }, { type: 'action', id: 'ambush' })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    expect(done.state.yours).toBeUndefined()
    expect(done.entries.map((e) => e.data?.table)).toContain('brawl/foe-turn')
  })

  it("the player's own rolls (`mine`): each says what it's for; a foe's roll in their turn is the computer's", () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.swing], foes: table.foe-turn, ends: { present.count: 0 } }',
    )
    let done = stepTrip(options, { ...session, rollWay: 'mine' }, { type: 'action', id: 'ambush' })
    done = stepTrip(options, done.state, { type: 'action', id: 'swing', with: { foe: 'goblin' } })
    // The swing is asked by its name; the goblin's guard never is.
    expect(done.state.yours).toEqual([
      expect.objectContaining({ dice: '1d6', label: 'Your swing' }),
    ])
    const asked = done.state.yours![0]!
    const rolled = stepTrip(options, done.state, { type: 'rolled', id: asked.id, total: 5 })
    expect(rolled.state.yours).toBeUndefined()
    const dice = (rolled.entries.find((e) => e.code === 'ROLLED')?.data?.rolls as RolledNode[])[0]!
      .results!
    expect(dice.map((d) => [d.label, !!d.byHand])).toEqual([
      ['Your swing', true],
      ['Its guard', false],
    ])
    // Rolling for the foes too, the guard is the player's as well.
    let all = stepTrip(options, { ...session, rollWay: 'foes' }, { type: 'action', id: 'ambush' })
    all = stepTrip(options, all.state, { type: 'action', id: 'swing', with: { foe: 'goblin' } })
    all = stepTrip(options, all.state, { type: 'rolled', id: all.state.yours![0]!.id, total: 5 })
    expect(all.state.yours).toEqual([expect.objectContaining({ label: 'Its guard' })])
  })

  it("the player's rolls: a foe's turn waits for the total the player rolled, or rolls it for them", () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.strike], foes: table.foe-turn, ends: { present.count: 0 } }',
    )
    let done = stepTrip(options, { ...session, rollWay: 'foes' }, { type: 'action', id: 'ambush' })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    // The first goblin is down; the other's turn waits (after its moment: the bite at Kael),
    // its table's roll the player's, as a check that waits.
    const check = done.state.travel.pendingChecks[0]!
    expect(done.state.yours).toEqual([
      expect.objectContaining({
        id: check.id,
        table: 'brawl/foe-turn',
        dice: '1d2',
        who: 'goblin-2',
      }),
    ])
    expect(done.state.encounter?.stage).toBe('acted')
    expect(encounterView(done.state)?.fighters.find((f) => f.acting)?.id).toBe('goblin-2')
    expect(done.entries.at(-1)).toMatchObject({
      code: 'CHECK_YOURS',
      data: { id: check.id, dice: '1d2', who: 'goblin-2' },
    })
    // Meanwhile the party's actions wait too.
    const closed = stepTrip(options, done.state, {
      type: 'action',
      id: 'strike',
      with: { foe: 'goblin-2' },
    })
    expect(closed.state).toBe(done.state)
    // The player's 1 is its blow; the round ends, and the party's turn comes again.
    const rolled = stepTrip(options, done.state, { type: 'rolled', id: check.id, total: 1 })
    const roll = rolled.entries.find((e) => e.code === 'ROLLED')
    expect(roll?.data?.rolls).toEqual([
      expect.objectContaining({ source: 'brawl/foe-turn', byHand: true }),
    ])
    expect(rolled.state.handTotal).toBeUndefined()
    expect(rolled.state.yours).toBeUndefined()
    expect(rolled.state.encounter).toMatchObject({ stage: 'acting', round: 2 })
    const kael = rolled.state.members!.find((m) => m.id === 'kael')!.values.health
    const mira = rolled.state.members!.find((m) => m.id === 'mira')!.values.health
    // The goblin standing bit Kael (-1), then its blow landed (-1); the fallen one had no turn.
    expect(kael + mira).toBe(20 - 1 - 1)
    // Rolled for them (going on from the check), it plays as the computer's roll.
    const forMe = stepTrip(options, done.state, { type: 'resolveCheck', id: check.id })
    expect(forMe.state.encounter?.round).toBe(2)
    expect(
      forMe.entries.find((e) => e.code === 'ROLLED')?.data?.rolls as { byHand?: true }[],
    ).toEqual([expect.not.objectContaining({ byHand: true })])
    // With nothing waiting, a total given does nothing.
    expect(stepTrip(options, rolled.state, { type: 'rolled', id: check.id, total: 1 }).state).toBe(
      rolled.state,
    )
    // The computer rolls everything: nothing waits.
    let auto = stepTrip(options, session, { type: 'action', id: 'ambush' })
    auto = stepTrip(options, auto.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    auto = stepTrip(options, auto.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    expect(auto.state.yours).toBeUndefined()
    expect(auto.state.encounter?.round).toBe(2)
  })

  it('whom a foe aims at, chosen before its turn (aim), read by its table and the tables it leads to', () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.strike], foes: table.aimed-turn, aim: party.members.lowest.values.health, ends: { present.count: 0 } }',
    )
    const hurt = {
      ...session,
      members: session.members!.map((m) =>
        m.id === 'kael' ? { ...m, values: { ...m.values, health: 6 } } : m,
      ),
    }
    let done = stepTrip(options, hurt, { type: 'action', id: 'ambush' })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    // The other goblin goes for the most hurt: Kael, bitten first (-1), then hit for his speed + 1.
    const turn = done.entries.find((e) => e.code === 'ENCOUNTER_TURN' && e.data?.id === 'goblin-2')
    expect(turn?.data).toMatchObject({ target: 'kael', targetName: 'Kael' })
    const health = (id: string) => done.state.members!.find((m) => m.id === id)!.values.health
    expect(health('kael')).toBe(6 - 1 - 2)
    expect(health('mira')).toBe(10)
    // Wrong forms are a problem: everyone at once can't be aimed at beforehand.
    const bad = systemOf('{ order: { by: side }, actions: [], aim: party.members.all }')
    expect(bad.problems.map((p) => p.message)).toEqual(
      expect.arrayContaining([
        'expected whom a foe aims at (party.members.random, party.members.lowest.values.health, party.fighters.spread)',
      ]),
    )
  })

  it("the party's allies: on its side, played by the system, aimed one to one (spread)", () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.strike], foes: table.aimed-turn, aim: party.fighters.spread, alliesAim: present.fighters.spread, ends: { present.fighters.count: 0 } }',
    )
    let done = stepTrip(options, session, { type: 'action', id: 'whistle' })
    // An ally is not one of those met: `present.*` leaves it out, `party.allies.*` reads it.
    const facts = tripFacts(options, done.state)
    expect(facts.present).toMatchObject({ count: 0, ids: [], fighters: { count: 0 } })
    expect(facts.party).toMatchObject({ allies: { count: 1, ids: ['hound'] } })
    expect(facts.characters).toMatchObject({ hound: { side: 'party' } })
    // Three goblins: one each for Kael, Mira and the hound, the third back on Kael.
    done = stepTrip(
      options,
      applyResult(done.state, { effects: { 'present.goblin': 3 } }, {}, partyOf(options.system)),
      {
        type: 'action',
        id: 'ambush',
      },
    )
    expect(done.state.encounter?.order).toEqual([
      'kael',
      'mira',
      'hound',
      'goblin',
      'goblin-2',
      'goblin-3',
      'goblin-4',
      'goblin-5',
    ])
    const view = encounterView(done.state)!
    expect(view.fighters.find((f) => f.id === 'hound')).toMatchObject({ side: 'party', ally: true })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    // The hound's turn played by itself, at the goblin in its own place (the third).
    const turns = done.entries.filter((e) => e.code === 'ENCOUNTER_TURN')
    expect(turns.find((e) => e.data?.id === 'hound')?.data).toMatchObject({
      ally: true,
      target: 'goblin-3',
    })
    expect(turns.find((e) => e.data?.id === 'goblin-2')?.data).toMatchObject({ target: 'mira' })
    expect(turns.find((e) => e.data?.id === 'goblin-3')?.data).toMatchObject({ target: 'hound' })
    expect(turns.find((e) => e.data?.id === 'goblin-4')?.data).toMatchObject({ target: 'kael' })
    expect(turns.find((e) => e.data?.id === 'goblin-5')?.data).toMatchObject({ target: 'mira' })
    const goblin3 = done.state.present!.find((p) => p.character.id === 'goblin-3')!
    expect(goblin3.character.values.health).toBe(8 - 2)
    // Effects reach every ally (`party.allies`), and `present.all` only those met.
    const hit = applyResult(
      done.state,
      {
        effects: { 'party.allies.values.health': -1, 'present.all.values.rage': 1 },
      },
      {},
      partyOf(options.system),
    )
    const hound = hit.present!.find((p) => p.character.id === 'hound')!
    // Bitten by its goblin (its speed + 1), then the effect's 1.
    expect(hound.character.values).toMatchObject({ health: 8 - 4 - 1, rage: 0 })
  })

  it('an ally the player plays (played), made as whoever calls it (copies)', () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.strike, actions.flee], ends: { present.count: 0 } }',
    )
    session.members![0].values.speed = 4
    let s = stepTrip(options, { ...session, acting: 'kael' }, { type: 'action', id: 'call' }).state
    const double = () => s.present!.find((p) => p.character.id === 'double')!
    expect(double()).toMatchObject({ side: 'party', played: true })
    // Kael's values, but for what the template says of its own.
    expect(double().character.values).toMatchObject({ speed: 4, health: 2 })
    expect(double().character.tags).toEqual(['double'])
    s = stepTrip(options, s, { type: 'action', id: 'ambush' }).state
    const strike = () =>
      (s = stepTrip(options, s, {
        type: 'action',
        id: 'strike',
        with: { foe: 'goblin' },
      }).state)
    strike()
    strike()
    // Its turn waits for the player, as a member's, and takes the fight's actions.
    expect(s.acting).toBe('double')
    expect(s.encounter!.stage).toBe('acting')
    expect(encounterView(s)!.choosing).toBe(true)
    expect(tripAvailability(options, s).strike).toBeUndefined()
    strike()
    expect(s.acting).not.toBe('double')
  })

  it('a field rolled for each of a list hits everyone: the party and its allies', () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.strike, actions.flee], ends: { present.count: 0 } }',
    )
    const s = stepTrip(options, session, { type: 'action', id: 'whistle' }).state
    const done = stepTrip(options, s, { type: 'action', id: 'bombed' })
    expect(done.entries.some((e) => e.text === 'Fire: Kael burns; Mira burns; Hound burns')).toBe(
      true,
    )
    // (And the moment's bite, at Kael.)
    expect(done.state.members!.map((m) => m.values.health)).toEqual([6, 7])
    expect(done.state.present!.find((p) => p.side === 'party')!.character.values.health).toBe(5)
  })

  it('an action asking whom: not asked when one of those listed came with it', () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.smite], ends: { present.count: 0 } }',
    )
    let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    const asked = stepTrip(options, done.state, { type: 'action', id: 'smite' })
    expect(asked.state.travel.waiting).toMatchObject({
      ask: 'foe',
      choices: ['goblin', 'goblin-2'],
    })
    done = stepTrip(options, done.state, { type: 'action', id: 'smite', with: { foe: 'goblin-2' } })
    expect(done.state.travel.waiting).toBeUndefined()
    const goblin = done.state.present!.find((p) => p.character.id === 'goblin-2')!
    expect(goblin.character.values.health).toBe(4)
    // One no longer here is asked for again.
    const gone = stepTrip(options, asked.state, { type: 'resume', choice: 'goblin' })
    expect(gone.state.travel.waiting).toBeUndefined()
  })

  it('a party with no characters fights only where the system says so (whole)', () => {
    const { system, registry } = systemOf(
      '{ order: { by: side }, actions: [actions.strike], foes: table.foe-turn, ends: { present.count: 0 } }',
    )
    const options = { system, world, oracle: createOracleEngine({ registry, random: seeded(1) }) }
    const { session } = startTrip({ system, location: 'a', time: 8 * 60, seed: 's' })
    const done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    // It waits for them, said once: nothing else goes on meanwhile.
    expect(fightWaits(done.state)).toBe(true)
    const said = (s: typeof session) => s.journal.filter((e) => e.code === 'ENCOUNTER_NOBODY')
    expect(said(done.state)).toHaveLength(1)
    expect(said(done.state)[0].data).toEqual({ waits: true })
    expect(tripAvailability(options, done.state)).toMatchObject({
      travel: { encounter: 'nobody' },
      strike: { encounter: 'nobody' },
    })
    const still = stepTrip(options, done.state, { type: 'action', id: 'strike' })
    expect(still.entries).toEqual([])
    const asked = stepTrip(options, done.state, { type: 'encounter', what: 'start' })
    expect(said(asked.state)).toHaveLength(1)
    // Put aside, it's gone; with somebody to fight it, it begins.
    const aside = stepTrip(options, done.state, { type: 'encounter', what: 'end' })
    expect(aside.state.encounter).toBeUndefined()
    const kael = createCharacter(system.sheet!.def, system.sheet!.id, { id: 'kael', name: 'Kael' })
    const joined = stepTrip(
      options,
      { ...done.state, members: [kael] },
      { type: 'encounter', what: 'start' },
    )
    expect(fightWaits(joined.state)).toBe(false)
    expect(joined.state.journal.some((e) => e.code === 'ENCOUNTER_STARTED')).toBe(true)
    // A system with no sheet to make any: no fight at all.
    const none = stepTrip({ ...options, system: { ...system, sheet: undefined } }, session, {
      type: 'action',
      id: 'ambush',
    })
    expect(none.state.encounter).toBeUndefined()
    expect(said(none.state)).toHaveLength(1)
    expect(done.state.journal.some((e) => e.code === 'ENCOUNTER_STARTED')).toBe(false)
    expect(done.state.party!.values.health).toBe(10)
    expect(parseEncounter({ whole: 'yes' }, []).errors).toEqual([
      'encounter.whole: expected true or false',
    ])
  })

  it('a standoff (foes here, no fight): what the system closes, or all but what it leaves', () => {
    const play = (standoff: string) => {
      const {
        options,
        session: none,
        system,
      } = begin(
        `{ order: { by: side }, actions: [actions.strike], ends: { present.count: 0 }, standoff: ${standoff} }`,
      )
      const session = applyResult(none, { effects: { 'present.goblin': 1 } }, {}, partyOf(system))
      return {
        with: tripAvailability(options, session),
        without: tripAvailability(options, none),
        take: (id: string) => stepTrip(options, session, { type: 'action', id }).entries.length,
      }
    }
    const standoff = { encounter: 'standoff' }
    const closes = play('{ closes: [actions.rest] }')
    expect(closes.with.rest).toEqual(standoff)
    expect(closes.without.rest).toBeUndefined()
    expect(closes.with.ambush).toBeUndefined()
    expect(closes.take('rest')).toBe(0)
    expect(closes.take('ambush')).toBeGreaterThan(0)
    const allows = play('{ allows: [actions.ambush] }')
    expect(allows.with.rest).toEqual(standoff)
    expect(allows.with.strike).toEqual(standoff)
    expect(allows.with.ambush).toBeUndefined()
    // Walking on isn't its to close.
    expect(allows.with.travel).toBeUndefined()
    // Its own `when` in place of "anyone who fights here".
    expect(play('{ when: { present.count: 99 }, allows: [] }').with.rest).toBeUndefined()
    expect(
      parseEncounter({ standoff: { closes: ['actions.no'], allows: [], hm: 1 } }, ['rest']).errors,
    ).toEqual([
      'encounter.standoff.hm: unknown key',
      'encounter.standoff: expected either closes or allows',
      'encounter.standoff.closes.0: the system has no action "actions.no"',
    ])
  })

  it('foes aim at a party played as a whole through its own sheet', () => {
    const { system, registry } = systemOf(
      '{ order: { by: side }, actions: [actions.strike], foes: table.foe-turn, ends: { present.count: 0 }, whole: true }',
    )
    const options = { system, world, oracle: createOracleEngine({ registry, random: seeded(1) }) }
    const { session } = startTrip({ system, location: 'a', time: 8 * 60, seed: 's' })
    const s = applyResult(session, { effects: { 'present.ogre': 1 } }, {}, partyOf(system))
    let done = stepTrip(options, s, { type: 'action', id: 'ambush' })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    // The two goblins' blows (-1 each) and the ogre's smash (-3) land on the party; the bites
    // at Kael find nobody.
    expect(done.state.party!.values.health).toBe(10 - 1 - 1 - 3)
  })

  it('a blow at everyone (party.members.all) lands on each, read and rolled for each', () => {
    const { system, registry } = systemOf(BY_SIDE)
    const sheet = system.sheet!
    const options = { system, world, oracle: createOracleEngine({ registry, random: seeded(1) }) }
    const health = (
      s: { members?: { id: string; values: Record<string, number> }[] },
      id: string,
    ) => s.members!.find((m) => m.id === id)!.values.health
    let differ = false
    for (let n = 0; n < 12; n++) {
      const members = ['kael', 'mira'].map((id) =>
        createCharacter(sheet.def, sheet.id, { id, name: id }),
      )
      const { session } = startTrip({ system, location: 'a', time: 8 * 60, seed: `s${n}`, members })
      let s = applyResult(session, { effects: { 'present.troll': 1 } }, {}, partyOf(system))
      s = stepTrip(options, s, { type: 'action', id: 'ambush' }).state
      // Both of the party strike; then the foes' turns.
      s = stepTrip(options, s, { type: 'action', id: 'strike', with: { foe: 'goblin' } }).state
      const done = stepTrip(options, s, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
      const sweeps = done.entries.filter(
        (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'brawl/troll-turn',
      )
      // One line for each of them, each with its own roll.
      expect(sweeps.map((e) => (e.data?.value as { target: string }).target)).toEqual([
        'kael',
        'mira',
      ])
      const lost = 10 - health(done.state, 'mira')
      // 1d4 and the target's own speed (1).
      expect(lost).toBeGreaterThanOrEqual(2)
      expect(lost).toBeLessThanOrEqual(5)
      // Kael was bitten too, on each foe's turn (the troll's and the goblin left standing).
      const kael = 10 - 2 - health(done.state, 'kael')
      expect(kael).toBeGreaterThanOrEqual(2)
      if (kael !== lost) differ = true
    }
    expect(differ).toBe(true)
  })

  it('an action on a moment for each member (for: party.members): each of them acting in turn', () => {
    const { options, session } = begin()
    let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    // Kael flees on his turn: the fight ends, and each of them catches their breath.
    done = stepTrip(options, done.state, { type: 'action', id: 'flee' })
    expect(done.state.encounter).toBeUndefined()
    expect(done.state.members!.map((m) => [m.id, m.values.speed])).toEqual([
      ['kael', 2],
      ['mira', 2],
    ])
    expect(done.state.dueForEach).toBeUndefined()
  })

  it('by participant: each one by the value it rolls, highest first', () => {
    const { options, session } = begin(
      "{ order: { by: participant, value: '{{acting.values.speed}}' }, actions: [actions.strike] }",
    )
    const done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    // The goblins are faster: they bite before Kael's first turn.
    expect(done.state.encounter?.order).toEqual(['goblin', 'goblin-2', 'kael', 'mira'])
    expect(codes(done.entries)).toEqual([
      'ENCOUNTER_STARTED',
      'ENCOUNTER_ROUND',
      'turn goblin',
      'turn goblin-2',
      'turn kael',
    ])
    expect(done.state.members!.find((m) => m.id === 'kael')!.values.health).toBe(8)
  })

  it('by participant, read again each round: after its moment, what it asked answered', () => {
    const order = (each: string) => {
      const { options, session } = begin(
        `{ order: { by: participant, value: '{{acting.values.speed}}'${each} }, actions: [actions.strike] }`,
      )
      const rules = options.system.rules
      // As each round begins, the player says how Kael goes into it: fast, he goes first.
      rules.actions = {
        ...rules.actions,
        pace: {
          on: 'encounter.round',
          params: { pace: { choices: ['fast', 'slow'] } },
          do: [
            { ask: 'params.pace' },
            { when: { 'params.pace': 'fast' }, effects: { 'characters.kael.values.speed': '=9' } },
          ],
        },
      }
      let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
      expect(done.state.travel.waiting?.ask).toBe('pace')
      done = stepTrip(options, done.state, { type: 'resume', choice: 'fast' })
      return done.state.encounter
    }
    // Read once, before the round's moment: the goblins are faster.
    expect(order('')?.order).toEqual(['goblin', 'goblin-2', 'kael', 'mira'])
    // Read again: Kael, made fast as the round began, goes first, his turn waiting.
    expect(order(', each: round')).toMatchObject({
      order: ['kael', 'goblin', 'goblin-2', 'mira'],
      turn: 0,
      stage: 'acting',
    })
    const bad = systemOf(
      "{ order: { by: participant, value: '{{1d6}}', each: turn, often: 2 }, actions: [actions.strike] }",
    )
    expect(bad.problems.map((p) => p.message)).toEqual(
      expect.arrayContaining(['expected round (the order read again each round)', 'unknown key']),
    )
  })

  it("encounter.start's actions may say which side goes first", () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.strike], ends: { present.count: 0 } }',
    )
    const rules = options.system.rules
    rules.actions = {
      ...rules.actions,
      surprise: { on: 'encounter.start', do: [{ effects: { 'encounter.first': 'foes' } }] },
    }
    const done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    expect(done.state.encounter?.order).toEqual(['goblin', 'goblin-2', 'kael', 'mira'])
  })

  it('by participant, the side said first goes whole before the other, each as it rolled', () => {
    const { options, session } = begin(
      "{ order: { by: participant, value: '{{acting.values.speed}}' }, actions: [actions.strike] }",
    )
    const rules = options.system.rules
    rules.actions = {
      ...rules.actions,
      warned: { on: 'encounter.start', do: [{ effects: { 'encounter.first': 'party' } }] },
    }
    const done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    // The goblins are faster, but the party was warned.
    expect(done.state.encounter?.order).toEqual(['kael', 'mira', 'goblin', 'goblin-2'])
  })

  it('conditions given for a while: counted down by rounds or by its own turns, gone with the fight', () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.daze, actions.strike, actions.flee] }',
    )
    const goblin = (st: typeof session) =>
      st.present!.find((p) => p.character.id === 'goblin')!.character.conditions
    let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    // Kael's turn (round 1): two rounds dazed, braced until its next turn.
    done = stepTrip(options, done.state, { type: 'action', id: 'daze', with: { foe: 'goblin' } })
    expect(goblin(done.state)).toMatchObject({ dazed: { left: 2 }, braced: { left: 1 } })
    // Mira's turn; then the goblins': braced is gone at the goblin's own turn, and round 2
    // begins with one round of dazed left.
    done = stepTrip(options, done.state, {
      type: 'action',
      id: 'strike',
      with: { foe: 'goblin-2' },
    })
    expect(done.state.encounter?.round).toBe(2)
    expect(goblin(done.state)).toEqual({ dazed: { since: 480, left: 1 } })
    expect(
      done.entries.some((e) => e.code === 'CHANGED' && JSON.stringify(e).includes('braced')),
    ).toBe(true)
    // Round 3: gone.
    done = stepTrip(options, done.state, { type: 'action', id: 'daze', with: { foe: 'goblin-2' } })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    expect(done.state.encounter?.round).toBe(3)
    expect(goblin(done.state).dazed).toBeUndefined()
    // The fight over, whatever was given for a while is gone (goblin-2's last round).
    const second = (st: typeof session) =>
      st.present!.find((p) => p.character.id === 'goblin-2')?.character.conditions
    expect(second(done.state)?.dazed).toEqual({ since: 480, left: 1 })
    done = stepTrip(options, done.state, { type: 'action', id: 'flee' })
    expect(done.state.encounter).toBeUndefined()
    expect(second(done.state)?.dazed).toBeUndefined()
  })

  it('a turn is lost while the system says so, its moment still said, and counted down after', () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.daze, actions.strike, actions.flee], skip: { acting.conditions: braced } }',
    )
    let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    // Kael braces the goblin until its next turn: that turn is lost.
    done = stepTrip(options, done.state, { type: 'action', id: 'daze', with: { foe: 'goblin' } })
    done = stepTrip(options, done.state, {
      type: 'action',
      id: 'strike',
      with: { foe: 'goblin-2' },
    })
    const skipped = done.entries.filter((e) => e.code === 'ENCOUNTER_SKIPPED')
    expect(skipped.map((e) => e.data?.id)).toEqual(['goblin'])
    // Its moment still came: the goblins bite Kael on each of their turns, the lost one too.
    expect(done.state.members!.find((m) => m.id === 'kael')!.values.health).toBe(8)
    // Braced was counted down at that turn, after it was read: gone.
    const goblin = done.state.present!.find((p) => p.character.id === 'goblin')!.character
    expect(goblin.conditions.braced).toBeUndefined()
    // Back to Kael, round 2.
    expect(done.state.encounter).toMatchObject({ round: 2, stage: 'acting' })
    expect(systemOf('{ actions: [actions.strike], skip: { not: 1 } }').problems.length).toBe(1)
  })

  it('several turns a round: each one as many times in a row as its turns say', () => {
    const { options, session } = begin(
      "{ order: { by: side }, actions: [actions.strike, actions.flee], turns: '{{acting.values.speed}}' }",
    )
    // Members' speed 1, the goblins' 3.
    let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    const order = done.state.encounter!.order
    expect(order).toEqual([
      'kael',
      'mira',
      ...Array(3).fill('goblin'),
      ...Array(3).fill('goblin-2'),
    ])
    expect(encounterView(done.state)!.fighters).toHaveLength(8)
    // Kael and Mira strike; the goblins then take their three turns each (the bite on each).
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    const turns = done.entries.filter((e) => e.code === 'ENCOUNTER_TURN').map((e) => e.data?.id)
    expect(turns.filter((id) => id === 'goblin-2')).toHaveLength(3)
    expect(done.state.members!.find((m) => m.id === 'kael')!.values.health).toBe(10 - 3)
    // The goblin felled, round 2's order keeps the rest, with their turns again.
    expect(done.state.encounter!.order).toEqual(['kael', 'mira', ...Array(3).fill('goblin-2')])
    expect(parseEncounter({ actions: [], turns: [2] }, []).errors).toEqual([
      "encounter.turns: expected how many turns each one takes ('{{1 + acting.values.extra}}')",
    ])
  })

  it("effects on a copy's values are checked against the bestiary's sheets too", () => {
    const { problems } = systemOf(BY_SIDE)
    const messages = problems.map((p) => p.message).filter((m) => m.includes('rage'))
    // `rage` is only on the foes' sheet: a copy's (by brackets, by its id, the one acting)
    // is known, since any of them may be one of those present.
    expect(messages).toEqual([])
    // A value nobody's sheet has is still a problem.
    expect(problems.map((p) => p.message)).toContain(
      'Effect on "acting.values.fury", which the members\' sheet doesn\'t declare',
    )
  })

  it('another turn given by an effect comes right after the one going on, once', () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.strike, actions.press, actions.goad], ends: { present.count: 0 } }',
    )
    let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    done = stepTrip(options, done.state, { type: 'action', id: 'press' })
    // Kael's again, then Mira's.
    expect(codes(done.entries).filter((c) => c.startsWith('turn'))).toEqual(['turn kael'])
    // A foe goaded: its turn comes at once, and again in its place.
    done = stepTrip(options, done.state, {
      type: 'action',
      id: 'goad',
      with: { foe: 'goblin-2' },
    })
    expect(codes(done.entries).filter((c) => c.startsWith('turn'))).toEqual([
      'turn goblin-2',
      'turn mira',
    ])
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    expect(codes(done.entries).filter((c) => c.startsWith('turn'))).toEqual([
      'turn goblin',
      'turn goblin-2',
      'turn kael',
    ])
    // The next round, one each again.
    expect(done.state.encounter?.order).toEqual(['kael', 'mira', 'goblin', 'goblin-2'])
    // Out of a fight, or for nobody in it, nothing.
    expect(stepTrip(options, session, { type: 'action', id: 'press' }).state.encounter).toBe(
      undefined,
    )
  })

  it('a table rolled may start a fight and say which side goes first', () => {
    const { options, session } = begin()
    const rules = options.system.rules
    rules.actions = { ...rules.actions, lurk: { do: [{ roll: 'table.lurk' }] } }
    const done = stepTrip(options, session, { type: 'action', id: 'lurk' })
    expect(done.state.encounter?.first).toBe('foes')
    expect(done.state.encounter?.order).toEqual(['goblin', 'goblin-2', 'kael', 'mira'])
  })

  it('reads the highest and the lowest of a value among those present and the members', () => {
    const { options, session } = begin()
    let s = applyResult(session, { effects: { 'present.goblin': 2 } }, {}, partyOf(options.system))
    s = applyResult(
      s,
      { effects: { 'characters.goblin-2.values.speed': 2, 'characters.mira.values.speed': 4 } },
      {},
      partyOf(options.system),
    )
    const facts = tripFacts(options, s) as {
      present: {
        highest: { values: Record<string, number> }
        lowest: { values: Record<string, number> }
      }
      party: {
        highest: { values: Record<string, number> }
        lowest: { values: Record<string, number> }
      }
    }
    expect(facts.present.highest.values.speed).toBe(5)
    expect(facts.present.lowest.values.speed).toBe(3)
    expect(facts.party.highest.values.speed).toBe(5)
    expect(facts.party.lowest.values.speed).toBe(1)
  })
})

describe("things present that don't fight", () => {
  it('a chest is here, read and counted, but no side of a fight; the fight ends with no fighter left', () => {
    const { options, session } = begin(
      '{ order: { by: side }, actions: [actions.strike, actions.flee], ends: { present.fighters.count: 0 } }',
    )
    let done = stepTrip(options, session, { type: 'action', id: 'guarded' })
    expect(done.state.present!.map((p) => [p.character.id, p.fights])).toEqual([
      ['chest', false],
      ['goblin', undefined],
    ])
    expect(done.state.encounter!.order).toEqual(['kael', 'mira', 'goblin'])
    expect(tripFacts(options, done.state).present).toMatchObject({
      count: 2,
      ids: ['chest', 'goblin'],
      fighters: { count: 1, ids: ['goblin'] },
      chest: { count: 1 },
    })
    expect(encounterView(done.state)!.fighters.map((f) => f.id)).toEqual(['kael', 'mira', 'goblin'])
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    // The goblin down, the chest still here: the fight is over.
    expect(done.state.encounter).toBeUndefined()
    expect(done.state.present!.map((p) => p.character.id)).toEqual(['chest'])
    expect(tripFacts(options, done.state).present).toMatchObject({
      count: 1,
      fighters: { count: 0, ids: [] },
    })
  })
})

describe('moments of play (beats)', () => {
  it('a step is one moment, each turn of a fight played on in it another, its round with the first', () => {
    const { options, session } = begin()
    let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    // The ambush and the fight it starts; then the first round, with Kael's turn.
    expect(beatsOf(done.entries).map((b) => codes(b.entries))).toEqual([
      ['ENCOUNTER_STARTED'],
      ['ENCOUNTER_ROUND', 'turn kael'],
    ])
    done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
    done = stepTrip(options, done.state, {
      type: 'action',
      id: 'strike',
      with: { foe: 'goblin-2' },
    })
    // Mira's blow, each goblin's turn, then round 2 with Kael's turn.
    const told = beatsOf(done.entries)
    expect(told.map((b) => codes(b.entries))).toEqual([
      [],
      ['turn goblin'],
      ['turn goblin-2'],
      ['ENCOUNTER_ROUND', 'turn kael'],
    ])
    // The state's own lines, each marked with its moment's first line.
    expect(done.entries.every((e) => done.state.journal.includes(e))).toBe(true)
    expect(told[1]!.entries.every((e) => e.beat === Number(told[1]!.id.slice(1)))).toBe(true)
    // The whole journal reads the same; a note written by hand is a moment of its own.
    const all = beatsOf([
      ...done.state.journal,
      { id: 'j999', time: 0, at: '', source: 'user', code: 'NOTE' },
    ])
    expect(all.at(-1)!.entries.map((e) => e.code)).toEqual(['NOTE'])
    expect(all.at(-2)!.id).toBe(told.at(-1)!.id)
  })

  it('important moments: a fight starting, a condition gained; a result says so or not', () => {
    const { options, session } = begin()
    const done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    const first = beatsOf(done.entries)[0]!
    expect(notableLines(first.entries).map((e) => e.code)).toEqual(['ENCOUNTER_STARTED'])
    const line = (code: string, data: Record<string, unknown>) => ({
      id: 'j1',
      code,
      source: 'travel',
      data,
    })
    expect(
      notableLines([line('CHANGED', { path: 'characters.kael.conditions.down', from: 0, to: 1 })]),
    ).toHaveLength(1)
    expect(
      notableLines([line('CHANGED', { path: 'characters.kael.conditions.down', from: 1, to: 0 })]),
    ).toHaveLength(0)
    expect(notableLines([line('ORACLE_RESULT', { value: { notable: true } })])).toHaveLength(1)
    expect(
      notableLines([line('ORACLE_RESULT', { value: {} }), line('CHECK_PAUSED', {})]),
    ).toHaveLength(1)
    // What a result that isn't important sets off isn't either, up to the next result.
    expect(
      notableLines([
        line('ORACLE_RESULT', { value: { notable: false } }),
        line('CHECK_PAUSED', {}),
        line('ORACLE_RESULT', { value: {} }),
        line('CLOCK_FILLED', {}),
      ]).map((e) => e.code),
    ).toEqual(['CLOCK_FILLED'])
  })
})

describe('the foes’ turns one at a time', () => {
  it('a turn waits for Next before a foe’s, so each is read; a turn of the party’s needs none', () => {
    const { options, session } = begin()
    const paced = { ...session, foesAtOnce: undefined }
    let done = stepTrip(options, paced, { type: 'action', id: 'ambush' })
    const strike = (foe: string) =>
      (done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe } }))
    strike('goblin')
    strike('goblin-2')
    // The party's last turn is read before the foes act: the fight waits, the first goblin next.
    expect(done.state.encounter?.stage).toBe('shown')
    expect(encounterView(done.state)).toMatchObject({ next: 'goblin', choosing: false })
    expect(codes(done.entries).filter((c) => c.startsWith('turn'))).toEqual([])
    done = stepTrip(options, done.state, { type: 'encounter', what: 'next' })
    // The first goblin's turn, read: the fight waits, the second goblin up next.
    expect(codes(done.entries)).toEqual(['turn goblin'])
    expect(done.state.encounter?.stage).toBe('shown')
    expect(encounterView(done.state)).toMatchObject({ next: 'goblin-2', choosing: false })
    expect(encounterView(done.state)!.fighters[2]).toMatchObject({ id: 'goblin', done: true })
    // Nothing else goes on meanwhile.
    expect(
      stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe: 'goblin' } })
        .state,
    ).toBe(done.state)
    // Next: the second goblin's turn, then round 2 and Kael's, which waits by itself.
    done = stepTrip(options, done.state, { type: 'encounter', what: 'next' })
    expect(codes(done.entries)).toEqual(['turn goblin-2', 'ENCOUNTER_ROUND', 'turn kael'])
    expect(done.state.encounter?.stage).toBe('acting')
    // Next when nothing waits for it does nothing.
    expect(stepTrip(options, done.state, { type: 'encounter', what: 'next' }).state).toBe(
      done.state,
    )
    // Skipping pauses plays them at once too.
    const skipping = stepTrip(
      options,
      { ...paced, skipPauses: true },
      { type: 'action', id: 'ambush' },
    )
    let s = skipping.state
    for (const foe of ['goblin', 'goblin-2'])
      s = stepTrip(options, s, { type: 'action', id: 'strike', with: { foe } }).state
    expect(s.encounter?.stage).toBe('acting')
  })
})

describe('one who left', () => {
  it('is still named as it was, never by its id', () => {
    const s = {
      journal: [
        {
          id: 'j1',
          at: '',
          time: 0,
          source: 'travel',
          code: 'PRESENT_LEFT',
          data: { id: 'grey-wolf-2', name: 'Grey wolf 2' },
        },
      ],
    } as unknown as SessionState
    expect(participantName(s, 'grey-wolf-2')).toBe('Grey wolf 2')
    expect(participantName(s, 'nobody')).toBe('nobody')
  })
})

describe('a fight in no turns (order.by: none)', () => {
  const NONE =
    '{ order: { by: none }, actions: [actions.strike, actions.flee], ends: { present.count: 0 }, position: [{ condition: hidden, tone: good }, drowsy] }'

  it('is declared with its positions, conditions of the sheet; what turns alone have is refused', () => {
    const { system, problems } = systemOf(NONE)
    expect(problems.filter((p) => p.severity === 'error')).toEqual([])
    expect(system.encounter).toMatchObject({
      order: { by: 'none' },
      position: [{ condition: 'hidden', tone: 'good' }, { condition: 'drowsy' }],
    })
    const bad = systemOf(
      '{ order: { by: none, first: party }, actions: [actions.strike], minutes: 1, position: [{ condition: asleep, tone: pink }] }',
    )
    expect(bad.problems.map((p) => p.message)).toEqual(
      expect.arrayContaining([
        'a fight in no turns has no first',
        'a fight in no turns (order.by: none) has no minutes',
        'expected good, warning, danger or accent',
      ]),
    )
    const unknown = systemOf(
      '{ order: { by: none }, actions: [actions.strike], position: [asleep] }',
    )
    expect(unknown.problems.map((p) => p.message)).toContain('the sheet has no condition "asleep"')
  })

  it('no rounds nor turns: the party chooses whenever, as whoever acts, until it ends by itself', () => {
    const { options, session } = begin(NONE)
    let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    expect(codes(done.entries)).toEqual(['ENCOUNTER_STARTED'])
    expect(done.state.encounter).toMatchObject({
      stage: 'acting',
      turnless: true,
      order: ['kael', 'mira', 'goblin', 'goblin-2'],
    })
    // No turn to read: conditions see the fight, not whose turn.
    expect(tripFacts(options, done.state).encounter).toEqual({
      scene: 'fight',
      round: 1,
      order: ['kael', 'mira', 'goblin', 'goblin-2'],
    })
    const view = encounterView(done.state)!
    expect(view).toMatchObject({ turnless: true, choosing: true })
    expect(view.fighters.filter((f) => f.acting).map((f) => f.id)).toEqual(['kael'])
    // Only travelling waits: anything else a move is stays open.
    const open = tripAvailability(options, done.state)
    expect(open.travel).toEqual({ encounter: 'fight' })
    expect(open.rest).toBeUndefined()
    const start = done.state.travel.time
    // Kael strikes twice in a row, no foe's turn between: the goblins never act by themselves.
    const strike = (foe: string) =>
      (done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe } }))
    strike('goblin')
    expect(codes(done.entries)).toEqual([])
    strike('goblin')
    expect(done.state.encounter).toMatchObject({ stage: 'acting' })
    expect(done.state.members!.every((m) => m.values.health === 10)).toBe(true)
    expect(done.state.acting).toBeUndefined()
    // Mira acts when the player says so.
    done = { ...done, state: { ...done.state, acting: 'mira' } }
    expect(
      encounterView(done.state)!
        .fighters.filter((f) => f.acting)
        .map((f) => f.id),
    ).toEqual(['mira'])
    strike('goblin-2')
    strike('goblin-2')
    expect(codes(done.entries)).toEqual(['ENCOUNTER_ENDED'])
    expect(done.entries.find((e) => e.code === 'ENCOUNTER_ENDED')!.data).toEqual({ rounds: 0 })
    expect(done.state.encounter).toBeUndefined()
    expect(done.state.travel.time).toBe(start)
  })

  it('anything done may end it, not only its own actions', () => {
    const { options, session } = begin(
      '{ order: { by: none }, actions: [actions.strike], ends: { characters.kael.values.speed: { gte: 2 } } }',
    )
    let done = stepTrip(options, session, { type: 'action', id: 'ambush' })
    expect(done.state.encounter?.stage).toBe('acting')
    const before = done.state.travel.time
    done = stepTrip(options, done.state, { type: 'action', id: 'rest' })
    expect(done.state.travel.time).toBe(before + 60)
    expect(done.state.encounter?.stage).toBe('acting')
    // What moves the trip on waits for the fight's end.
    expect(stepTrip(options, done.state, { type: 'action', id: 'march' }).state).toBe(done.state)
    const fast = {
      ...done.state,
      members: done.state.members!.map((m) => ({ ...m, values: { ...m.values, speed: 2 } })),
    }
    done = stepTrip(options, fast, { type: 'action', id: 'rest' })
    expect(codes(done.entries)).toEqual(['ENCOUNTER_ENDED'])
  })
})

describe('someone new met as whom a step asks (meet:)', () => {
  const NONE =
    '{ order: { by: none }, actions: [actions.strike], ends: { present.fighters.count: 0 } }'

  it('is asked with nobody here; the one brought is here, the answer, and the action goes on', () => {
    const { system, options, session } = begin(NONE)
    // Nobody here: the action is still open, and its question waits for whom.
    expect(tripAvailability(options, session).face).toBeUndefined()
    let done = stepTrip(options, session, { type: 'action', id: 'face' })
    expect(done.state.travel.waiting).toMatchObject({ ask: 'foe', choices: [], meet: true })
    // Made from a template first, to be named and changed, then brought.
    const draft = meetDraft(done.state, partyOf(system), 'ogre', 'seed')!
    expect(draft).toMatchObject({ id: 'ogre', name: 'Ogre', template: { id: 'ogre' } })
    done = stepTrip(options, done.state, {
      type: 'met',
      character: { ...draft, name: 'Grub', values: { ...draft.values, health: 20 } },
    })
    expect(done.state.travel.waiting).toBeUndefined()
    expect(done.entries.map((e) => e.code)).toEqual(
      expect.arrayContaining(['PRESENT_CAME', 'ENCOUNTER_STARTED']),
    )
    expect(done.entries[0]).toMatchObject({ code: 'PRESENT_CAME', data: { names: ['Grub'] } })
    const grub = done.state.present!.find((p) => p.character.id === 'ogre')!
    expect(grub.character).toMatchObject({ name: 'Grub', values: { health: 20, rage: 1 } })
    expect(done.state.encounter).toMatchObject({ turnless: true, order: ['kael', 'mira', 'ogre'] })
    // One already here is still offered, never taken for the player: someone new may come.
    const again = stepTrip(
      options,
      { ...done.state, encounter: undefined },
      {
        type: 'action',
        id: 'face',
      },
    )
    expect(again.state.travel.waiting).toMatchObject({ choices: ['ogre'], meet: true })
    // A second one, while the fight goes on: at its table at once, with no question asked.
    const second = meetDraft(done.state, partyOf(system), 'ogre', 'seed-2')!
    expect(second.id).toBe('ogre-2')
    done = stepTrip(options, done.state, { type: 'met', character: second })
    expect(done.state.encounter?.order).toEqual(['kael', 'mira', 'ogre', 'ogre-2'])
    expect(done.entries.map((e) => e.code)).toEqual(['PRESENT_CAME'])
  })

  it('goes with from: present.… only, choosing one', () => {
    const { problems } = systemOf(BY_SIDE)
    expect(problems.filter((p) => p.severity === 'error')).toEqual([])
    const bad = loadPacks([
      ...pack(BY_SIDE).slice(0, 2),
      {
        path: 'brawl/rules.yaml',
        content: `kind: travel-rules
travel: { hoursPerDay: 8 }
actions:
  pick:
    params: { what: { choices: [a, b], meet: true } }
    do: [{ ask: params.what }]
`,
      },
    ])
    const { problems: wrong } = travelSystems(bad.registry)
    expect(wrong.map((p) => p.message)).toContain(
      'meet: goes with from: present.… (whom), choosing one',
    )
  })
})

describe('the fight’s tracks (encounter.tracks)', () => {
  it('is declared by which cards, the field drawn and those said beside it; what’s wrong is said', () => {
    const { rules, errors } = parseEncounter(
      {
        order: { by: 'none' },
        tracks: { where: { 'item.tags': 'goal' }, main: 'progress', glance: ['rank'] },
      },
      [],
    )
    expect(errors).toEqual([])
    expect(rules?.tracks).toEqual({
      where: { 'item.tags': 'goal' },
      main: 'progress',
      glance: ['rank'],
    })
    expect(parseEncounter({ tracks: { main: 2, glance: 'rank', hm: 1 } }, []).errors).toEqual([
      'encounter.tracks.hm: unknown key',
      'encounter.tracks.where: expected which cards (item.tags: objective)',
      'encounter.tracks.main: expected the field drawn as the track (progress)',
      'encounter.tracks.glance: expected a list of fields said beside it (rank)',
    ])
  })

  it('finds the party’s cards that are tracks, each on whom it’s about while that one is here', () => {
    const { sheet } = parseSheet({
      kind: 'sheet',
      id: 'hero',
      items: { fields: { progress: { max: 40, display: 'ticks' }, rank: {} } },
    })
    const goal = (key: string) => ({
      key,
      id: 'goal',
      count: 1,
      tags: ['goal'],
      fields: { progress: 0, rank: 2 },
    })
    let kael = createCharacter(sheet!, 'hero', {
      id: 'kael',
      items: [goal('goal'), goal('goal-2'), { key: 'rope', id: 'rope', count: 1, fields: {} }],
    })
    // Whom a card is about: written by an effect, its variables read as text.
    kael = applyCharacter(
      sheet!,
      kael,
      { type: 'change', effects: { 'items.goal.about': '{{foe}}' } },
      { context: { foe: 'raider' } },
    ).state
    expect(kael.items!.find((i) => i.key === 'goal')!.about).toBe('raider')
    const raider = createCharacter(sheet!, 'hero', { id: 'raider' })
    const s = {
      members: [kael],
      present: [{ at: '0', character: raider }],
    } as unknown as SessionState
    const rules = parseEncounter(
      { order: { by: 'none' }, tracks: { where: { 'item.tags': 'goal' }, main: 'progress' } },
      [],
    ).rules
    expect(sceneTracks(s, rules, () => sheet)).toEqual([
      { holder: 'kael', key: 'goal', on: 'raider' },
      { holder: 'kael', key: 'goal-2' },
    ])
    // Gone, its card is one of its own; with no tracks declared, none.
    expect(sceneTracks({ ...s, present: [] }, rules, () => sheet)).toEqual([
      { holder: 'kael', key: 'goal' },
      { holder: 'kael', key: 'goal-2' },
    ])
    expect(sceneTracks(s, { ...rules!, tracks: undefined }, () => sheet)).toEqual([])
    // Cleared: about nobody.
    kael = applyCharacter(sheet!, kael, {
      type: 'change',
      effects: { 'items.goal.about': '' },
    }).state
    expect(kael.items!.find((i) => i.key === 'goal')!.about).toBeUndefined()
  })
})

describe('other kinds of scene (scenes:)', () => {
  /**
   * The brawl with a chase besides its fight: the party's dash or hide on their turns, each
   * foe closing in on its own (the chase's table, not the ogre's smash); over when no foe is
   * left. Escaping is heard at the chase's own end, the fight's breather isn't.
   */
  const CHASE = `
  chase:
    name: A chase
    order: { by: side }
    actions: [actions.dash, actions.hide]
    foes: table.close-in
    ends: { present.count: 0 }`
  const RULES = `
  run-off: { do: [{ effects: { present.ogre: 1, encounter: chase } }] }
  dash: { do: [{ effects: { present.ogre: '=0' } }] }
  hide: { do: [] }
  escaped:
    on: encounter.chase.end
    do: [{ effects: { characters.mira.values.speed: 1 } }]
  wander: { do: [{ roll: table.lost }] }
`
  const TABLE = `---
kind: table
id: close-in
roll: 1d1
entries:
  - { range: 1, result: It closes in, effects: { characters.kael.values.speed: -1 } }
---
kind: table
id: lost
roll: 1d1
entries:
  - { range: 1, result: Lost, effects: { encounter: dance } }
---
kind: travel-rules`
  const files = (scenes: string) =>
    pack(BY_SIDE).map((f) => ({
      ...f,
      content: f.content
        .replace(/encounter: (.*)\n$/, `encounter: $1\nscenes:${scenes}\n`)
        .replace('---\nkind: travel-rules', TABLE)
        .replace('actions:\n  march:', `actions:${RULES}  march:`),
    }))
  function chasing() {
    const { registry } = loadPacks(files(CHASE))
    const { systems, problems } = travelSystems(registry)
    const system = systems.find((s) => s.id === 'brawl')!
    const members = ['kael', 'mira'].map((id) =>
      createCharacter(system.sheet!.def, system.sheet!.id, { id, name: id }),
    )
    const { session } = startTrip({ system, location: 'a', time: 8 * 60, seed: 's', members })
    const options = { system, world, oracle: createOracleEngine({ registry, random: seeded(1) }) }
    return { system, problems, options, session }
  }
  const speed = (s: SessionState, id: string) => s.members!.find((m) => m.id === id)!.values.speed

  it('a system declares them by id, each as its fight with a name; what is wrong is said', () => {
    const { system, problems } = chasing()
    expect(problems.filter((p) => p.severity === 'error')).toEqual([])
    expect(system.scenes?.chase).toMatchObject({
      name: 'A chase',
      order: { by: 'side' },
      actions: ['dash', 'hide'],
      foes: 'table.close-in',
    })
    // Starting one it doesn't declare is said.
    expect(problems.map((p) => p.message)).toContain(
      'Effect on "encounter": expected start or end or chase',
    )
    const bad = parseScenes(
      {
        fight: { order: { by: 'none' } },
        hunt: { name: 3, standoff: { closes: [] }, order: { by: 'chance' } },
      },
      [],
    )
    expect(bad.errors).toEqual([
      'scenes.fight: a scene can\'t be called "fight" (fight, start, end, round, turn, first, next, scene are taken: the fight is `encounter:`)',
      "scenes.hunt.standoff: a standoff is the fight's (encounter.standoff)",
      'scenes.hunt.name: expected a text',
      'scenes.hunt.order.by: expected side, participant or none',
    ])
  })

  it('an effect starts it by its id: its own actions, its foes’ table, its own moments', () => {
    const { options, session } = chasing()
    let done = stepTrip(options, session, { type: 'action', id: 'run-off' })
    const started = done.entries.find((e) => e.code === 'ENCOUNTER_STARTED')
    expect(started?.data).toEqual({ scene: 'chase' })
    expect(done.state.encounter).toMatchObject({ scene: 'chase', stage: 'acting', round: 1 })
    expect(tripFacts(options, done.state).encounter).toMatchObject({ scene: 'chase', turn: 'kael' })
    // Only the chase's actions are open on a turn: not the fight's.
    const open = tripAvailability(options, done.state)
    expect(open.strike).toEqual({ encounter: 'fight' })
    expect(open.dash).toBeUndefined()
    expect(open.travel).toEqual({ encounter: 'fight' })
    // Both hide; the ogre closes in by the chase's table, not by its own smash.
    done = stepTrip(options, done.state, { type: 'action', id: 'hide' })
    done = stepTrip(options, done.state, { type: 'action', id: 'hide' })
    expect(speed(done.state, 'kael')).toBe(0)
    expect(done.state.members!.map((m) => m.values.health)).toEqual([10, 10])
    // Kael dashes off: no foe left, the chase is over; its end is heard, the fight's isn't.
    done = stepTrip(options, done.state, { type: 'action', id: 'dash' })
    expect(done.state.encounter).toBeUndefined()
    expect(done.entries.find((e) => e.code === 'ENCOUNTER_ENDED')?.data).toEqual({
      rounds: 2,
      scene: 'chase',
    })
    expect(speed(done.state, 'mira')).toBe(2)
    expect(speed(done.state, 'kael')).toBe(0)
  })

  it('one the system doesn’t declare is no scene', () => {
    const { options, session } = chasing()
    const done = stepTrip(options, session, { type: 'action', id: 'wander' })
    expect(done.state.encounter).toBeUndefined()
  })
})
