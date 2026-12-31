import type { SessionState } from './index'
import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import { corePack, greyMarchesPack } from './core.testing'
import { applyResult } from './index'
import { metHere } from './present'
import { newMember } from './party'
import { partyOf, startTrip, stepTrip, travelSystems, settleTrip } from './trip'

const { registry } = loadPacks([...corePack(), ...greyMarchesPack()])
const { systems } = travelSystems(registry)
const marches = systems.find((s) => s.id === 'grey-marches')!
const rules = partyOf(marches)

// a — b — c through dangerous heath: wolves walk here.
const heath: TravelWorld = {
  km: () => 1,
  place: () => ({ terrain: 'heath', danger: 4 }),
  neighbors: (h) => ({ a: ['b'], b: ['a', 'c'], c: ['b'] })[h] ?? [],
  distance: (x, y) => Math.abs(x.charCodeAt(0) - y.charCodeAt(0)),
  connections: () => [],
}
const options = {
  system: marches,
  world: heath,
  oracle: createOracleEngine({ registry, random: seeded('marches') }),
}

/** A morning on the heath with two companions; a seed of the trip's own. */
const start = (seed: string): SessionState => {
  const members = [
    newMember(rules, { id: 'kael', name: 'Kael' }),
    newMember(rules, { id: 'mara', name: 'Mara' }),
  ]
  const { session } = startTrip({ system: marches, location: 'a', members, seed, time: 9 * 60 })
  return { ...session, foesAtOnce: true, acting: 'kael' }
}

/** Takes an action, rolling whatever it asks; the first seed where `done` holds after it. */
function until(action: string, done: (s: SessionState) => boolean, answer?: string): SessionState {
  for (let i = 0; i < 200; i++) {
    const seeded_ = { ...options, oracle: createOracleEngine({ registry, random: seeded(i) }) }
    let s = stepTrip(seeded_, start(`tracks-${i}`), { type: 'action', id: action }).state
    // What the action asks (Scout ahead: how), answered.
    if (s.travel.waiting?.ask)
      s = stepTrip(seeded_, s, { type: 'resume', choice: String(answer) }).state
    for (let j = 0; j < 4 && s.travel.pendingChecks.length; j++)
      s = stepTrip(seeded_, s, { type: 'resolveCheck', id: s.travel.pendingChecks[0].id }).state
    if (done(s)) return s
  }
  throw new Error(`${action}: never in 200 seeds`)
}

describe('the Grey Marches: tracks and scouting that matter', () => {
  it('fresh tracks leave the Company forewarned here: a fight begun here starts with its turns', () => {
    let s = until('look-for-tracks', (x) => x.party?.conditions.forewarned !== undefined)
    expect(s.party!.conditions.forewarned).toMatchObject({ left: 1 })
    // On the heath, they're a wolf pack's.
    const said = s.journal.filter((e) => e.code === 'ORACLE_RESULT').map((e) => e.text)
    expect(said.at(-1)).toMatch(/^Wolf-prints/)
    // The wolves come: the companions act first, however the wolves roll, and the warning is
    // spent.
    s = settleTrip(
      options,
      applyResult(s, { effects: { 'present.grey-wolf': 2 } }, {}, rules),
    ).state
    const fight = stepTrip(options, s, { type: 'action', id: 'stand' })
    const order = fight.state.encounter!.order
    expect(order.slice(0, 2).sort()).toEqual(['kael', 'mara'])
    expect(fight.state.party!.conditions.forewarned).toBeUndefined()
    expect(
      fight.entries.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'forewarned'),
    ).toBe(true)
  })

  /** A trail read on some land, followed (what's asked there, answered); its lines. */
  const follow = (terrain: string, seed: number, deed?: string, values = {}) => {
    const there = {
      ...options,
      world: { ...heath, place: () => ({ terrain, danger: 4 }) },
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
    }
    const s = applyResult(
      { ...start(`trail-${seed}`), present: [] },
      {
        effects: {
          'party.conditions.trail': 1,
          'party.conditions.forewarned': 1,
          'party.stats.silver': '=0',
          ...values,
        },
      },
      {},
      rules,
    )
    const went = stepTrip(there, s, { type: 'action', id: 'follow-tracks' })
    const asked = (went.state.travel.waiting as { choices?: string[] } | undefined)?.choices
    const done = asked ? stepTrip(there, went.state, { type: 'resume', choice: deed! }) : went
    return { state: done.state, asked, found: metHere(went.state) }
  }
  const sure = { 'party.members.values.pathfinding': '=6' }

  it('a fresh trail is followed to who left it, unawares: fallen on, robbed or left be', () => {
    const cold = new Set<boolean>()
    const robbed = new Set<boolean>()
    let sureOnes = 0
    for (let n = 1; n < 30; n++) {
      const den = follow('heath', n, 'fall', sure)
      cold.add(!den.asked)
      // Spent, found or not.
      expect(den.state.party!.conditions.trail).toBeUndefined()
      if (!den.asked) continue
      sureOnes++
      // Wolves carry no purse; they don't see you, and the Company goes first.
      expect(den.asked).toEqual(['fall', 'leave'])
      expect(den.found.every((p) => !p.character.conditions.hostile)).toBe(true)
      expect(den.state.encounter!.order.slice(0, 2).sort()).toEqual(['kael', 'mara'])

      const left = follow('heath', n, 'leave', sure)
      expect(left.state.encounter).toBeUndefined()
      expect(left.state.present ?? []).toEqual([])

      const camp = follow('hills', n, 'rob', sure)
      expect(camp.asked).toEqual(['fall', 'rob', 'leave'])
      expect(camp.found.map((p) => p.character.template?.id)).toContain('bandit')
      const silver = camp.state.stats.silver as number
      robbed.add(silver > 0)
      // Their purse and away, or awake and a fight.
      if (silver) expect(camp.state.present ?? []).toEqual([])
      expect(!!camp.state.encounter).toBe(!silver)

      const lost = follow('plains', n, undefined, sure)
      expect(lost.found.map((p) => p.character.template?.id)).toEqual(['lost-traveller'])
    }
    expect(sureOnes).toBeGreaterThan(0)
    expect(robbed).toEqual(new Set([true, false]))
    expect(cold.has(false)).toBe(true)
    // With no knack for it, the trail goes cold.
    const none = follow('heath', 1, undefined, { 'party.members.values.pathfinding': '=0' })
    expect(none.asked).toBeUndefined()
    expect(none.state.present ?? []).toEqual([])
  })

  it('what left the tracks comes to a camp made there, whatever the roll', () => {
    const night = (trail: boolean, seed: number) => {
      const there = { ...options, oracle: createOracleEngine({ registry, random: seeded(seed) }) }
      let s = start(`night-${seed}`)
      if (trail) s = applyResult(s, { effects: { 'party.conditions.trail': 1 } }, {}, rules)
      const said: string[] = []
      const take = (action: Parameters<typeof stepTrip>[2]) => {
        const done = stepTrip(there, s, action)
        s = done.state
        said.push(
          ...done.entries.filter((e) => e.code === 'ORACLE_RESULT').map((e) => e.text ?? ''),
        )
      }
      take({ type: 'action', id: 'camp' })
      for (let i = 0; i < 6 && s.travel.pendingChecks.length && !s.present?.length; i++)
        take({ type: 'resolveCheck', id: s.travel.pendingChecks[0].id })
      return said.some((x) => /^The pack whose prints you read/.test(x))
    }
    for (let n = 1; n < 12; n++) {
      expect(night(true, n), `seed ${n}`).toBe(true)
      expect(night(false, n)).toBe(false)
    }
  })

  it('the warning is this place’s only: gone as the next is entered', () => {
    let s = until('look-for-tracks', (x) => x.party?.conditions.forewarned !== undefined)
    s = stepTrip(options, s, { type: 'setDestination', place: 'b' }).state
    for (let i = 0; i < 4 && s.travel.location !== 'b'; i++) {
      for (const c of s.travel.pendingChecks)
        s = stepTrip(options, s, { type: 'resolveCheck', id: c.id }).state
      s = stepTrip(options, s, { type: 'action', id: 'march', with: { until: 'place' } }).state
    }
    expect(s.travel.location).toBe('b')
    expect(s.party!.conditions.forewarned).toBeUndefined()
  })

  it('a way scouted: the next place’s encounter is rolled Warned, then it’s gone', () => {
    let s = until('scout', (x) => x.party?.conditions.scouted !== undefined, 'stealth')
    expect(s.party!.conditions.scouted).toMatchObject({ left: 2 })
    s = stepTrip(options, s, { type: 'setDestination', place: 'c' }).state
    const rolled: unknown[] = []
    for (let i = 0; i < 8 && s.travel.location !== 'c'; i++) {
      for (const c of s.travel.pendingChecks) {
        const done = stepTrip(options, s, { type: 'resolveCheck', id: c.id })
        rolled.push(...done.entries)
        s = done.state
      }
      const done = stepTrip(options, s, { type: 'action', id: 'march', with: { until: 'place' } })
      rolled.push(...done.entries)
      s = done.state
      // Whoever the encounter brought is dealt with: away they go.
      if (s.present?.length) s = { ...s, present: [] }
      if (s.travel.location === 'b') {
        expect(s.party!.conditions.scouted).toMatchObject({ left: 1 })
      }
    }
    expect(s.travel.location).toBe('c')
    // b's encounter was rolled Warned (twice, the lower kept); c's, the way no longer
    // scouted, wasn't.
    const modes = (rolled as { code: string; data?: Record<string, unknown> }[])
      .filter((e) => e.code === 'ROLLED' && e.data?.check === 'ENCOUNTER_CHECK_REQUIRED')
      .map((e) => (e.data?.rolls as { mode?: string }[])[0].mode)
    expect(modes).toEqual(['grey-marches/warned', undefined])
    expect(s.party!.conditions.scouted).toBeUndefined()
  })

  it('the map helps scouting by the lie of the land only: its tag names the skill', () => {
    const modes = (skill: string, map: boolean) => {
      let s = start(`map-${skill}`)
      if (map) s = applyResult(s, { effects: { 'characters.kael.items.hill-map': 1 } }, {}, rules)
      s = stepTrip(options, s, { type: 'action', id: 'scout' }).state
      const done = stepTrip(options, s, { type: 'resume', choice: skill })
      return (done.entries as { code: string; data?: Record<string, unknown> }[])
        .filter((e) => e.code === 'ROLLED')
        .map((e) => (e.data?.rolls as { mode?: string }[] | undefined)?.[0]?.mode)
    }
    expect(modes('pathfinding', true)).toEqual(['grey-marches/aided'])
    expect(modes('stealth', true)).toEqual([undefined])
    expect(modes('pathfinding', false)).toEqual([undefined])
  })
})
