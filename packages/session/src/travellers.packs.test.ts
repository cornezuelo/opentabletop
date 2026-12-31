import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import { plainText } from '@open-tabletop/styled-text'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import { corePack, greyMarchesPack } from './core.testing'
import { applyResult, type JournalEntry, type SessionState } from './index'
import { newMember } from './party'
import { alliedFightersHere, alliesHere, fightersHere, metHere } from './present'
import { chooseTarget } from './target'
import {
  partyOf,
  startTrip,
  stepTrip,
  travelSystems,
  tripAvailability,
  tripFacts,
  type TripAction,
} from './trip'

/*
 * Somebody met on the road in the Grey Marches (backlog, 2026-12-30: "shouldn't there be
 * something to do with them?"): each thing they may want makes them (_Wants_) and has an
 * action of its own, and anybody who means no harm may be talked to. Those taken along go
 * with the Company without fighting.
 */
const { registry } = loadPacks([...corePack(), ...greyMarchesPack()])
const { systems } = travelSystems(registry)
const marches = systems.find((s) => s.id === 'grey-marches')!
const rules = partyOf(marches)

/** What these tests read of a trip's facts. */
interface Facts extends Record<string, unknown> {
  place: Record<string, unknown>
  present: { conditions: string[] }
  party: {
    conditions: string[]
    items: Record<string, { count: number }>
    allies: Record<string, unknown>
    fighters: { ids: string[] }
  }
}

const TAGS: Record<string, string[]> = { fort: ['garrison'], shrine: ['shrine'], inn: ['inn'] }
/** A quiet road from `a`: a field, a fort, a shrine and an inn, each a cell away. */
const road: TravelWorld = {
  km: () => 1,
  place: (id) => ({ terrain: 'plains', danger: 0, tags: TAGS[id] ?? [] }),
  neighbors: (id) => (id === 'a' ? ['b', 'fort', 'shrine', 'inn'] : ['a']),
  distance: () => 1,
  connections: () => ['road'],
}

/** A trip at `a`, by day, with Kael acting (Charisma 1, Pathfinding 3). */
function trip(seed = 1, effects: Record<string, unknown> = {}) {
  const options = {
    system: marches,
    world: road,
    oracle: createOracleEngine({ registry, random: seeded(seed) }),
  }
  const members = [
    newMember(
      rules,
      { id: 'kael', name: 'Kael', values: { charisma: 1, pathfinding: 3 } },
      { kit: [] },
    ),
  ]
  const { session } = startTrip({
    system: marches,
    location: 'a',
    members,
    seed: `s${seed}`,
    time: 9 * 60,
    season: 'summer',
  })
  let s: SessionState = applyResult({ ...session, acting: 'kael' }, { effects }, {}, rules)
  const entries: JournalEntry[] = []
  const act = (action: TripAction) => {
    const done = stepTrip(options, s, action)
    s = done.state
    entries.push(...done.entries)
  }
  /** What a check on the way waits for, out of the way. */
  const settle = () => {
    for (let i = 0; i < 10 && s.travel.pendingChecks.length; i++)
      act({ type: 'resolveCheck', id: s.travel.pendingChecks[0].id })
  }
  settle()
  return {
    get s() {
      return s
    },
    entries,
    act,
    take: (id: string, ...choices: string[]) => {
      act({ type: 'action', id })
      for (const choice of choices) act({ type: 'resume', choice })
      settle()
    },
    can: (id: string) => !tripAvailability(options, s)[id],
    walkTo: (place: string) => {
      act({ type: 'setDestination', place })
      for (let i = 0; i < 8 && s.travel.location !== place; i++) {
        settle()
        act({ type: 'action', id: 'march', with: { until: 'place' } })
      }
      settle()
      expect(s.travel.location).toBe(place)
    },
    facts: () => tripFacts(options, s) as unknown as Facts,
    said: () =>
      entries
        .filter((e) => e.code === 'SAID')
        .map((e) => (e.data?.text as Record<string, string>).en ?? e.data?.text),
    company: () => s.party!.values,
    here: () => metHere(s).map((p) => p.character.template?.id),
    along: () => alliesHere(s).map((p) => p.character.template?.id),
  }
}

/** Every way of meeting someone on the road, by what they want: a result of the encounter table. */
const met = (() => {
  const found = new Map<string, { text: string; effects: Record<string, unknown> }>()
  const facts = trip().facts()
  const quiet = { ...facts, danger: 1, place: { ...facts.place, danger: 1 } }
  for (let seed = 1; seed < 5000; seed++) {
    const { resolution } = createOracleEngine({ registry, random: seeded(seed) }).resolve(
      'grey-marches/table.encounter',
      quiet,
    )
    if (resolution.entry !== 'traveller') continue
    const effects = (resolution.value.effects ?? {}) as Record<string, unknown>
    const who = Object.keys(effects).find((k) => /^present\.[^.]+$/.test(k))!
    if (!found.has(who)) found.set(who, { text: plainText(resolution.text ?? ''), effects })
    if (found.size === 7) break
  }
  return found
})()

describe('somebody met on the road in the Grey Marches', () => {
  it('whatever they want makes them, and gives the Company something to do with them', () => {
    const action: Record<string, string> = {
      'present.traveller': 'escort',
      'present.barterer': 'road-buy',
      'present.lost-traveller': 'guide-lost',
      'present.news-seeker': 'tell-news',
      'present.pilgrim': 'take-pilgrim',
      'present.deserter': 'answer-deserter',
      'present.herb-gatherer': 'sing',
    }
    expect([...met.keys()].sort()).toEqual(Object.keys(action).sort())
    for (const [who, { text, effects }] of met) {
      expect(text).toMatch(/^On the way you meet an? \S+ who /)
      const t = trip(1, { ...effects, 'party.stats.silver': '=50' })
      // One of them, and its action and talk open; no other want's.
      expect(t.here(), who).toEqual([who.slice('present.'.length)])
      expect(t.can('talk'), who).toBe(true)
      for (const [other, id] of Object.entries(action))
        expect(t.can(id), `${id} with ${who}`).toBe(other === who)
    }
  })

  it('talked to once each, and what they tell goes by who does the talking', () => {
    const told = new Set<string>()
    for (let seed = 1; seed < 60; seed++) {
      const t = trip(seed, { 'present.lost-traveller': 1, 'present.vale-rider': 1 })
      const rations = t.facts().party.items.ration.count
      t.act({ type: 'action', id: 'talk' })
      // Two here: whom, by name.
      expect(t.s.travel.waiting).toMatchObject({ ask: 'who' })
      t.act({ type: 'resume', choice: 'lost-traveller' })
      const line = t.entries.find((e) => e.data?.table === 'grey-marches/road-talk')!
      const name = t.s.present!.find((p) => p.character.id === 'lost-traveller')!.character.name!
      expect(plainText(line.text ?? '').startsWith(name)).toBe(true)
      const way = /how the road ahead lies/.test(line.text ?? '')
      const food = /shares a day’s food/.test(line.text ?? '')
      told.add(
        food ? 'warm' : way ? 'open' : /has heard that/.test(line.text ?? '') ? 'word' : 'cold',
      )
      expect(t.facts().party.conditions.includes('scouted')).toBe(way)
      expect(t.facts().party.items.ration.count).toBe(rations + (food ? 1 : 0))
      // Only the rider is left to talk to: nobody is asked whom.
      t.act({ type: 'action', id: 'talk' })
      expect(t.s.travel.waiting).toBeUndefined()
      expect(t.can('talk')).toBe(false)
    }
    expect([...told].sort()).toEqual(['cold', 'open', 'warm', 'word'])
  })

  it('outlaws who mean no harm may be talked to, and turn on a wrong word; hostile ones not', () => {
    expect(trip(1, { 'present.bandit': 1 }).can('talk')).toBe(false)
    let turned = 0
    for (let seed = 1; seed < 40; seed++) {
      const t = trip(seed, { 'present.bandit': 1, 'present.all.conditions.hostile': false })
      expect(t.can('talk')).toBe(true)
      t.take('talk')
      const badly = t.entries.some((e) => /the talking is over/.test(e.text ?? ''))
      expect(t.facts().present.conditions.includes('hostile')).toBe(badly)
      if (badly) turned++
    }
    expect(turned).toBeGreaterThan(0)
    expect(turned).toBeLessThan(39)
  })

  it('somebody lost: shown the way, or taken along to where people live, eating with the Company', () => {
    const morales = new Set<number>()
    for (let seed = 1; seed < 20; seed++) {
      const shown = trip(seed, { 'present.lost-traveller': 1, 'party.stats.morale': '=2' })
      shown.take('guide-lost', 'point')
      // Kael's Pathfinding is 3: a d6 at or under it, and the Company takes heart.
      const seen = shown.entries.some((e) => /sees it now/.test(e.text ?? ''))
      expect(shown.company().morale).toBe(seen ? 3 : 2)
      expect(shown.s.present).toEqual([])
      morales.add(shown.company().morale)
    }
    expect([...morales].sort()).toEqual([2, 3])

    const t = trip(1, { 'present.lost-traveller': 1, 'party.stats.morale': '=2' })
    t.take('guide-lost', 'along')
    expect(t.here()).toEqual([])
    expect(t.along()).toEqual(['lost-traveller'])
    const name = t.s.present![0].character.name
    t.walkTo('b')
    expect(t.along()).toEqual(['lost-traveller'])
    // A night on the road: one ration for Kael, one for them.
    const rations = t.facts().party.items.ration.count
    t.act({ type: 'action', id: 'camp' })
    for (let i = 0; i < 5 && (t.s.travel.pendingChecks.length || t.s.travel.waiting); i++)
      if (t.s.travel.pendingChecks.length)
        t.act({ type: 'resolveCheck', id: t.s.travel.pendingChecks[0].id })
      else t.act({ type: 'resume' })
    expect(t.facts().party.items.ration.count).toBe(rations - 2)
    // Back past the start to the inn: they know the way from there.
    t.walkTo('a')
    const before = { ...t.company() }
    t.walkTo('inn')
    expect(t.company().morale).toBe(before.morale + 1)
    expect(t.company().legend).toBe(before.legend + 1)
    expect(t.said()).toContain(`${name} knows where they are now, and won’t let go of your hands.`)
    expect(t.s.present).toEqual([])
  })

  it('a pilgrim walks with the Company to a shrine, and prays for it there', () => {
    const t = trip(1, { 'present.pilgrim': 1, 'party.values.fortune': '=0' })
    t.take('take-pilgrim')
    expect(t.along()).toEqual(['pilgrim'])
    // Not the fort: not where they're bound.
    t.walkTo('fort')
    expect(t.along()).toEqual(['pilgrim'])
    t.walkTo('a')
    t.walkTo('shrine')
    expect(t.company().fortune).toBe(1)
    expect(t.s.present).toEqual([])
  })

  it('news for news: the road ahead, and nobody asked about threats without a world', () => {
    const t = trip(1, { 'present.news-seeker': 1 })
    t.take('tell-news')
    expect(t.s.travel.waiting).toBeUndefined()
    expect(t.facts().party.conditions).toContain('scouted')
    expect(t.s.present).toEqual([])
  })

  it('a deserter: a secret kept, a sword taken on, or silence sold', () => {
    const answers = (silver: number) => {
      const t = trip(1, { 'present.deserter': 1, 'party.stats.silver': `=${silver}` })
      t.act({ type: 'action', id: 'answer-deserter' })
      return t
    }
    const waits = (t: ReturnType<typeof trip>) =>
      (t.s.travel.waiting as { choices?: string[] } | undefined)?.choices
    // With an empty purse, no place in the Company to offer.
    expect(waits(answers(0))).toEqual(['keep', 'price'])

    const kept = answers(5)
    kept.act({ type: 'resume', choice: 'keep' })
    expect(kept.facts().party.conditions).toContain('scouted')
    expect(kept.company()).toMatchObject({ silver: 5, hirelings: 0 })

    const hired = answers(5)
    hired.act({ type: 'resume', choice: 'hire' })
    expect(hired.company()).toMatchObject({ silver: 4, hirelings: 1 })

    const paid = answers(5)
    const morale = paid.company().morale
    paid.act({ type: 'resume', choice: 'price' })
    expect(paid.company().silver).toBeGreaterThanOrEqual(8)
    expect(paid.company().morale).toBe(morale - 1)
    for (const t of [kept, hired, paid]) expect(t.s.present).toEqual([])
  })

  it('a traveller with one thing to sell goes their way once it’s sold', () => {
    const { effects } = met.get('present.barterer')!
    const t = trip(1, { ...effects, 'party.stats.silver': '=50' })
    const [ware] = t.s.present![0].character.items!
    expect(t.s.present![0].character.items).toHaveLength(1)
    t.take('road-buy', ware.key)
    expect(t.s.members![0].items!.map((i) => i.id)).toContain(ware.id)
    expect(t.company().silver).toBeLessThan(50)
    expect(t.s.present).toEqual([])
  })

  it('a song for the hedge-witch brings a cordial, known for what it is, or a laugh', () => {
    const got = new Set<number>()
    for (let seed = 1; seed < 30; seed++) {
      const t = trip(seed, { 'present.herb-gatherer': 1, 'party.stats.morale': '=2' })
      t.take('sing')
      const flasks = t.facts().party.items.cordial?.count ?? 0
      got.add(flasks)
      if (!flasks) expect(t.company().morale).toBe(3)
      expect(t.s.present).toEqual([])
    }
    expect([...got].sort()).toEqual([0, 1])
  })

  it('those in the Company’s care are its allies, and no side of a fight', () => {
    const t = trip(1, { 'present.pilgrim': 1 })
    t.take('take-pilgrim')
    const s = applyResult(
      t.s,
      { effects: { 'present.vale-outrider': 1, 'present.bandit': 1 } },
      {},
      rules,
    )
    const { party } = tripFacts({ system: marches, world: road }, s) as unknown as Facts
    expect(party.allies).toMatchObject({
      count: 2,
      ids: ['pilgrim', 'vale-outrider'],
      fighters: { count: 1, ids: ['vale-outrider'] },
    })
    expect(party.fighters.ids).toEqual(['kael', 'vale-outrider'])
    expect(alliedFightersHere(s).map((p) => p.character.id)).toEqual(['vale-outrider'])
    expect(fightersHere(s).map((p) => p.character.id)).toEqual(['bandit'])
    // Never aimed at, and never hit by a blow gone astray.
    for (let n = 1; n < 4; n++)
      expect(chooseTarget('party.fighters.random', s, () => n)).not.toBe('pilgrim')
    expect(chooseTarget('party.allies.random', s, () => 1)).toBe('vale-outrider')
    // …and in the fight itself, not among those who act.
    const fight = stepTrip(
      { system: marches, world: road, oracle: createOracleEngine({ registry, random: seeded(3) }) },
      { ...s, foesAtOnce: false },
      { type: 'action', id: 'stand' },
    ).state
    expect(fight.encounter?.order).toBeDefined()
    expect(fight.encounter!.order).not.toContain('pilgrim')
    expect(fight.encounter!.order).toContain('vale-outrider')
  })
})
