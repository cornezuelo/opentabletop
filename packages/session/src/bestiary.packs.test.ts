import type { DiceResult } from '@open-tabletop/dice'
import type { SessionState } from './index'
import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import { plainText } from '@open-tabletop/styled-text'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import { corePack, greyMarchesPack } from './core.testing'
import { encounterView, fightStarters } from './encounter'
import { applyResult, rolledNodes, tripContext, type JournalEntry } from './index'
import { advanceMember } from './advance'
import { newMember } from './party'
import { faceIcon, fightersHere, meetDraft, templateLook } from './present'
import { templateCopy } from './index'
import {
  carriedOf,
  characterFacts,
  lookupTemplates,
  valuesNow,
  advanceSheet,
  advancesReady,
  buildProblems,
} from '@open-tabletop/character-engine'
import {
  partyOf,
  settleTrip,
  startTrip as startPaced,
  followUps,
  stepTrip,
  travelSystems,
  tripAvailability,
  tripFacts,
} from './trip'

/** Made with nothing chosen (`items.choose`): only what the sheet starts with. */
const BARE = { kit: [] as string[] }

/**
 * Trips whose foes play their turns one after another at once (**Foes' turns at once**), the
 * player's choices made by the computer (**Always choose for me**): what these tests read is
 * each fight's whole round; waiting for Next and for a choice are tested apart.
 */
const startTrip = (o: Parameters<typeof startPaced>[0]) => {
  const started = startPaced(o)
  const session: SessionState = { ...started.session, foesAtOnce: true, choosesForMe: true }
  return { ...started, session }
}

const { registry } = loadPacks([...corePack(), ...greyMarchesPack()])
const { systems, problems } = travelSystems(registry)
const marches = systems.find((s) => s.id === 'grey-marches')!
const core = systems.find((s) => s.id === 'core')!
const heath: TravelWorld = {
  km: () => 10,
  place: () => ({ terrain: 'heath', fields: { danger: '4' } }),
  neighbors: () => [],
  distance: () => 0,
  connections: () => [],
}

/** Two companions: Kael, stealthy, and Mara. */
const people = (system: typeof marches) => {
  const rules = partyOf(system)
  return [
    newMember(rules, { id: 'kael', name: 'Kael', values: { stealth: 3 } }, BARE),
    newMember(rules, { id: 'mara', name: 'Mara', values: { stealth: 0 } }, BARE),
  ]
}

/** A result of a table rolled as a trip's check would, with a seed that brings `entry`. */
function rollUntil(table: string, entry: string, context: Record<string, unknown>) {
  for (let seed = 1; seed < 200; seed++) {
    const out = createOracleEngine({ registry, random: seeded(seed) }).resolve(table, context)
    if (out.resolution.entry === entry) return out.resolution
  }
  throw new Error(`no ${entry} in 200 seeds`)
}

describe('the bundled packs make foes from their bestiaries', () => {
  it('load without problems', () => {
    expect(problems.filter((p) => p.at?.startsWith('@bestiary'))).toEqual([])
    expect(marches.bestiary?.map((b) => b.id)).toEqual(['grey-marches/marches'])
    expect(core.bestiary?.map((b) => b.id)).toEqual(['core/foes'])
  })

  it('each copy is drawn with its template’s token: a wolf’s head; none says none', () => {
    const marchesTemplates = lookupTemplates(marches.bestiary!)
    const rules = partyOf(marches)
    const wolf = templateCopy(rules, 'grey-wolf', { id: 'w', name: 'Grey wolf' }, 'w')!
    expect(templateLook(marchesTemplates, wolf)).toEqual({ icon: 'game:wolf-head', kind: 'enemy' })
    expect(
      templateLook(marchesTemplates, { template: { id: 'nobody', from: 'x' } }),
    ).toBeUndefined()
    expect(templateLook(marchesTemplates, {})).toBeUndefined()
    expect(templateLook(undefined, wolf)).toBeUndefined()
    // A face: one's own token first, else the template's; none, and it's their initial.
    expect(faceIcon(marchesTemplates, wolf)).toBe('game:wolf-head')
    expect(faceIcon(marchesTemplates, { ...wolf, token: { icon: 'game:ghost' } })).toBe(
      'game:ghost',
    )
    expect(faceIcon(marchesTemplates, { token: { icon: 'game:archer' } })).toBe('game:archer')
    expect(faceIcon(marchesTemplates, {})).toBeUndefined()
  })

  it('the Grey Marches: wolves come with their leader, are driven off, and the pack breaks', () => {
    const rules = partyOf(marches)
    const members = [
      newMember(rules, { id: 'kael', name: 'Kael', values: { survival: 2 } }, BARE),
      newMember(rules, { id: 'mara', name: 'Mara' }, BARE),
    ]
    const { session } = startTrip({ system: marches, location: 'a', members, seed: 'x' })
    const facts = tripFacts({ system: marches, world: heath }, session)
    const wolves = rollUntil('grey-marches/table.encounter', 'wolves', {
      ...facts,
      'place.terrain': 'heath',
      'place.danger': 4,
      'time.season': 'autumn',
    })
    const count = Number(wolves.text!.split(' ')[0])
    expect(wolves.text).toMatch(/^\d grey wolves, their leader among them — they are /)
    let s = applyResult(session, wolves.value, marches.bindings?.stats, rules)
    const here = () =>
      tripFacts({ system: marches, world: heath }, s).present as Record<string, unknown>
    expect(here()).toMatchObject({
      count,
      'grey-wolf': { count: count - 1 },
      'pack-leader': { count: 1 },
      tags: ['foe', 'beast', 'pack', 'fears-fire', 'leader'],
    })
    expect(s.present!.at(-1)!.character).toMatchObject({
      name: 'Pack leader',
      sheet: 'grey-marches/foe',
      values: { harm: 2, morale: 9 },
    })
    // Nothing to buy off (no outlaws); something to drive off.
    s = { ...s, acting: 'kael' }
    const open = tripAvailability({ system: marches, world: heath }, s)
    expect(open['drive-off']).toBeUndefined()
    expect(open['buy-off']).toMatchObject({ condition: 'when' })
    // The leader struck down by hand: the pack breaks and runs at the next step.
    s = applyResult(s, { effects: { 'characters.pack-leader.values.health': '=0' } }, {}, rules)
    const oracle = createOracleEngine({ registry, random: seeded(1) })
    const done = stepTrip({ system: marches, world: heath, oracle }, s, {
      type: 'action',
      id: 'drive-off',
    })
    expect(done.state.present).toEqual([])
    // The leader fell: stripped as it left (a beast leaves nothing); the wolves that ran, not.
    const stripped = done.entries.filter(
      (e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'strip-the-fallen',
    )
    expect(stripped).toHaveLength(1)
    expect(
      done.entries.find(
        (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'grey-marches/fallen',
      )?.text,
    ).toBe('Nothing worth taking')
    const codes = done.entries.map((e) => e.code)
    expect(codes).toContain('PRESENT_LEFT')
    expect(
      done.entries.some((e) => e.data?.id === 'pack-leader' && e.data?.because === 'condition'),
    ).toBe(true)
    // Kael's Survival 2: no harm to him.
    expect(done.state.members!.find((m) => m.id === 'kael')!.values.health).toBe(3)
  })

  it('the Grey Marches: a lone wolf put here has no leader to lose, and stays', () => {
    const rules = partyOf(marches)
    const members = [newMember(rules, { id: 'kael', name: 'Kael' }, BARE)]
    const { session } = startTrip({ system: marches, location: 'a', members, seed: 'x' })
    const s = applyResult(session, { effects: { 'present.grey-wolf': 1 } }, {}, rules)
    const oracle = createOracleEngine({ registry, random: seeded(1) })
    const done = stepTrip({ system: marches, world: heath, oracle }, s, {
      type: 'wait',
      until: s.travel.time + 30,
    })
    expect(done.state.present).toHaveLength(1)
    expect(done.entries.some((e) => e.data?.action === 'pack-breaks')).toBe(false)
  })
  it("I roll everything: an action's own dice wait for the player, then it's played with them", () => {
    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: [
        newMember(partyOf(marches), { id: 'kael', name: 'Kael', values: { survival: 2 } }, BARE),
        newMember(partyOf(marches), { id: 'mara', name: 'Mara' }, BARE),
      ],
      seed: 'd',
      time: 9 * 60,
    })
    const options = {
      system: marches,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(1) }),
    }
    // Mara is wounded, at 1 health of her 5; Kael, with Survival 2, tends her.
    const s = applyResult(
      { ...session, rollWay: 'all', acting: 'kael' },
      {
        effects: {
          'characters.mara.conditions.wounded': true,
          'characters.mara.values.health': '=1',
        },
      },
      {},
      partyOf(marches),
    )
    const health = (state: SessionState) =>
      state.members?.find((m) => m.id === 'mara')?.values.health
    // Tend the wounded: its 1d2 of health is the player's, nothing done until it's given.
    const asked = stepTrip(options, s, { type: 'action', id: 'tend' })
    expect(asked.state.yours).toEqual([
      expect.objectContaining({ dice: '1d2', table: 'actions.bind-wounds', who: 'kael' }),
    ])
    expect(asked.state.travel.time).toBe(s.travel.time)
    expect(health(asked.state)).toBe(1)
    expect(asked.entries.map((e) => e.code)).toEqual(['ACTION_YOURS'])
    // While it waits, nothing else goes on.
    expect(stepTrip(options, asked.state, { type: 'wait', until: 12 * 60 }).state).toBe(asked.state)
    // The player's 2: the hour passes, the wound is bound and Mara gets 2 back.
    const id = asked.state.yours![0]!.id
    const done = stepTrip(options, asked.state, { type: 'rolled', id, total: 2 })
    expect(done.state.yours).toBeUndefined()
    expect(health(done.state)).toBe(3)
    expect(done.state.members?.find((m) => m.id === 'mara')?.conditions.wounded).toBeFalsy()
    expect(done.state.travel.time).toBe(s.travel.time + 60)
    // Rolled for them instead: the computer's 1d2.
    const forMe = stepTrip(options, asked.state, { type: 'resolveCheck', id })
    expect(forMe.state.yours).toBeUndefined()
    expect(health(forMe.state)).toBeGreaterThan(1)
  })

  it('the Grey Marches: drive them off is a roll against the firmest foe’s Morale, or the fight', () => {
    const drive = (seed: number, members: boolean, trip = 'd') => {
      const { session } = startTrip({
        system: marches,
        location: 'a',
        ...(members && {
          members: [
            newMember(
              partyOf(marches),
              { id: 'kael', name: 'Kael', values: { survival: 2 } },
              BARE,
            ),
          ],
        }),
        seed: trip,
        time: 9 * 60,
      })
      const options = {
        system: marches,
        world: heath,
        oracle: createOracleEngine({ registry, random: seeded(seed) }),
      }
      const s = applyResult(
        { ...session, ...(members && { acting: 'kael' }) },
        { effects: { 'present.grey-wolf': 2 } },
        {},
        partyOf(marches),
      )
      return { before: s, after: stepTrip(options, s, { type: 'action', id: 'drive-off' }) }
    }
    const seen = new Set<string>()
    for (let seed = 1; seed <= 40 && seen.size < 4; seed++)
      for (const members of [true, false]) {
        const { before, after } = drive(seed, members)
        const text = after.entries.find((e) => e.code === 'ORACLE_RESULT')?.text ?? ''
        const entry = text.startsWith('They break and run')
          ? members
            ? 'routed'
            : 'routed-alone'
          : text.startsWith('They hold their ground')
            ? 'stand'
            : text.startsWith('They will not be driven off')
              ? 'hold'
              : `seed ${seed}: ${text}`
        seen.add(entry)
        if (entry === 'routed' || entry === 'routed-alone')
          expect(after.state.present ?? []).toEqual([])
        // The fight begins (its first turns may already have gone: foes' turns at once).
        if (entry === 'stand')
          expect(after.entries.some((e) => e.code === 'ENCOUNTER_STARTED')).toBe(true)
        if (entry === 'hold') {
          expect(after.state.encounter).toBeUndefined()
          expect(after.state.present).toHaveLength(2)
          expect(after.state.stats.morale).toBe(before.stats.morale - 1)
        }
        expect(members ? ['routed', 'stand'] : ['routed-alone', 'hold']).toContain(entry)
      }
    expect([...seen].sort()).toEqual(['hold', 'routed', 'routed-alone', 'stand'])
    // In a fight (one still going once the foes' first turns are played), it's gone: Strike
    // one down or Fall back.
    const after = 'abcdefghij'
      .split('')
      .map((trip) => drive(1, true, trip).after)
      .find((a) => a.state.encounter !== undefined)!
    expect(after.state.encounter).toBeDefined()
    expect(
      tripAvailability({ system: marches, world: heath }, after.state)['drive-off'],
    ).toBeDefined()
  })

  it('the Grey Marches: bandits and their chief are bought off with rations', () => {
    const rules = partyOf(marches)
    const members = [newMember(rules, { id: 'kael', name: 'Kael' }, BARE)]
    const { session } = startTrip({ system: marches, location: 'a', members, seed: 'x' })
    const hills = { ...heath, place: () => ({ terrain: 'hills', fields: { danger: '4' } }) }
    const facts = tripFacts({ system: marches, world: hills }, session)
    const bandits = rollUntil('grey-marches/table.encounter', 'bandits', facts)
    let s = applyResult(session, bandits.value, marches.bindings?.stats, rules)
    const count = Number(bandits.text!.split(' ')[0])
    expect(s.present).toHaveLength(count)
    expect(s.present!.at(-1)!.character.name).toBe('Bandit chief')
    // No names of their own: _Bandit 1_, _Bandit 2_… (one alone, _Bandit_).
    const band = s.present!.slice(0, -1).map((p) => p.character.name)
    expect(band).toEqual(
      count > 2 ? Array.from({ length: count - 1 }, (_, i) => `Bandit ${i + 1}`) : ['Bandit'],
    )
    // Enough rations for all of them (two each companion starts with, and more).
    s = applyResult(s, { effects: { 'party.items.ration': count } }, {}, rules)
    expect(tripAvailability({ system: marches, world: heath }, s)['buy-off']).toBeUndefined()
    const paid = stepTrip({ system: marches, world: heath }, s, { type: 'action', id: 'buy-off' })
    expect(paid.state.present).toEqual([])
    expect(
      paid.entries.filter((e) => e.code === 'PRESENT_LEFT').map((e) => e.data?.condition),
    ).toEqual(Array(count).fill('bought-off'))
  })

  it('the Grey Marches: a traveller who wants an escort pays at Fort Keld, and walks off if refused', () => {
    const rules = partyOf(marches)
    const members = [newMember(rules, { id: 'kael', name: 'Kael' }, BARE)]
    const road: TravelWorld = {
      km: () => 1,
      place: (id) => ({ terrain: 'plains', danger: 2, tags: id === 'fort' ? ['garrison'] : [] }),
      neighbors: (id) => (id === 'a' ? ['b', 'fort'] : ['a']),
      distance: () => 1,
      connections: () => ['road'],
    }
    const options = { system: marches, world: road }
    const start = () =>
      startTrip({ system: marches, location: 'a', members, seed: 'x', season: 'summer' }).session
    const meeting = () => {
      for (let seed = 1; seed < 500; seed++) {
        const made = createOracleEngine({ registry, random: seeded(seed) }).resolve(
          'grey-marches/table.encounter',
          tripFacts(options, start()),
        ).resolution
        const offer = (made.value.effects as Record<string, unknown> | undefined)?.[
          'party.values.escort-offer'
        ]
        if (made.entry === 'traveller' && offer) return made
      }
      throw new Error('no escort in 500 seeds')
    }
    const met = meeting()
    expect(met.text).toMatch(/^On the way you meet a \S+ who wants an escort to Fort Keld$/)
    let s = applyResult(start(), met.value, marches.bindings?.stats, rules)
    expect(s.present?.[0].character.template?.id).toBe('traveller')
    const values = () => (tripFacts(options, s).party as { values: Record<string, number> }).values
    const offered = values()['escort-offer']
    expect(offered).toBeGreaterThanOrEqual(6)
    const can = () => tripAvailability(options, s).escort
    expect(can()).toBeFalsy()

    // Taken up: the offer is a promise, and the traveller walks with the Company, still there.
    s = stepTrip(options, s, { type: 'action', id: 'escort' }).state
    expect(values()).toMatchObject({ escort: offered, 'escort-offer': 0 })
    expect(s.present).toMatchObject([
      { side: 'party', fights: false, character: { template: { id: 'traveller' } } },
    ])
    const silver = s.stats.silver as number

    // Entering the fort pays it, once.
    const walkTo = (place: string) => {
      s = stepTrip(options, s, { type: 'setDestination', place }).state
      for (let i = 0; i < 8 && s.travel.location !== place; i++) {
        for (const c of s.travel.pendingChecks)
          s = stepTrip(options, s, { type: 'resolveCheck', id: c.id }).state
        s = stepTrip(options, s, { type: 'action', id: 'march', with: { until: 'place' } }).state
      }
      expect(s.travel.location).toBe(place)
    }
    walkTo('fort')
    expect(s.stats.silver).toBe(silver + offered)
    expect(values().escort).toBe(0)
    expect(s.present).toEqual([])

    // Refused: walking on, the traveller is gone and the offer with them.
    s = applyResult(start(), met.value, marches.bindings?.stats, rules)
    walkTo('b')
    expect(s.present).toEqual([])
    expect(values()['escort-offer']).toBe(0)
  })

  it('Core: trouble on the road makes its foes, gone once down', () => {
    const rules = partyOf(core)
    const { session } = startTrip({ system: core, location: 'a', seed: 'x' })
    const trouble = rollUntil('core/table.trouble', 'foes', {})
    const count = Number(trouble.text!.split(' ')[0])
    let s = applyResult(session, trouble.value, {}, rules)
    expect(s.present).toHaveLength(count)
    // As many as the table's own roll (`1d3!1`), numbered when more than one.
    expect(s.present![0].character).toMatchObject({
      name: count > 1 ? 'Foe 1' : 'Foe',
      sheet: 'core/character',
    })
    s = applyResult(s, { effects: { 'present.foe.values.health': '=0' } }, {}, rules)
    const oracle = createOracleEngine({ registry, random: seeded(2) })
    const food = s.party!.values.food
    const done = stepTrip({ system: core, world: heath, oracle }, s, { type: 'moment', at: '' })
    expect(done.state.present).toEqual([])
    // Each one that fell is searched as it leaves: a day's food on a 5 or a 6.
    const found = done.entries.filter(
      (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'core/fallen',
    )
    expect(found).toHaveLength(count)
    const days = found.filter((e) => e.text === "A day's food").length
    expect(done.state.party!.values.food).toBe(food + days)
  })

  it('the fallen leave gear worn down: the newest one given, not the one already held', () => {
    // Core's dented shield, to a character already holding one whole.
    const coreRules = partyOf(core)
    const hero = newMember(coreRules, { id: 'ana', name: 'Ana' }, BARE)
    let c = startTrip({ system: core, location: 'a', members: [hero], seed: 'x' }).session
    c = applyResult(c, { effects: { 'party.items.shield': 1 } }, {}, coreRules)
    const dented = rollUntil('core/table.fallen', 'shield', {})
    c = applyResult(c, dented.value, {}, coreRules)
    expect(c.members![0].items!.map((i) => [i.id, i.count, i.fields.wear])).toEqual([
      ['shield', 1, 6],
      ['shield', 1, 4],
    ])
    // The Grey Marches' restless dead: a mail shirt rusted a step, the one worn untouched.
    const rules = partyOf(marches)
    const kael = newMember(rules, { id: 'kael', name: 'Kael' }, BARE)
    let s = startTrip({ system: marches, location: 'a', members: [kael], seed: 'x' }).session
    s = applyResult(s, { effects: { 'party.items.mail': 1 } }, {}, rules)
    const rusted = rollUntil('grey-marches/table.fallen', 'barrow-mail', {
      acting: { tags: ['undead'] },
    })
    s = applyResult(s, rusted.value, {}, rules)
    const mails = s.members![0].items!.filter((i) => i.id === 'mail')
    // No room for it on the body (a mail fills it), the only place it fits: in no place.
    expect(mails.map((i) => [i.place, i.fields.wear])).toEqual([
      ['body', 8],
      [undefined, 6],
    ])
  })

  it("the fallen's things with tags of their own: Core's dented shield, the Marches' barrow-curse lifted at a shrine", () => {
    // Core: the dented shield given its own tag, beside a whole one; no trader buys it.
    const coreRules = partyOf(core)
    const hero = newMember(coreRules, { id: 'ana', name: 'Ana' }, BARE)
    let c = startTrip({ system: core, location: 'a', members: [hero], seed: 'x' }).session
    c = applyResult(c, { effects: { 'party.items.shield': 1 } }, {}, coreRules)
    c = applyResult(c, rollUntil('core/table.fallen', 'shield', {}).value, {}, coreRules)
    expect(c.members![0].items!.map((i) => [i.key, i.tags])).toEqual([
      ['shield', ['armour']],
      ['shield-2', ['armour', 'dented']],
    ])
    c = applyResult(c, { effects: { 'present.trader': 1 } }, {}, coreRules)
    const market = {
      system: core,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(1) }),
    }
    // Sold: only the whole one is offered.
    const selling = stepTrip(market, { ...c, acting: 'ana' }, { type: 'action', id: 'sell' })
    expect(selling.state.travel.waiting).toMatchObject({ ask: 'ware', choices: ['shield'] })
    const sold = stepTrip(market, selling.state, { type: 'resume', choice: 'shield' })
    expect(sold.state.members![0].items!.map((i) => i.key)).toEqual(['shield-2'])

    // The Grey Marches: the barrow mail, cursed by a tag of its own, chills whoever carries it.
    const rules = partyOf(marches)
    const kael = newMember(rules, { id: 'kael', name: 'Kael' }, BARE)
    const shrine = { ...heath, place: () => ({ terrain: 'heath', tags: ['shrine'] }) }
    let s = startTrip({
      system: marches,
      location: 'a',
      members: [kael],
      seed: 'x',
      time: 9 * 60,
    }).session
    s = applyResult(s, { effects: { 'party.items.hunting-bow': 1 } }, {}, rules)
    const cursed = rollUntil('grey-marches/table.fallen', 'barrow-mail', {
      acting: { tags: ['undead'] },
    })
    s = applyResult(s, cursed.value, {}, rules)
    const mail = s.members![0].items!.find((i) => i.id === 'mail')!
    expect([mail.place, mail.tags]).toEqual(['body', ['armour', 'barrow-cursed']])
    const sheet = rules.sheet!.def
    expect(characterFacts(s.members![0], sheet).conditions).toContain('grave-chill')
    // At a shrine, on the altar: the curse lifted, that mail's tag gone; Grave-chill with it.
    const at = {
      system: marches,
      world: shrine,
      oracle: createOracleEngine({ registry, random: seeded(1) }),
    }
    // The player chooses here (not the computer), and the shrine's checks wait.
    s = { ...s, choosesForMe: undefined, acting: 'kael' }
    const laying = stepTrip(at, s, { type: 'action', id: 'hallow' })
    // What may go on the altar: the cursed mail and the bow, never the rations.
    expect(laying.state.travel.waiting).toMatchObject({
      ask: 'thing',
      choices: ['hunting-bow', 'mail'],
    })
    const lifted = stepTrip(at, laying.state, { type: 'resume', choice: 'mail' })
    const after = lifted.state.members![0]
    expect(after.items!.find((i) => i.key === 'mail')!.tags).toEqual(['armour'])
    expect(characterFacts(after, sheet).conditions).not.toContain('grave-chill')
    expect(lifted.entries.some((e) => e.code === 'ITEM_TAGGED')).toBe(true)
    // A step after the one that changed its tags sees them changed.
    const told = (r: typeof lifted) =>
      r.entries
        .filter((e) => e.code === 'SAID')
        .map((e) => (e.data?.text as { en?: string } | undefined)?.en)
    expect(told(lifted)).toContain('The cold has gone out of it.')
    // Another trip, a bow in hand (the rations it starts with put down): hallowed, a relic in
    // hand, its blows hallowed.
    let held: SessionState = {
      ...startTrip({
        system: marches,
        location: 'a',
        members: [newMember(rules, { id: 'kael', name: 'Kael' }, BARE)],
        seed: 'y',
        time: 9 * 60,
      }).session,
      choosesForMe: undefined,
      acting: 'kael',
    }
    held = applyResult(
      held,
      { effects: { 'characters.kael.items.ration': -2, 'characters.kael.items.hunting-bow': 1 } },
      {},
      rules,
    )
    expect(held.members![0].items!.map((i) => [i.key, i.place])).toEqual([['hunting-bow', 'hands']])
    const hallowing = stepTrip(at, held, { type: 'action', id: 'hallow' })
    const blessed = stepTrip(at, hallowing.state, { type: 'resume', choice: 'hunting-bow' })
    const hand = blessed.state.members![0]
    expect(hand.items![0].tags).toEqual(['weapon', 'hallowed'])
    expect([...told(hallowing), ...told(blessed)]).toContain('It is warm to the touch: hallowed.')
    expect(valuesNow(sheet, hand)['relic-in-hand']).toBe(1)
  })

  it('the Grey Marches: the fallen are stripped as they leave, by who they were', () => {
    const rules = partyOf(marches)
    const members = [newMember(rules, { id: 'kael', name: 'Kael' }, BARE)]
    const { session } = startTrip({ system: marches, location: 'a', members, seed: 'x' })
    const hills = { ...heath, place: () => ({ terrain: 'hills', fields: { danger: '4' } }) }
    const bandits = rollUntil(
      'grey-marches/table.encounter',
      'bandits',
      tripFacts({ system: marches, world: hills }, session),
    )
    let s = applyResult(session, bandits.value, marches.bindings?.stats, rules)
    const count = Number(bandits.text!.split(' ')[0])
    // What they carry: each its rations (1d2 a bandit, 2 the chief).
    const carried = s.present!.reduce(
      (n, p) =>
        n + (p.character.items ?? []).reduce((m, i) => m + (i.id === 'ration' ? i.count : 0), 0),
      0,
    )
    const rations = () =>
      (
        tripFacts({ system: marches, world: hills }, s).party as {
          items: Record<string, { count: number }>
        }
      ).items.ration.count
    const before = { silver: s.party!.values.silver, rations: rations() }
    // All of them struck down at once.
    s = applyResult(s, { effects: { 'present.all.values.health': '=0' } }, {}, rules)
    const oracle = createOracleEngine({ registry, random: seeded(4) })
    const done = stepTrip({ system: marches, world: hills, oracle }, s, { type: 'moment', at: '' })
    s = done.state
    expect(s.present).toEqual([])
    const texts = done.entries
      .filter((e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'grey-marches/fallen')
      .map((e) => e.text!)
    // The bandits' purses, the chief's hoard (the treasure rolled on), every ration taken.
    expect(texts.filter((t) => t.startsWith('A purse of '))).toHaveLength(count - 1)
    expect(texts.filter((t) => t.startsWith('The chief’s hoard'))).toHaveLength(1)
    expect(rations()).toBe(before.rations + carried)
    expect(s.party!.values.silver).toBeGreaterThan(before.silver)
  })
})

describe('beset by foes', () => {
  // Two places a step apart, nothing on the way.
  const road: TravelWorld = {
    km: () => 1,
    place: () => ({ terrain: 'plains' }),
    neighbors: (id) => (id === 'a' ? ['b'] : ['a']),
    distance: () => 1,
    connections: () => ['road'],
  }

  it('the Grey Marches: an outrider of the Vale rides with the Company in its lands, fights at its side, turns back beyond them', () => {
    // a and b in the Vale, c beyond it; the Vale thinks well of the Company.
    const vale: TravelWorld = {
      km: () => 1,
      place: (id) => ({ terrain: 'plains', region: id === 'c' ? 'The Heath' : 'Ashford Vale' }),
      neighbors: (id) => (id === 'a' ? ['b'] : id === 'b' ? ['a', 'c'] : ['b']),
      distance: () => 1,
      connections: () => ['road'],
    }
    const facts = { factions: { 'the-vale': { values: { reputation: 2 } } } }
    const options = {
      system: marches,
      world: vale,
      facts,
      oracle: createOracleEngine({ registry, random: seeded(5) }),
    }
    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: people(marches),
      seed: 'o',
      time: 9 * 60,
    })
    let s = applyResult(session, { effects: { 'present.vale-rider': 2 } }, {}, partyOf(marches))
    expect(tripAvailability(options, s)['ask-outrider']).toBeUndefined()
    // Not while the Vale thinks ill of them.
    const cold = { ...options, facts: { factions: { 'the-vale': { values: { reputation: 0 } } } } }
    expect(tripAvailability(cold, s)['ask-outrider']).toMatchObject({ condition: 'when' })
    s = stepTrip(options, s, { type: 'action', id: 'ask-outrider' }).state
    const allies = (st: SessionState) =>
      (st.present ?? []).filter((p) => p.side === 'party').map((p) => [p.character.id, p.at])
    expect(allies(s)).toEqual([['vale-outrider', 'a']])
    expect(s.present!.filter((p) => p.character.template?.id === 'vale-rider')).toHaveLength(1)
    expect(tripAvailability(options, s)['ask-outrider']).toMatchObject({ condition: 'when' })
    // A fight: two bandits, one each for Kael and Mara, the outrider set against nobody but
    // still going for one of them (the next standing); foes aim at the companions or at it.
    let fought = stepTrip(
      options,
      // The patrol rode on (with one here, Stand and fight waits); the outrider, though it's
      // of the Vale too, isn't one of those met (`present.tags` leaves it out).
      applyResult(
        s,
        { effects: { 'present.bandit': 3, 'present.vale-rider': '=0' } },
        {},
        partyOf(marches),
      ),
      { type: 'action', id: 'stand' },
    )
    const all: JournalEntry[] = [...fought.entries]
    const first = fought.state.encounter?.order
    for (let turn = 0; turn < 80 && fought.state.encounter; turn++) {
      const foe = fightersHere(fought.state)[0]?.character.id
      fought = stepTrip(options, fought.state, { type: 'action', id: 'strike', with: { foe } })
      if (fought.state.travel.waiting)
        fought = stepTrip(options, fought.state, { type: 'resume', choice: foe })
      all.push(...fought.entries)
    }
    const turns = all.filter((e) => e.code === 'ENCOUNTER_TURN')
    const its = turns.filter((e) => e.data?.id === 'vale-outrider')
    expect(its.length).toBeGreaterThan(0)
    for (const t of its) expect(String(t.data?.target)).toMatch(/^bandit/)
    expect(
      all.some((e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'grey-marches/outrider-turn'),
    ).toBe(true)
    // One each, in the fight's order: the first bandit to act goes for Kael, the second for
    // Mara, the third for the outrider (the next one standing, if that one fell).
    const bandits = (first ?? []).filter((id) => id.startsWith('bandit'))
    const aimedAt = (id: string) => turns.find((e) => e.data?.id === id)?.data?.target
    const side = ['kael', 'mara', 'vale-outrider']
    bandits.forEach((id, k) => {
      if (aimedAt(id) !== undefined) expect(side.slice(k)).toContain(aimedAt(id))
    })
    expect(aimedAt(bandits[0])).toBe('kael')
    // In the Vale's lands it rides along; beyond them it turns back, gone.
    s = stepTrip(options, s, { type: 'setDestination', place: 'b' }).state
    s = stepTrip(options, s, { type: 'action', id: 'march' }).state
    expect(s.travel.location).toBe('b')
    expect(allies(s)).toEqual([['vale-outrider', 'b']])
    s = stepTrip(options, s, { type: 'setDestination', place: 'c' }).state
    s = stepTrip(options, s, { type: 'action', id: 'march' }).state
    expect(s.travel.location).toBe('c')
    expect(allies(s)).toEqual([])
  })

  it('Core: no moving on, exploring or resting beside a foe, until the party gets away', () => {
    const options = { system: core, world: road }
    const { session } = startTrip({ system: core, location: 'a', seed: 'b', time: 9 * 60 })
    let s = settleTrip(
      options,
      applyResult(session, { effects: { 'present.foe': 1 } }, {}, partyOf(core)),
    ).state
    const open = tripAvailability(options, s)
    expect(open.travel).toEqual({ value: 'beset', who: 'party' })
    expect(open.explore).toEqual({ value: 'beset', who: 'party' })
    expect(open.rest).toEqual({ value: 'beset', who: 'party' })
    // No characters: no fight, the button says why.
    expect(open.fight).toMatchObject({ condition: 'needs' })
    expect(open['get-away']).toBeUndefined()
    expect(open.run).toBeUndefined()
    const beset = s
    // Running costs nothing, but the foe follows to the next place: beset there again.
    s = stepTrip(options, beset, { type: 'action', id: 'run' }).state
    expect(tripAvailability(options, s).travel).toBeUndefined()
    s = stepTrip(options, s, { type: 'setDestination', place: 'b' }).state
    let walked = stepTrip(options, s, { type: 'action', id: 'march' })
    expect(walked.state.travel.location).toBe('b')
    expect(walked.state.present!.map((p) => p.at)).toEqual(['b'])
    expect(walked.entries.some((e) => e.code === 'PRESENT_FOLLOWED')).toBe(true)
    expect(tripAvailability(options, walked.state).travel).toEqual({ value: 'beset', who: 'party' })
    // Getting away costs a day's food, and the foe stays behind.
    const food = beset.party!.values.food
    s = stepTrip(options, beset, { type: 'action', id: 'get-away' }).state
    expect(s.party!.conditions).toHaveProperty('got-away')
    expect(s.party!.values.food).toBe(food - 1)
    expect(tripAvailability(options, s).travel).toBeUndefined()
    // On to the next place: getting away is over there; the foe stays behind.
    s = stepTrip(options, s, { type: 'setDestination', place: 'b' }).state
    walked = stepTrip(options, s, { type: 'action', id: 'march' })
    s = walked.state
    expect(s.travel.location).toBe('b')
    expect(s.present!.map((p) => p.at)).toEqual(['a'])
    expect(walked.entries.some((e) => e.code === 'PRESENT_FOLLOWED')).toBe(false)
    expect(s.party!.conditions).not.toHaveProperty('got-away')
    expect(tripAvailability(options, s).travel).toBeUndefined()
  })

  it('the Grey Marches: a foe besets the Company, a traveller doesn’t; falling back lets it march away', () => {
    const options = { system: marches, world: road }
    const { session } = startTrip({ system: marches, location: 'a', seed: 'b', time: 9 * 60 })
    const rules = partyOf(marches)
    const traveller = applyResult(session, { effects: { 'present.traveller': 1 } }, {}, rules)
    expect(tripAvailability(options, settleTrip(options, traveller).state).travel).toBeUndefined()
    let s = settleTrip(
      options,
      applyResult(session, { effects: { 'present.bandit': 1 } }, {}, rules),
    ).state
    const open = tripAvailability(options, s)
    for (const id of ['travel', 'camp', 'forage', 'look-for-tracks'])
      expect(open[id]).toEqual({ value: 'beset', who: 'party' })
    // Without companions: no fight, but driving them off is open.
    expect(open.stand).toMatchObject({ condition: 'needs' })
    expect(open['drive-off']).toBeUndefined()
    // Given ground (as Fall back leaves it): it may march away, and it's over at the next place.
    s = {
      ...s,
      party: { ...s.party!, conditions: { ...s.party!.conditions, 'gave-ground': { left: 1 } } },
    }
    s = settleTrip(options, s).state
    expect(tripAvailability(options, s).travel).toBeUndefined()
    s = stepTrip(options, s, { type: 'setDestination', place: 'b' }).state
    for (let i = 0; i < 4 && s.travel.location !== 'b'; i++) {
      for (const c of s.travel.pendingChecks)
        s = stepTrip(options, s, { type: 'resolveCheck', id: c.id }).state
      s = stepTrip(options, s, { type: 'action', id: 'march', with: { until: 'place' } }).state
    }
    expect(s.travel.location).toBe('b')
    expect(s.party!.conditions).not.toHaveProperty('gave-ground')
    // The bandit followed (on foot, still hostile): beset again.
    expect(s.present!.map((p) => [p.character.id, p.at])).toEqual([['bandit', 'b']])
    expect(tripAvailability(options, s).travel).toEqual({ value: 'beset', who: 'party' })
  })

  it('the Grey Marches: a bandit can’t follow the Company on horseback; wolves stop for meat', () => {
    const options = { system: marches, world: road }
    const rules = partyOf(marches)
    const { session } = startTrip({ system: marches, location: 'a', seed: 'b', time: 9 * 60 })
    const away = (from: SessionState) => {
      let s: SessionState = {
        ...from,
        party: {
          ...from.party!,
          conditions: { ...from.party!.conditions, 'gave-ground': { left: 1 } },
        },
      }
      s = settleTrip(options, s).state
      s = stepTrip(options, s, { type: 'setDestination', place: 'b' }).state
      for (let i = 0; i < 4 && s.travel.location !== 'b'; i++) {
        for (const c of s.travel.pendingChecks)
          s = stepTrip(options, s, { type: 'resolveCheck', id: c.id }).state
        s = stepTrip(options, s, { type: 'action', id: 'march', with: { until: 'place' } }).state
      }
      expect(s.travel.location).toBe('b')
      return s
    }
    // Riding away: the bandit is left behind, and gone (the bestiary's `behind: leave`).
    const bandit = settleTrip(
      options,
      applyResult(session, { effects: { 'present.bandit': 1 } }, {}, rules),
    ).state
    const ridden = away({ ...bandit, travel: { ...bandit.travel, mode: 'horse' } })
    expect(ridden.present ?? []).toEqual([])
    // Wolves follow, until meat is thrown to them: two rations, and they gorge.
    let wolves = settleTrip(
      options,
      applyResult(
        session,
        { effects: { 'present.grey-wolf': 2, 'party.items.ration': 4 } },
        {},
        rules,
      ),
    ).state
    expect(away(wolves).present!.map((p) => p.at)).toEqual(['b', 'b'])
    const rations = (st: SessionState) =>
      (tripFacts(options, st).party as { items: { ration: { count: number } } }).items.ration.count
    const before = rations(wolves)
    expect(tripAvailability(options, wolves)['throw-meat']).toBeUndefined()
    wolves = stepTrip(options, wolves, { type: 'action', id: 'throw-meat' }).state
    expect(wolves.present!.every((p) => 'fed' in p.character.conditions)).toBe(true)
    expect(rations(wolves)).toBe(before - 2)
    // No longer hostile: the Company isn't beset, and marches off without them.
    expect(tripAvailability(options, wolves).travel).toBeUndefined()
    expect(tripAvailability(options, wolves)['throw-meat']).toBeDefined()
    expect(away(wolves).present ?? []).toEqual([])
  })

  it('the Grey Marches: bandits met kindly don’t beset the Company, until it stands and fights', () => {
    const options = { system: marches, world: road }
    const rules = partyOf(marches)
    const members = [newMember(rules, { id: 'kael', name: 'Kael' }, BARE)]
    const { session } = startTrip({ system: marches, location: 'a', members, seed: 'b' })
    const hills = { ...road, place: () => ({ terrain: 'hills', fields: { danger: '4' } }) }
    const facts = tripFacts({ system: marches, world: hills }, session)
    /** The bandits, their reaction `how` (its text, read without its styles: `[**hostile**]{red}`). */
    const met = (how: RegExp) => {
      for (let seed = 1; seed < 400; seed++) {
        const out = createOracleEngine({ registry, random: seeded(seed) }).resolve(
          'grey-marches/table.encounter',
          facts,
        ).resolution
        if (out.entry === 'bandits' && how.test(plainText(out.text!)))
          return settleTrip(options, applyResult(session, out.value, {}, rules)).state
      }
      throw new Error(`no bandits ${how}`)
    }
    // Hostile: every one of them is, and the Company is beset.
    const hostile = met(/they are hostile$/)
    expect(hostile.present!.every((p) => 'hostile' in p.character.conditions)).toBe(true)
    expect(tripAvailability(options, hostile).travel).toEqual({ value: 'beset', who: 'party' })
    // Met kindly: none of them is hostile (the reaction's effect reaches those the same entry
    // makes), and the Company may march on, or talk.
    let s = met(/they are (friendly|willing to talk|eager to help)$/)
    expect(s.present!.length).toBeGreaterThanOrEqual(2)
    expect(s.present!.some((p) => 'hostile' in p.character.conditions)).toBe(false)
    expect(s.party!.conditions).not.toHaveProperty('beset')
    expect(tripAvailability(options, s).travel).toBeUndefined()
    // Steel out: they're hostile again, and the fight is on.
    s = stepTrip(options, s, { type: 'action', id: 'stand' }).state
    expect(s.present!.every((p) => 'hostile' in p.character.conditions)).toBe(true)
    expect(s.party!.conditions).toHaveProperty('beset')
  })
})

describe('the bundled packs fight in turns', () => {
  /** Plays a fight to its end: each companion's turn a Strike one down at the first foe here. */
  function fight(
    system: typeof marches,
    start: string,
    seed: string,
    /** More to begin with (`characters.kael.values.xp: 2`). */
    more: Record<string, number> = {},
  ) {
    const { session } = startTrip({
      system,
      location: 'a',
      members: people(system),
      seed,
      time: 9 * 60,
    })
    const options = {
      system,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(2) }),
    }
    let s = applyResult(
      session,
      { effects: { 'present.bandit': 2, 'present.foe': 2, ...more } },
      {},
      partyOf(system),
    )
    const lines: string[] = []
    const all: JournalEntry[] = []
    let done = stepTrip(options, s, { type: 'action', id: start })
    // The party beset by the foes here (its sheet's condition, held by itself): said as the
    // step begins, before the fight's own lines (and again as it ends, if the fight does).
    const beset = done.entries.filter((e) => /conditions\.beset$/.test(String(e.data?.path)))
    expect(beset.length).toBeGreaterThanOrEqual(1)
    done = { ...done, entries: done.entries.filter((e) => !beset.includes(e)) }
    const first = done.state.encounter?.order ?? []
    for (let turn = 0; turn < 60 && done.state.encounter; turn++) {
      lines.push(...done.entries.map((e) => e.code))
      all.push(...done.entries)
      s = done.state
      // Something else asked (an outlaw at 1 health begging for mercy): its first answer.
      if (s.travel.waiting) {
        done = stepTrip(options, s, { type: 'resume' })
        continue
      }
      const foe = s.present!.find((p) => p.at === s.travel.location)!.character.id
      done = stepTrip(options, s, { type: 'action', id: 'strike', with: { foe } })
      // Its ask: who to strike, answered with the one given.
      if (done.state.travel.waiting)
        done = stepTrip(options, done.state, { type: 'resume', choice: foe })
    }
    lines.push(...done.entries.map((e) => e.code))
    all.push(...done.entries)
    return { state: done.state, lines, first, all }
  }

  it('the Grey Marches: Stand and fight, turns by what each one rolls, foes whose nerve breaks, over when none is left', () => {
    // (The example maps aren't loaded here.)
    expect(problems.filter((p) => !/\.(maps|startMaps)\./.test(p.at ?? ''))).toEqual([])
    expect(marches.encounter?.order).toEqual({
      by: 'participant',
      value: { party: '{{1d6 + acting.values.stealth}}', foes: '{{1d6 + acting.values.harm}}' },
      each: 'round',
    })
    const { state, lines } = fight(marches, 'stand', 'i')
    expect(lines[0]).toBe('ACTION_TAKEN')
    expect(lines).toContain('ENCOUNTER_STARTED')
    expect(lines.filter((l) => l === 'ENCOUNTER_TURN').length).toBeGreaterThan(2)
    // Kael rolls 1d6 and his Stealth (3), Mara 1d6 and hers (0), each bandit 1d6 and its Harm.
    const order = fight(marches, 'stand', 'i').first
    expect(order).toEqual(['kael', 'bandit', 'mara', 'bandit-2'])
    // Its end is a moment (Mind the mail's and A name made's), heard right after it; nobody
    // wears armour here.
    const ended = lines.indexOf('ENCOUNTER_ENDED')
    expect(lines[ended + 1]).toBe('MOMENT_REACHED')
    expect(state.encounter).toBeUndefined()
    expect(state.present?.filter((p) => p.at === state.travel.location) ?? []).toEqual([])
    // Rounds of a minute: time went on as the rounds came.
    const rounds = lines.filter((l) => l === 'ENCOUNTER_ROUND').length
    expect(state.travel.time).toBeGreaterThanOrEqual(9 * 60 + rounds - 1)
  })

  it("a foe's nerve breaks on its turn: 2d6 over its Morale and it runs", () => {
    let ran = 0
    const broke: JournalEntry[] = []
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const { lines, all } = fight(marches, 'stand', seed)
      ran += lines.filter((l) => l === 'PRESENT_LEFT').length
      broke.push(
        ...all.filter((e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'nerve-breaks'),
      )
    }
    expect(ran).toBeGreaterThan(0)
    // Why it broke is seen: the 2d6 its rule rolled, every die, over the Morale (7 at least).
    expect(broke.length).toBeGreaterThan(0)
    for (const e of broke) {
      const [dice] = e.data!.rolled as DiceResult[]
      expect(dice).toMatchObject({ expression: '2d6' })
      expect(dice!.terms.length).toBeGreaterThan(0)
      expect(dice!.total).toBeGreaterThan(6)
    }
  })

  it('Core: Fight, the party first, a Strike on each turn, over when no foe is left', () => {
    expect(core.encounter).toEqual({
      order: { by: 'side', first: 'party' },
      actions: ['strike', 'swing-wide', 'win-over', 'call-likeness', 'dig-deep', 'press-on'],
      free: { actions: ['dig-deep', 'press-on'], most: '1' },
      aim: 'party.fighters.random',
      alliesAim: 'present.fighters.random',
      standoff: { closes: ['camp', 'rest'] },
      foes: 'table.foe-turn',
      allies: 'table.ally-turn',
      aimWhere: { not: { 'characters[candidate].conditions': 'down' } },
      ends: {
        any: [{ 'present.fighters.count': 0 }, { 'party.highest.values.health': { lte: 0 } }],
      },
      skip: { 'acting.conditions': 'staggered' },
    })
    const { state, lines } = fight(core, 'fight', 'c')
    expect(lines.slice(0, 4)).toEqual([
      'ACTION_TAKEN',
      'SAID',
      'ENCOUNTER_STARTED',
      'ENCOUNTER_ROUND',
    ])
    // The round's moment (Core's _A new round_: whoever ducked may duck again), then a turn.
    expect(lines.slice(4, lines.indexOf('ENCOUNTER_TURN'))).toEqual([
      'MOMENT_REACHED',
      'ACTION_TAKEN',
    ])
    expect(lines).toContain('ENCOUNTER_ENDED')
    expect(state.encounter).toBeUndefined()
  })

  it('Core: the hound called runs with the party, fights on its side and bites on its own turns', () => {
    const { session } = startTrip({
      system: core,
      location: 'a',
      members: people(core),
      seed: 'h',
      time: 9 * 60,
    })
    const options = {
      system: core,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(4) }),
    }
    let done = stepTrip(options, session, { type: 'action', id: 'call-hound' })
    expect(done.state.present?.map((p) => [p.character.id, p.side])).toEqual([['hound', 'party']])
    // Once a day, and not while one runs with them.
    expect(tripAvailability(options, done.state)['call-hound']).toBeDefined()
    let s = applyResult(done.state, { effects: { 'present.foe': 3 } }, {}, partyOf(core))
    done = stepTrip(options, s, { type: 'action', id: 'fight' })
    expect(done.state.encounter?.order).toEqual(['kael', 'mara', 'hound', 'foe', 'foe-2', 'foe-3'])
    const all: JournalEntry[] = [...done.entries]
    for (let turn = 0; turn < 60 && done.state.encounter; turn++) {
      s = done.state
      const foe = fightersHere(s)[0]?.character.id
      done = stepTrip(options, s, { type: 'action', id: 'strike', with: { foe } })
      all.push(...done.entries)
    }
    expect(done.state.encounter).toBeUndefined()
    const bites = all.filter(
      (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'core/hound-turn',
    )
    expect(bites.length).toBeGreaterThan(0)
    // The hound's turns are its own, aimed at a foe; the foes' at one of the party or the hound.
    const turns = all.filter((e) => e.code === 'ENCOUNTER_TURN')
    for (const t of turns.filter((e) => e.data?.id === 'hound'))
      expect(String(t.data?.target)).toMatch(/^foe/)
    for (const t of turns.filter((e) => /^foe/.test(String(e.data?.id)) && e.data?.target))
      expect(['kael', 'mara', 'hound']).toContain(t.data?.target)
  })

  it('Core: a foe’s blow waits for the player to choose how to take it; ducking is once a round', () => {
    const { session } = startPaced({
      system: core,
      location: 'a',
      members: people(core),
      seed: 'duck',
      time: 9 * 60,
    })
    const options = {
      system: core,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(7) }),
    }
    let s = applyResult(
      { ...session, foesAtOnce: true },
      { effects: { 'present.foe': 6 } },
      {},
      partyOf(core),
    )
    let done = stepTrip(options, s, { type: 'action', id: 'fight' })
    const asked: { who: string; round: number; offered: string[] }[] = []
    let ducks = 0
    for (let turn = 0; turn < 80 && done.state.encounter; turn++) {
      s = done.state
      const waiting = s.yours?.find((y) => y.choice)
      if (waiting) {
        const choice = waiting.choice!
        const who = choice.by!
        asked.push({
          who,
          round: s.encounter!.round,
          offered: choice.options.map((o) => o.key),
        })
        // Each choice with its guard: ducking one more than taking it.
        const guard = (key: string) => choice.options.find((o) => o.key === key)?.score
        expect(guard('duck')).toBe(guard('take')! + 1)
        expect(choice.best).toBe('duck')
        expect(waiting.dice).toBe('')
        // Nothing of the blow happened yet: it waits.
        const before = s.members!.find((m) => m.id === who)!.values.health
        done = stepTrip(options, s, { type: 'chosen', id: waiting.id, choice: 'duck' })
        ducks++
        // A sweep asks each of you in turn, and lands once all have said.
        if (done.state.yours?.some((y) => y.choice && y.id === waiting.id)) continue
        const after = done.state.members!.find((m) => m.id === who)!
        // Ducked (and back to 0 if a new round began in the same step).
        expect(done.entries.map((e) => e.data?.path)).toContain(`characters.${who}.values.ducked`)
        expect(after.values.health).toBeLessThanOrEqual(before)
        continue
      }
      const foe = fightersHere(s)[0]?.character.id
      if (!foe) break
      done = stepTrip(options, s, { type: 'action', id: 'strike', with: { foe } })
    }
    expect(ducks).toBeGreaterThan(1)
    // Asked only while a duck is left this round: never twice for one in a round.
    for (const a of asked) {
      expect(a.offered).toEqual(['take', 'duck'])
      expect(asked.filter((b) => b.who === a.who && b.round === a.round)).toHaveLength(1)
    }
    // And again in a later round, the duck back.
    const kael = asked.filter((a) => a.who === 'kael').map((a) => a.round)
    expect(new Set(kael).size).toBe(kael.length)
  })

  it('the Grey Marches: a blow that lands waits for how it’s met; each reaction in a round turns aside less, all again the next', () => {
    const asked: { who: string; round: number; duck: number; take: number; seed: number }[] = []
    const all: JournalEntry[] = []
    for (let seed = 1; seed <= 8; seed++) {
      const { session } = startPaced({
        system: marches,
        location: 'a',
        members: people(marches),
        seed: `meet-${seed}`,
        time: 9 * 60,
      })
      const options = {
        system: marches,
        world: heath,
        oracle: createOracleEngine({ registry, random: seeded(seed) }),
      }
      let s = applyResult(
        { ...session, foesAtOnce: true },
        { effects: { 'present.ember-rider': 3 } },
        {},
        partyOf(marches),
      )
      let done = stepTrip(options, s, { type: 'action', id: 'stand' })
      all.push(...done.entries)
      for (let turn = 0; turn < 80 && done.state.encounter; turn++) {
        s = done.state
        const waiting = s.yours?.find((y) => y.choice)
        if (waiting) {
          const score = (key: string) => waiting.choice!.options.find((o) => o.key === key)?.score
          asked.push({
            who: waiting.choice!.by!,
            round: s.encounter!.round,
            duck: score('duck')!,
            take: score('take')!,
            seed,
          })
          done = stepTrip(options, s, { type: 'chosen', id: waiting.id, choice: 'duck' })
        } else {
          const foe = fightersHere(s)[0]?.character.id
          if (!foe) break
          done = stepTrip(options, s, { type: 'action', id: 'strike', with: { foe } })
        }
        all.push(...done.entries)
      }
    }
    expect(asked.length).toBeGreaterThan(4)
    // Taking it whole turns nothing aside.
    for (const a of asked) expect(a.take).toBe(0)
    // The first duck of a round turns aside their whole Stealth (Kael 3, Mara 0); each after
    // it at least one less, down to none.
    const stealth: Record<string, number> = { kael: 3, mara: 0 }
    const byRound = new Map<string, number[]>()
    for (const a of asked) {
      const key = `${a.seed}|${a.who}|${a.round}`
      byRound.set(key, [...(byRound.get(key) ?? []), a.duck])
    }
    for (const [key, ducks] of byRound) {
      expect(ducks[0]).toBe(stealth[key.split('|')[1]!])
      for (let i = 1; i < ducks.length; i++)
        expect(ducks[i]).toBeLessThanOrEqual(Math.max(0, ducks[i - 1]! - 1))
    }
    expect([...byRound.values()].some((ducks) => ducks.length >= 2)).toBe(true)
    // The harm told is the harm taken: the blow less what was turned aside.
    const landed = all.filter((e) => e.code === 'ORACLE_RESULT' && /lands a/.test(e.text ?? ''))
    expect(landed.length).toBeGreaterThan(0)
    for (const e of landed) expect(e.text).toMatch(/: \d+ harm$/)
  })

  it('Core: with Always choose for me, the computer takes the best, and nothing waits', () => {
    const { session } = startPaced({
      system: core,
      location: 'a',
      members: people(core),
      seed: 'duck',
      time: 9 * 60,
    })
    const options = {
      system: core,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(7) }),
    }
    let s = applyResult(
      { ...session, foesAtOnce: true, choosesForMe: true },
      { effects: { 'present.foe': 3 } },
      {},
      partyOf(core),
    )
    let done = stepTrip(options, s, { type: 'action', id: 'fight' })
    const all = [...done.entries]
    for (let turn = 0; turn < 80 && done.state.encounter; turn++) {
      s = done.state
      expect(s.yours ?? []).toEqual([])
      const foe = fightersHere(s)[0]?.character.id
      done = stepTrip(options, s, { type: 'action', id: 'strike', with: { foe } })
      all.push(...done.entries)
    }
    expect(done.state.encounter).toBeUndefined()
    // The computer ducked: the first blow at each in a round.
    expect(
      all.some((e) => /^characters\.(kael|mara)\.values\.ducked$/.test(String(e.data?.path))),
    ).toBe(true)
  })

  it("Core: a foe's blow keeps the 1d6 its table asked for apart from the 1d3 of harm its row rolled", () => {
    const blow = rollUntil('core/foe-turn', 'blow', { encounter: { target: 'kael' } })
    // The 1d3 is rolled inside the row chosen of _How do you take the blow?_, its own node.
    const nodes = rolledNodes(blow)
    expect(nodes.map((n) => [n.source, n.results?.map((r) => r.expression)])).toEqual([
      ['core/foe-turn', ['1d6']],
      ['core/take-blow', ['1d3']],
    ])
    expect(nodes[1]?.inside).toBe(1)
  })

  it('Core: a fight won gives each one standing 1 experience; at 3, a level is ready, and at level 2, Tough', () => {
    const won = fight(core, 'fight', 'c')
    expect(won.state.present?.filter((p) => p.at === won.state.travel.location) ?? []).toEqual([])
    const standing = won.state.members!.filter((m) => (m.values.health as number) >= 1)
    expect(standing.length).toBeGreaterThan(0)
    for (const m of standing) expect(m.values).toMatchObject({ xp: 1, level: 1 })
    // Two already, and a third: a level is ready, taken on their card (the sheet's `advances`),
    // the experience spent, Tough learnt.
    const risen = fight(core, 'fight', 'c', {
      'characters.kael.values.xp': 2,
      'characters.mara.values.xp': 2,
    })
    const ready = risen.state.members!.filter((m) => advancesReady(core.sheet!.def, m).length > 0)
    expect(ready.length).toBeGreaterThan(0)
    const up = ready.map((m) => {
      expect(m.values).toMatchObject({ xp: 3, level: 1 })
      const out = advanceMember(core, core.sheet!, m, 'level-up', {
        seed: 's',
        chosen: { ability: ['tough'] },
      })
      expect(out.steps.find((x) => x.step.kind === 'choose')?.entries).toEqual(['tough'])
      expect(advancesReady(core.sheet!.def, out.character)).toEqual([])
      return out.character
    })
    expect(up.every((m) => m.values.level === 2)).toBe(true)
    for (const m of up) {
      expect(m.values.xp).toBe(0)
      expect(m.items?.map((i) => i.id)).toContain('tough')
      expect(m.values.tough).toBe(1)
    }
    // Or the experience spent on Guard (Train your guard): as much as they have, a point at a
    // time, the rest kept for the level.
    const keen = { ...ready[0]!, values: { ...ready[0]!.values, xp: 5, guard: 0 } }
    expect(advancesReady(core.sheet!.def, keen)).toEqual(['level-up', 'train'])
    const trained = advanceMember(core, core.sheet!, keen, 'train', {
      seed: 't',
      values: { guard: 1 },
    })
    expect(trained.character.values).toMatchObject({ guard: 1, xp: 3 })
    const sheetOf = advanceSheet(core.sheet!.def, 'train', keen)
    expect(buildProblems(sheetOf, { guard: 2 })).toContainEqual({
      code: 'ABOVE_MAX',
      value: 'guard',
      max: 1,
    })
  })

  it('both start their fights with actions of their own: Stand and fight, Call out, Fight, Pick a fight', () => {
    expect(fightStarters(marches.rules)).toEqual(['follow-tracks', 'stand', 'call-out'])
    expect(fightStarters(core.rules)).toEqual(['fight', 'pick-fight'])
  })

  it('both bring someone new to fight, asked whom (meet): made from the bestiary, then the fight', () => {
    for (const [system, id, template] of [
      [core, 'pick-fight', 'foe'],
      [marches, 'call-out', 'bandit'],
    ] as const) {
      const { session } = startTrip({
        system,
        location: 'a',
        members: people(system),
        seed: 'meet',
        time: 9 * 60,
      })
      const options = {
        system,
        world: heath,
        oracle: createOracleEngine({ registry, random: seeded(2) }),
      }
      const s: SessionState = { ...session, acting: 'kael' }
      // Nobody here: open all the same, asking whom.
      expect(tripAvailability(options, s)[id]).toBeUndefined()
      let done = stepTrip(options, s, { type: 'action', id })
      expect(done.state.travel.waiting).toMatchObject({ ask: 'foe', choices: [], meet: true })
      const draft = meetDraft(done.state, partyOf(system), template, 'x')!
      done = stepTrip(options, done.state, {
        type: 'met',
        character: { ...draft, name: 'Old Rook' },
      })
      expect(done.state.travel.waiting).toBeUndefined()
      expect(done.state.encounter).toBeDefined()
      expect(done.state.present?.map((p) => p.character.name)).toEqual(['Old Rook'])
      expect(done.entries.map((e) => e.code)).toEqual(
        expect.arrayContaining(['PRESENT_CAME', 'SAID', 'ENCOUNTER_STARTED']),
      )
      const said = done.entries.find((e) => e.code === 'SAID')!
      expect(JSON.stringify(said.data)).toContain('Old Rook')
      // In a fight, it isn't offered again.
      expect(tripAvailability(options, done.state)[id]).toBeDefined()
    }
  })

  it('foes act on their turns: Core’s blow, the Marches’ wolves going for the weakest', () => {
    // Core: each foe's turn rolls the system's table, a blow at one of the party (when a foe
    // still stands by its turn: in some fights the party fells them all first).
    const blows = ['c', 'd', 'e', 'f', 'g'].filter((seed) =>
      fight(core, 'fight', seed).lines.includes('ORACLE_RESULT'),
    )
    expect(blows.length).toBeGreaterThan(0)
    // The Grey Marches: wolves with their leader (without it they run) and a bandit; the
    // wolves roll their own table, the bandit the system's.
    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: people(marches),
      seed: 'w',
      time: 9 * 60,
    })
    const options = {
      system: marches,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(3) }),
    }
    let s = applyResult(
      session,
      { effects: { 'present.pack-leader': 1, 'present.grey-wolf': 2, 'present.bandit': 1 } },
      {},
      partyOf(marches),
    )
    // Mara is hurt: the wolves that bite go for her.
    s = {
      ...s,
      members: s.members!.map((m) =>
        m.id === 'mara' ? { ...m, values: { ...m.values, health: 1 } } : m,
      ),
    }
    const tables: unknown[] = []
    const bitten: unknown[] = []
    let done = stepTrip(options, s, { type: 'action', id: 'stand' })
    for (let turn = 0; turn < 12 && done.state.encounter; turn++) {
      for (const e of done.entries)
        if (e.code === 'ORACLE_RESULT') {
          tables.push(e.data?.table)
          const value = e.data?.value as Record<string, unknown>
          if (e.data?.table === 'grey-marches/wolf-turn' && value.target) bitten.push(value.target)
        }
      // The Company strikes the wolves of the pack (not its leader, or they'd run), so the
      // others get their turns.
      const here = done.state.present?.filter((p) => p.at === done.state.travel.location) ?? []
      const foe = (here.find((p) => p.character.id.startsWith('grey-wolf')) ?? here.at(-1))
        ?.character.id
      if (!foe) break
      done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe } })
      if (done.state.travel.waiting)
        done = stepTrip(options, done.state, { type: 'resume', choice: foe })
    }
    expect(tables).toContain('grey-marches/wolf-turn')
    expect(tables).toContain('grey-marches/foe-turn')
    // The first bite goes for her (once she falls, the next weakest is another).
    expect(bitten.length ? bitten[0] : 'mara').toBe('mara')
  })

  it("a blow at everyone: Core's sweep and the restless dead's chill, on each, read and rolled for each", () => {
    /** Plays a fight, foes rolled by hand with `total`, and the lines of `table`'s `row`. */
    const play = (
      system: typeof marches,
      foes: string,
      start: string,
      table: string,
      total: number,
      items = {},
    ) => {
      const { session } = startTrip({
        system,
        location: 'a',
        members: people(system),
        seed: 'x',
        time: 9 * 60,
      })
      const options = {
        system,
        world: heath,
        oracle: createOracleEngine({ registry, random: seeded(4) }),
      }
      // Three of them: the party fells two a round at most, so one is left to act.
      const brought = applyResult(
        { ...session, rollWay: 'foes' },
        { effects: { [foes]: 3, ...items } },
        {},
        partyOf(system),
      )
      let done = stepTrip(options, brought, { type: 'action', id: start })
      const hits: { target: string; effects: Record<string, number> }[] = []
      for (let turn = 0; turn < 12 && done.state.encounter; turn++) {
        for (const e of done.entries)
          if (e.code === 'ORACLE_RESULT' && e.data?.table === table)
            hits.push(e.data.value as (typeof hits)[number])
        if (hits.length) break
        // The player's rolls: the foe's table with the total chosen, the rest (the dice inside
        // what it fell on, each one's harm) rolled for them.
        const yours = done.state.yours?.[0]
        if (yours) {
          done = stepTrip(
            options,
            done.state,
            yours.table === table && !yours.given
              ? { type: 'rolled', id: yours.id, total }
              : { type: 'resolveCheck', id: yours.id },
          )
          continue
        }
        const foe = done.state.present?.find((p) => p.at === done.state.travel.location)?.character
          .id
        if (!foe) break
        done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe } })
        if (done.state.travel.waiting)
          done = stepTrip(options, done.state, { type: 'resume', choice: foe })
      }
      return hits
    }
    // Core: a 6 is the sweep, at both of you, each taking it their way (1d3, less their guard).
    const [sweep] = play(core, 'present.foe', 'fight', 'core/foe-turn', 6)
    for (const who of ['kael', 'mara']) {
      const lost = -Number(sweep!.effects[`characters.${who}.values.health`])
      expect(lost).toBeGreaterThanOrEqual(0)
      expect(lost).toBeLessThanOrEqual(3)
    }
    // The Grey Marches: a 5 is the grave's chill on all of the Company, 1d3 less each one's
    // armour: Kael's mail (2) leaves him at most 1.
    const chill = play(marches, 'present.barrow-dead', 'stand', 'grey-marches/dead-turn', 5, {
      'characters.kael.items.mail': 1,
    })
    expect(chill.map((h) => h.target)).toEqual(['kael', 'mara'])
    const [kael, mara] = chill.map((h) => -Number(Object.values(h.effects)[0]))
    expect(kael).toBeLessThanOrEqual(1)
    expect(mara).toBeGreaterThanOrEqual(1)
    expect(mara).toBeLessThanOrEqual(3)
  })

  it('the Grey Marches: foes rolled by hand, each turn waiting for the total the player rolled', () => {
    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: people(marches),
      seed: 'w',
      time: 9 * 60,
    })
    const options = {
      system: marches,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(3) }),
    }
    const s = applyResult(
      { ...session, rollWay: 'foes' },
      { effects: { 'present.pack-leader': 1, 'present.grey-wolf': 2, 'present.bandit': 1 } },
      {},
      partyOf(marches),
    )
    // The player's dice: a 6 for a wolf (it bites), a 1 for anyone else (it swings and misses).
    const asked: string[] = []
    const rows: string[] = []
    let done = stepTrip(options, s, { type: 'action', id: 'stand' })
    for (let turn = 0; turn < 30 && done.state.encounter; turn++) {
      for (const e of done.entries)
        if (e.code === 'ROLLED')
          for (const r of e.data?.rolls as { source: string; entry?: string; byHand?: true }[])
            if (r.byHand) rows.push(`${r.source}:${r.entry}`)
      const yours = done.state.yours?.[0]
      if (yours) {
        // A foe's turn (its table's dice, who rolls it); the party's own rolls, too.
        const foe = done.state.present?.some((p) => p.character.id === yours.who)
        if (foe) {
          expect(yours.dice).toBe('1d6')
          asked.push(yours.table)
        }
        const total = yours.table === 'grey-marches/wolf-turn' ? 5 : 1
        done = stepTrip(
          options,
          done.state,
          foe ? { type: 'rolled', id: yours.id, total } : { type: 'resolveCheck', id: yours.id },
        )
        continue
      }
      const here = done.state.present?.filter((p) => p.at === done.state.travel.location) ?? []
      const foe = (here.find((p) => p.character.id.startsWith('grey-wolf')) ?? here.at(-1))
        ?.character.id
      if (!foe) break
      done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe } })
      if (done.state.travel.waiting)
        done = stepTrip(options, done.state, { type: 'resume', choice: foe })
    }
    expect(asked).toContain('grey-marches/wolf-turn')
    expect(asked).toContain('grey-marches/foe-turn')
    expect(new Set(rows)).toEqual(
      new Set(['grey-marches/wolf-turn:bite', 'grey-marches/foe-turn:miss']),
    )
  })

  it("the Grey Marches: a foe's turn goes for one of you, chosen first, whose armour takes its roll down", () => {
    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: people(marches),
      seed: 'm',
      time: 9 * 60,
    })
    const options = {
      system: marches,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(6) }),
    }
    // Both in mail (armour 2): whoever it goes for, the swing is 1d6 - 2.
    const s = applyResult(
      { ...session, rollWay: 'foes', foesAtOnce: true },
      {
        effects: {
          'present.bandit': 1,
          'characters.kael.items.mail': 1,
          'characters.mara.items.mail': 1,
        },
      },
      {},
      partyOf(marches),
    )
    // Enraged, its nerve never breaks: its turn comes.
    const enraged = applyResult(
      s,
      { effects: { 'characters.bandit.conditions.enraged': true } },
      {},
      partyOf(marches),
    )
    let done = stepTrip(options, enraged, { type: 'encounter', what: 'start' })
    for (let turn = 0; turn < 20 && done.state.encounter; turn++) {
      const yours = done.state.yours?.[0]
      if (yours?.table === 'grey-marches/foe-turn') {
        const aimed = done.state.journal.findLast((e) => e.code === 'ENCOUNTER_TURN')
        expect(['kael', 'mara']).toContain(aimed?.data?.target)
        expect(yours.dice).toBe('1d6 - 2')
        return
      }
      // The companions' own blows: a 1, so the bandit lives to strike back.
      if (yours) done = stepTrip(options, done.state, { type: 'rolled', id: yours.id, total: 1 })
      else if (done.state.travel.waiting)
        done = stepTrip(options, done.state, { type: 'resume', choice: 'bandit' })
      else
        done = stepTrip(options, done.state, {
          type: 'action',
          id: 'strike',
          with: { foe: 'bandit' },
        })
    }
    throw new Error("the bandit's turn never came")
  })

  it('the Grey Marches: renown for a fight won, a rank risen at three times it, a knack learnt and used', () => {
    // A fight won: each companion still standing gains a renown.
    const won = fight(marches, 'stand', 'i')
    for (const m of won.state.members!.filter((m) => (m.values.health as number) >= 1))
      expect(m.values.renown).toBe(1)
    // Kael at three renown (rank 1): he may rise, and chooses what he gains on his card.
    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: people(marches),
      seed: 'k',
      time: 9 * 60,
    })
    const oracle = createOracleEngine({ registry, random: seeded(1) })
    const options = { system: marches, world: heath, oracle }
    const sheet = marches.sheet!
    const kaelOf = (s: SessionState) => s.members!.find((m) => m.id === 'kael')!
    const withValues = (s: SessionState, values: Record<string, number | string>) =>
      applyResult(
        s,
        {
          effects: Object.fromEntries(
            Object.entries(values).map(([k, v]) => [`characters.kael.values.${k}`, v]),
          ),
        },
        {},
        partyOf(marches),
      )
    const rise = (s: SessionState, rows = {}, chosen = {}) =>
      advanceMember(marches, sheet, kaelOf(s), 'rise', { seed: 'r', rows, chosen, oracle })
    const step = (made: ReturnType<typeof rise>, id: string) =>
      made.steps.find((x) => 'id' in x.step && x.step.id === id)
    const poor = withValues(session, { purse: '=0' })
    expect(advancesReady(sheet.def, kaelOf(poor))).toEqual([])
    const ready = withValues(poor, { renown: 3 })
    expect(advancesReady(sheet.def, kaelOf(ready))).toEqual(['rise'])
    // Learn from a master: his own purse on a rank of one skill, dearer the higher it goes, the
    // rest kept; one skill only, a rank at a time.
    const rich = withValues(poor, { purse: '=10', survival: '=1', pathfinding: '=0' })
    expect(advancesReady(sheet.def, kaelOf(rich))).toEqual(['master'])
    const taught = advanceMember(marches, sheet, kaelOf(rich), 'master', {
      seed: 'm',
      values: { survival: 2 },
    })
    expect(taught.character.values).toMatchObject({ survival: 2, purse: 4 })
    const lessons = advanceSheet(sheet.def, 'master', kaelOf(rich))
    expect(buildProblems(lessons, { survival: 2, pathfinding: 1 })).toContainEqual({
      code: 'TOO_MANY_HIGHER',
      higher: 1,
    })
    expect(buildProblems(lessons, { survival: 3 })).toContainEqual({
      code: 'ABOVE_MAX',
      value: 'survival',
      max: 2,
    })
    // The trip doesn't stop for it.
    const rested = stepTrip(options, ready, { type: 'action', id: 'rest' })
    expect(rested.state.travel.waiting).toBeUndefined()
    // Nothing chosen yet: the gains there are (his Stealth is at its top), the knack not asked.
    const blank = rise(ready)
    expect(step(blank, 'gain')?.rolled?.row).toBeUndefined()
    expect(step(blank, 'gain')?.rolled?.rows?.map((r) => r.id)).toEqual([
      'health',
      'survival',
      'pathfinding',
      'knack',
    ])
    expect(step(blank, 'knack')?.open).toBe(false)
    // The knacks he may learn at rank 2: all but Pathfinder (it needs rank 3).
    const learnt = rise(ready, { gain: 'knack' }, { knack: ['shieldwall'] })
    expect(step(learnt, 'knack')).toMatchObject({
      open: true,
      entries: ['woodwise', 'shieldwall', 'night-eyes'],
    })
    const kael = learnt.character
    expect(kael.values).toMatchObject({ rank: 2, renown: 0, shieldwall: 1 })
    expect(kael.items!.map((i) => [i.id, i.place])).toContainEqual(['shieldwall', 'knacks'])
    const done = {
      state: {
        ...rested.state,
        members: rested.state.members!.map((m) => (m.id === 'kael' ? kael : m)),
      },
    }
    // In a fight, on his turn, Shieldwall is his: braced, and a foe going for him rolls worse.
    let fought = stepTrip(
      options,
      applyResult(
        { ...done.state, foesAtOnce: true },
        { effects: { 'present.bandit': 1, 'characters.bandit.conditions.enraged': true } },
        {},
        partyOf(marches),
      ),
      { type: 'encounter', what: 'start' },
    )
    for (let i = 0; i < 10 && fought.state.acting !== 'kael'; i++)
      fought = stepTrip(options, fought.state, {
        type: 'action',
        id: 'strike',
        with: { foe: 'bandit' },
      })
    expect(fought.state.acting).toBe('kael')
    expect(tripAvailability(options, fought.state).shieldwall).toBeUndefined()
    fought = stepTrip(options, fought.state, { type: 'action', id: 'shieldwall' })
    const braced = fought.state.journal.find(
      (e) => e.code === 'CHANGED' && e.data?.path === 'characters.kael.conditions.braced',
    )
    expect(braced).toBeDefined()
    // Mara has no such knack: hidden on her turn.
    const mara = { ...fought.state, acting: 'mara' }
    expect(tripAvailability(options, mara).shieldwall).toBeDefined()
    // A skill at its top isn't offered: Kael, at Pathfinding and Stealth 3, has only Survival
    // left; nor a knack he has already.
    const topped = withValues(done.state, {
      renown: 6,
      pathfinding: '=3',
      stealth: '=3',
      survival: '=2',
    })
    const again = rise(topped, { gain: 'survival' })
    expect(step(again, 'gain')?.rolled?.rows?.map((r) => r.id)).toEqual([
      'health',
      'survival',
      'knack',
    ])
    expect(again.character.values).toMatchObject({ rank: 3, survival: 3, pathfinding: 3 })
    expect(step(rise(topped, { gain: 'knack' }), 'knack')?.entries).toEqual([
      'woodwise',
      'night-eyes',
    ])
  })

  it('the Grey Marches: a Woodwise companion finds the way under the trees with advantage', () => {
    const oracle = createOracleEngine({ registry, random: seeded(1) })
    const mode = (context: Record<string, unknown>) =>
      oracle.resolve('grey-marches/getting-lost', context).resolution.mode
    const forest = { place: { terrain: 'forest' }, trip: { weather: 'clear' } }
    expect(mode(forest)).toBeUndefined()
    expect(mode({ ...forest, party: { highest: { values: { woodwise: 1 } } } })).toBe(
      'core/advantage',
    )
  })

  it('the Grey Marches: night eyes, a knack switched on and off, save a torch for a step of nerve', () => {
    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: people(marches),
      seed: 'n',
      time: 21 * 60,
    })
    const options = {
      system: marches,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(1) }),
    }
    let s = applyResult(
      session,
      {
        effects: {
          'characters.kael.items.night-eyes': 1,
          'characters.kael.items.torch': 1,
          'characters.mara.items.torch': 1,
        },
      },
      {},
      partyOf(marches),
    )
    const member = (state: SessionState, id: string) => state.members!.find((m) => m.id === id)!
    const torch = (state: SessionState, id: string) =>
      member(state, id).items!.find((i) => i.id === 'torch')?.fields.uses
    // Learnt idle: the knack is there, its field 0; only Open is offered, and only Kael.
    expect(member(s, 'kael').items!.find((i) => i.id === 'night-eyes')?.fields).toMatchObject({
      active: 0,
    })
    expect(tripAvailability(options, s)['open-eyes']).toBeUndefined()
    expect(tripAvailability(options, s)['close-eyes']).toBeDefined()
    // Only Kael has the knack: he's the one, nothing asked.
    let done = stepTrip(options, s, { type: 'action', id: 'open-eyes' })
    expect(done.state.travel.waiting).toBeUndefined()
    s = done.state
    expect(member(s, 'kael').values['night-eyes']).toBe(1)
    expect(tripAvailability(options, s)['close-eyes']).toBeUndefined()
    // A night march: Mara's torch burns an hour, Kael's doesn't, but his nerve steps down.
    const nerve = member(s, 'kael').values.nerve
    s = stepTrip(options, s, { type: 'action', id: 'night-march' }).state
    expect(torch(s, 'mara')).toBe(2)
    expect(torch(s, 'kael')).toBe(3)
    expect(member(s, 'kael').values.nerve).toBe((nerve as number) - 2)
    // Closed again: the next one would burn his torch.
    done = stepTrip(options, s, { type: 'action', id: 'close-eyes' })
    expect(member(done.state, 'kael').values['night-eyes']).toBe(0)
  })

  it("the Grey Marches: a blow's kind, by what's in hand, against what the foe is", () => {
    const oracle = createOracleEngine({ registry, random: seeded(1) })
    const blow = (acting: Record<string, number>, foe: string[], dark = false) => {
      const out = oracle.resolve('grey-marches/blow', {
        params: { foe: 'f' },
        acting: { values: { 'relic-in-hand': 0, 'torch-in-hand': 0, ...acting } },
        characters: { f: { tags: foe, values: { health: 9 } } },
        time: { tags: dark ? ['dark'] : [] },
      })
      return out.resolution.text
    }
    expect(blow({}, ['beast'])).toMatch(/^\d harm, steel$/)
    expect(blow({}, ['undead', 'bone'])).toMatch(/: glancing off$/)
    // A torch in hand is fire in the dark only: wolves take it twice over, the Hunt not at all.
    expect(blow({ 'torch-in-hand': 1 }, ['fears-fire'])).toMatch(/steel$/)
    expect(blow({ 'torch-in-hand': 1 }, ['fears-fire'], true)).toMatch(/fire: twice over$/)
    expect(blow({ 'torch-in-hand': 1 }, ['fireproof'], true)).toBe('No harm, fire: it doesn’t burn')
    // The Sword of Keld is hallowed, whatever else is in hand.
    expect(blow({ 'relic-in-hand': 1, 'torch-in-hand': 1 }, ['bone', 'unhallowed'], true)).toMatch(
      /hallowed: twice over$/,
    )
  })

  it("the Grey Marches: a blow's harm is the player's, rolled with its roll mode", () => {
    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: people(marches),
      seed: 'b',
      time: 9 * 60,
    })
    const options = {
      system: marches,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(5) }),
    }
    const s = applyResult(
      { ...session, rollWay: 'foes' },
      { effects: { 'present.bandit': 1 } },
      {},
      partyOf(marches),
    )
    const health = (state: typeof s) =>
      state.present?.find((p) => p.character.id === 'bandit')?.character.values.health as number
    let done = stepTrip(options, s, { type: 'encounter', what: 'start' })
    let struck = false
    for (let turn = 0; turn < 20 && done.state.encounter && !struck; turn++) {
      const yours = done.state.yours?.[0]
      if (yours?.table === 'grey-marches/blow') {
        // A lone foe: the harm's 1d6 is rolled twice, the higher kept (Core's advantage).
        expect(yours.dice).toBe('1d6')
        expect(yours.how).toEqual({ repeat: 2, keep: 'highest' })
        const before = health(done.state)
        done = stepTrip(options, done.state, { type: 'rolled', id: yours.id, total: 4 })
        // The bandit's footing, its own roll, is the player's too (rolling for the foes): it holds.
        const footing = done.state.yours?.[0]
        expect(footing).toMatchObject({ label: 'Its footing', dice: '1d6' })
        done = stepTrip(options, done.state, { type: 'rolled', id: footing!.id, total: 6 })
        expect(health(done.state) ?? before - 4).toBe(before - 4)
        // How the fight tells it, in the system's words (its `told:`), in both its languages.
        const told = done.state.journal.findLast((e) => e.code === 'ACTION_TOLD')
        expect(told?.data?.text).toEqual({
          en: expect.stringMatching(/^(Kael|Mara) strikes at Bandit$/),
          // A copy keeps the name it was made with (this trip is in English).
          es: expect.stringMatching(/^(Kael|Mara) golpea a Bandit$/),
        })
        struck = true
      } else if (yours) done = stepTrip(options, done.state, { type: 'resolveCheck', id: yours.id })
      else {
        done = stepTrip(options, done.state, {
          type: 'action',
          id: 'strike',
          with: { foe: 'bandit' },
        })
        if (done.state.travel.waiting)
          done = stepTrip(options, done.state, { type: 'resume', choice: 'bandit' })
      }
    }
    expect(struck).toBe(true)
  })

  it('several foes at once: Core’s Swing wide hurts the two chosen, the Marches’ Lay about as many as a rank and one more', () => {
    const fight = (system: typeof marches, foe: string, action: string, start: string) => {
      const { session } = startTrip({
        system,
        location: 'a',
        members: people(system),
        seed: 'wide',
        time: 9 * 60,
      })
      const options = {
        system,
        world: heath,
        oracle: createOracleEngine({ registry, random: seeded(3) }),
      }
      const s = applyResult(session, { effects: { [`present.${foe}`]: 4 } }, {}, partyOf(system))
      let done = stepTrip(options, s, { type: 'action', id: start })
      // On to a turn of the party's on which nobody is rattled.
      for (let i = 0; i < 40 && tripAvailability(options, done.state)[action]; i++)
        done = stepTrip(
          options,
          done.state,
          done.state.travel.waiting
            ? { type: 'resume' }
            : {
                type: 'action',
                id: 'strike',
                with: { foe: fightersHere(done.state)[0]?.character.id },
              },
        )
      const asked = stepTrip(options, done.state, { type: 'action', id: action })
      const health = (st: SessionState) =>
        Object.fromEntries(
          fightersHere(st).map((p) => [p.character.id, p.character.values.health ?? 0]),
        )
      return { options, asked, health }
    }
    for (const [system, foe, action, start] of [
      [core, 'foe', 'swing-wide', 'fight'],
      [marches, 'bandit', 'lay-about', 'stand'],
    ] as const) {
      const { options, asked, health } = fight(system, foe, action, start)
      const { waiting } = asked.state.travel
      expect(waiting).toMatchObject({ ask: 'foe', most: 2, least: 1 })
      const [a, b] = waiting!.choices!.slice(-2)
      let s = stepTrip(options, asked.state, { type: 'choose', choice: a! }).state
      s = stepTrip(options, s, { type: 'choose', choice: b! }).state
      expect(s.travel.waiting!.chosen).toEqual([a, b])
      const before = health(s)
      const done = stepTrip(options, s, { type: 'resume' })
      const effects = done.entries.flatMap((e) =>
        e.code === 'CHANGED' ? [String(e.data!.path)] : [],
      )
      for (const id of [a!, b!])
        expect(effects, `${action} ${id}`).toContain(`characters.${id}.values.health`)
      expect(Object.keys(before)).toEqual(expect.arrayContaining([a, b]))
      expect(done.entries.find((e) => e.code === 'RESUMED')?.data?.choice).toEqual([a, b])
    }
  })

  /** Two of a foe here, a fight begun as far as a companion's turn. */
  const begin = (system: typeof marches, foe: string, start: string, effects: object = {}) => {
    const { session } = startTrip({
      system,
      location: 'a',
      members: people(system),
      seed: 'free',
      time: 9 * 60,
    })
    const options = {
      system,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(4) }),
    }
    const s = applyResult(
      session,
      { effects: { [`present.${foe}`]: 2, ...effects } },
      {},
      partyOf(system),
    )
    let done = stepTrip(options, s, { type: 'action', id: start })
    for (let i = 0; i < 20 && done.state.encounter && !encounterView(done.state)!.choosing; i++)
      done = stepTrip(options, done.state, { type: 'encounter', what: 'next' })
    return { options, done }
  }

  it('an action that follows the blow: Core’s Follow through and the Marches’ Drive it home, by whoever struck, at the same foe, before Next', () => {
    const { options, done } = begin(core, 'foe', 'fight')
    const who = done.state.acting!
    expect(tripAvailability(options, done.state)['follow-through']).toEqual({
      follows: ['actions.strike'],
    })
    const morale = done.state.party!.values.morale!
    let s = stepTrip(options, done.state, {
      type: 'action',
      id: 'strike',
      with: { foe: 'foe' },
    }).state
    const health = (st: SessionState, id: string) =>
      st.present?.find((p) => p.character.id === id)?.character.values.health ?? 0
    // Still standing: the turn waits for Next, Follow through offered beside the blow.
    if (health(s, 'foe') > 0) {
      expect(s.encounter?.stage).toBe('shown')
      expect(followUps(options, s)).toEqual(['follow-through'])
      const before = health(s, 'foe')
      s = stepTrip(options, s, { type: 'action', id: 'follow-through' }).state
      expect(s.party!.values.morale).toBe(morale - 1)
      expect(health(s, 'foe')).toBe(before - 1)
      expect(s.acting).toBe(who)
      expect(followUps(options, s)).toEqual([])
    }

    // The Marches: only with the opening a stumble leaves; 1 fatigue, 1d3 more to that foe.
    const m = begin(marches, 'bandit', 'stand')
    const acting = m.done.state.acting!
    const foe = fightersHere(m.done.state)[0]!.character.id
    // Paced: the blow is read before the bandits' turns, the action beside it.
    const open = applyResult(
      { ...m.done.state, foesAtOnce: false },
      { effects: { [`characters.${acting}.conditions.opening`]: 1 } },
      {},
      partyOf(marches),
    )
    let st = stepTrip(m.options, open, { type: 'action', id: 'strike', with: { foe } }).state
    expect(followUps(m.options, st)).toEqual(['drive-home'])
    const fatigue = st.stats.fatigue ?? 0
    const before = health(st, foe)
    st = stepTrip(m.options, st, { type: 'action', id: 'drive-home' }).state
    expect(st.stats.fatigue).toBe(fatigue + 1)
    // 1d3 more, if it was still standing.
    if (before > 0) expect(before - health(st, foe)).toBeGreaterThanOrEqual(Math.min(1, before))
    expect(before - health(st, foe)).toBeLessThanOrEqual(3)
    expect(st.members!.find((x) => x.id === acting)!.conditions.opening).toBeUndefined()
    // Without the opening, the blow goes straight on: nothing follows it.
    const plain = stepTrip(m.options, m.done.state, { type: 'action', id: 'strike', with: { foe } })
    expect(followUps(m.options, plain.state)).toEqual([])
  })

  it('free actions: Core’s Dig deep keeps the turn, once a round; the Marches’ two, more of them from rank 2 on', () => {
    const { options, done } = begin(core, 'foe', 'fight')
    const who = done.state.acting!
    const of = (s: SessionState) => s.members!.find((m) => m.id === who)!
    const morale = done.state.party!.values.morale!
    let s = stepTrip(options, done.state, { type: 'action', id: 'dig-deep' }).state
    expect(s.acting).toBe(who)
    expect(encounterView(s)!.choosing).toBe(true)
    expect(s.party!.values.morale).toBe(morale - 1)
    expect(of(s).conditions.steeled).toMatchObject({ left: 1 })
    expect(tripAvailability(options, s)['dig-deep']).toEqual({ encounter: 'free' })
    s = stepTrip(options, s, { type: 'action', id: 'strike', with: { foe: 'foe' } }).state
    expect(s.acting === who && encounterView(s)!.choosing).toBe(false)

    // Press on: another turn right after this one, the strike that ends this one given.
    const pressed = stepTrip(options, done.state, { type: 'action', id: 'press-on' }).state
    expect(pressed.party!.values.morale).toBe(morale - 2)
    const struck = stepTrip(options, { ...pressed, seed: 'x' } as SessionState, {
      type: 'action',
      id: 'strike',
      with: { foe: 'foe' },
    }).state
    if (struck.encounter) expect(struck.acting).toBe(who)

    // The Marches: the turn kept, the foe's Morale down; a second one only from rank 2 on.
    for (const rank of [1, 2]) {
      const m = begin(marches, 'bandit', 'stand', { 'party.members.values.rank': `=${rank}` })
      const acting = m.done.state.acting!
      const foe = fightersHere(m.done.state)[0]!.character
      let st = applyResult(
        m.done.state,
        { effects: { [`characters.${acting}.conditions.rattled`]: 2 } },
        {},
        partyOf(marches),
      )
      st = stepTrip(m.options, st, {
        type: 'action',
        id: 'shout-down',
        with: { foe: foe.id },
      }).state
      const now = fightersHere(st).find((p) => p.character.id === foe.id)!.character
      expect(now.values.morale).toBeLessThan(foe.values.morale!)
      expect(st.acting).toBe(acting)
      const shake = tripAvailability(m.options, st)['shake-off']
      if (rank === 1) expect(shake).toEqual({ encounter: 'free' })
      else {
        expect(shake).toBeUndefined()
        st = stepTrip(m.options, st, { type: 'action', id: 'shake-off' }).state
        expect(st.members!.find((x) => x.id === acting)!.conditions.rattled).toBeUndefined()
        expect(encounterView(st)!.choosing).toBe(true)
      }
    }
  })

  it('the Grey Marches: a torch put in hand by an action in the dark, the turn kept; hands full, it can’t be', () => {
    const m = begin(marches, 'bandit', 'stand')
    const acting = m.done.state.acting!
    const rules = partyOf(marches)
    // At night, the torch at the belt and nothing in hand.
    const start: SessionState = {
      ...m.done.state,
      travel: { ...m.done.state.travel, time: 23 * 60 },
      members: m.done.state.members!.map((x) => ({
        ...x,
        items: [
          {
            id: 'torch',
            key: 'torch',
            name: 'Torch',
            count: 1,
            tags: ['light'],
            fields: { slots: 1, uses: 3 },
            place: 'belt',
          },
          {
            id: 'rope',
            key: 'rope',
            name: 'Rope',
            count: 1,
            tags: ['climbing'],
            fields: { slots: 1, uses: 0 },
            place: 'belt',
          },
        ],
      })),
    }
    const can = (s: SessionState) => tripAvailability(m.options, s)['light-to-hand']
    expect(can(start)).toBeUndefined()
    const done = stepTrip(m.options, start, { type: 'action', id: 'light-to-hand' })
    const who = done.state.members!.find((x) => x.id === acting)!
    expect(who.items!.find((i) => i.id === 'torch')!.place).toBe('hands')
    expect(who.values['torch-in-hand']).toBe(1)
    expect(done.state.acting).toBe(acting)
    // In hand already, there's no need.
    expect(can(done.state)).toBeDefined()
    // Both hands full of something else: no room.
    const full = {
      ...start,
      members: start.members!.map((x) => ({
        ...x,
        items: x.items!.map((i) => (i.id === 'rope' ? { ...i, count: 2, place: 'hands' } : i)),
      })),
    }
    expect(can(full)).toBeDefined()
    // By a result too, by a thing's id; a place it has no room in leaves it where it is.
    const moved = (s: SessionState, effects: Record<string, unknown>) =>
      applyResult(s, { effects }, {}, rules).members!.find((x) => x.id === acting)!.items!
    const at = (items: { id: string; place?: string }[], id: string) =>
      items.find((i) => i.id === id)!.place
    expect(at(moved(start, { [`characters.${acting}.items.rope.place`]: 'hands' }), 'rope')).toBe(
      'hands',
    )
    expect(at(moved(start, { [`characters.${acting}.items.rope.place`]: 'nowhere' }), 'rope')).toBe(
      'belt',
    )
  })

  it('changing sides: a foe won over in Core fights beside the party and goes along with it; the last one ends the fight', () => {
    const { options, done } = begin(core, 'foe', 'fight', { 'present.foe': 2 })
    const foes = fightersHere(done.state).map((p) => p.character.id)
    expect(foes.length).toBeGreaterThan(1)
    const won = foes[0]!
    let s = applyResult(
      { ...done.state, foesAtOnce: true, choosesForMe: true },
      {
        effects: Object.fromEntries([
          ['party.values.morale', '=10'],
          ['party.members.values.health', '=3'],
          ...foes.map((id) => [`characters.${id}.values.health`, id === won ? '=1' : '=3']),
        ]),
      },
      {},
      partyOf(core),
    )
    expect(encounterView(s)!.choosing).toBe(true)
    const out = stepTrip(options, s, { type: 'action', id: 'win-over', with: { foe: won } })
    s = out.state
    expect(s.party!.values.morale).toBe(3)
    const sided = out.entries.find((e) => e.code === 'PRESENT_SIDED')
    expect(sided?.data).toMatchObject({ id: won, side: 'party' })
    expect(s.present!.find((p) => p.character.id === won)).toMatchObject({
      side: 'party',
      follows: true,
    })
    expect(encounterView(s)!.fighters.find((f) => f.id === won)).toMatchObject({
      side: 'party',
      ally: true,
    })
    // Its next turn goes for one of its old friends.
    let turn: JournalEntry | undefined
    for (let i = 0; i < 12 && !turn && s.encounter; i++) {
      const step = encounterView(s)?.choosing
        ? ({ type: 'action', id: 'dig-deep' } as const)
        : ({ type: 'encounter', what: 'next' } as const)
      let next = stepTrip(options, s, step)
      if (step.type === 'action')
        next = stepTrip(options, next.state, {
          type: 'action',
          id: 'strike',
          with: { foe: fightersHere(next.state)[0]!.character.id },
        })
      turn = next.entries.find((e) => e.code === 'ENCOUNTER_TURN' && e.data?.id === won)
      s = next.state
    }
    if (turn) expect(foes.slice(1)).toContain(turn.data!.target)
    // The last of them won over, the fight is over.
    let last = begin(core, 'foe', 'fight').done.state
    const ids = fightersHere(last).map((p) => p.character.id)
    last = applyResult(
      last,
      {
        effects: Object.fromEntries([
          ['party.values.morale', '=10'],
          ...ids.slice(1).map((id) => [`characters.${id}.side`, 'party']),
          [`characters.${ids[0]}.values.health`, '=1'],
        ]),
      },
      {},
      partyOf(core),
    )
    const over = stepTrip(options, last, { type: 'action', id: 'win-over', with: { foe: ids[0]! } })
    expect(over.state.encounter).toBeUndefined()
    expect(over.state.present!.every((p) => p.side === 'party')).toBe(true)
  })

  it('the Marches: an outlaw sworn at mercy’s asking turns on its friends at once, and back on a Company without silver', () => {
    const { options, done } = begin(marches, 'bandit', 'stand')
    let s = applyResult(
      { ...done.state, foesAtOnce: true, choosesForMe: true },
      {
        effects: {
          'present.all.values.toughness': '=20',
          'present.all.values.health': '=20',
          'present.all.values.morale': '=12',
          'characters.bandit.values.health': '=1',
          'party.members.values.health': '=9',
        },
      },
      {},
      partyOf(marches),
    )
    let turn: JournalEntry | undefined
    let sworn = false
    for (let i = 0; i < 40 && s.encounter && !turn; i++) {
      const { waiting } = s.travel
      const step = waiting
        ? ({
            type: 'resume',
            choice: waiting.ask === 'answer' ? 'swear' : waiting.choices?.[0],
          } as const)
        : encounterView(s)?.choosing
          ? ({
              type: 'action',
              id: 'strike',
              with: { foe: fightersHere(s).find((p) => p.character.id !== 'bandit')!.character.id },
            } as const)
          : ({ type: 'encounter', what: 'next' } as const)
      const next = stepTrip(options, s, step)
      if (waiting?.ask === 'answer') {
        sworn = true
        // On this same turn: it strikes at a foe of the Company's, never at a companion.
        expect(next.state.members!.map((m) => m.values.health)).toEqual(
          s.members!.map((m) => m.values.health),
        )
      }
      s = next.state
      if (sworn)
        turn = next.entries.find((e) => e.code === 'ENCOUNTER_TURN' && e.data?.id === 'bandit')
    }
    expect(sworn).toBe(true)
    const ally = s.present!.find((p) => p.character.id === 'bandit')!
    expect(ally).toMatchObject({ side: 'party' })
    expect(ally.character.conditions.hostile).toBeUndefined()
    if (turn) expect(turn.data!.target).toBe('bandit-2')
    // The fight over and the purse empty, it turns on them at camp.
    if (s.encounter) s = stepTrip(options, s, { type: 'encounter', what: 'end' }).state
    s = applyResult(
      s,
      {
        effects: {
          'party.stats.silver': '=0',
          'party.stats.fatigue': '=0',
          'party.items.ration': 9,
        },
      },
      {},
      partyOf(marches),
    )
    s = applyResult(
      s,
      { effects: { 'characters.bandit-2.conditions.routed': true } },
      {},
      partyOf(marches),
    )
    // (Gone as the trip goes on, so it may camp.)
    s = settleTrip(options, s).state
    const camped = stepTrip(options, s, { type: 'action', id: 'camp' })
    expect(camped.entries.find((e) => e.code === 'PRESENT_SIDED')?.data).toMatchObject({
      id: 'bandit',
      side: 'foes',
    })
  })

  it('the Marches: a foe sized up only by one companion takes 1 more from their blows alone, until the fight is over; an outlaw begs for mercy', () => {
    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: people(marches),
      seed: 'sized',
      time: 9 * 60,
    })
    const options = {
      system: marches,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(8) }),
    }
    const apply = (s: SessionState, effects: object) =>
      applyResult(s, { effects }, {}, partyOf(marches))
    let s = apply(session, { 'present.bandit': 1, 'present.all.values.health': '=20' })
    s = apply(s, { 'present.all.values.toughness': '=20', 'present.all.values.health': '=20' })
    s = apply(s, { 'present.all.conditions.enraged': true })
    s = stepTrip(options, s, { type: 'encounter', what: 'start' }).state
    const next = () => {
      for (let i = 0; i < 20 && !encounterView(s)?.choosing; i++)
        s = stepTrip(
          options,
          s,
          s.travel.waiting
            ? { type: 'resume', choice: s.travel.waiting.choices?.[0] }
            : s.yours?.[0]?.choice
              ? {
                  type: 'chosen',
                  id: s.yours[0].id,
                  choice: s.yours[0].choice.options[0]!.key,
                }
              : { type: 'encounter', what: 'next' },
        ).state
    }
    next()
    const sizer = s.acting!
    s = stepTrip(options, s, { type: 'action', id: 'size-up', with: { foe: 'bandit' } }).state
    const extra: Record<string, boolean> = {}
    for (let i = 0; i < 6 && Object.keys(extra).length < 2; i++) {
      next()
      const who = s.acting!
      const struck = stepTrip(options, s, { type: 'action', id: 'strike', with: { foe: 'bandit' } })
      extra[who] = struck.entries.some((e) => JSON.stringify(e).includes('known-weakness'))
      s = struck.state
    }
    expect(Object.keys(extra)).toHaveLength(2)
    for (const [who, more] of Object.entries(extra)) expect(more, who).toBe(who === sizer)
    s = stepTrip(options, s, { type: 'encounter', what: 'end' }).state
    expect(fightersHere(s)[0]!.character.conditions['sized-up']).toBeUndefined()

    // At 1 health, no longer enraged: it begs as its turn begins. Spared, it's gone.
    s = apply(s, { 'present.all.values.health': '=20', 'present.all.values.morale': '=12' })
    s = apply(s, { 'present.all.conditions.enraged': false })
    // Paced, so its health is set before each of the foes' turns (Next).
    s = stepTrip(options, { ...s, foesAtOnce: false }, { type: 'encounter', what: 'start' }).state
    for (let i = 0; i < 10 && s.travel.waiting?.ask !== 'answer'; i++) {
      s = encounterView(s)?.choosing
        ? stepTrip(options, s, { type: 'action', id: 'strike', with: { foe: 'bandit' } }).state
        : stepTrip(options, apply(s, { 'present.all.values.health': '=1' }), {
            type: 'encounter',
            what: 'next',
          }).state
    }
    expect(s.travel.waiting?.ask).toBe('answer')
    s = stepTrip(options, s, { type: 'resume', choice: 'spare' }).state
    expect(fightersHere(s)).toEqual([])
    expect(s.encounter).toBeUndefined()
  })

  it('a double you play: Core’s likeness, the Marches’ mist; gone as the fight ends', () => {
    for (const [system, foe, id, action, values, hour] of [
      [core, 'foe', 'likeness', 'call-likeness', {}, 9],
      [marches, 'bandit', 'mist-double', 'call-mist', { rank: 2 }, 23],
    ] as const) {
      const { session } = startTrip({
        system,
        location: 'a',
        members: people(system),
        seed: 'double',
        time: hour * 60,
      })
      const options = {
        system,
        world: heath,
        oracle: createOracleEngine({ registry, random: seeded(3) }),
      }
      let s = applyResult(
        { ...session, foesAtOnce: true, choosesForMe: true as const },
        {
          effects: {
            [`present.${foe}`]: 1,
            'present.all.values.health': '=60',
            ...(system === core && { 'party.values.morale': '=5' }),
            ...Object.fromEntries(
              Object.entries(values).map(([v, n]) => [`party.members.values.${v}`, n]),
            ),
          },
        },
        {},
        partyOf(system),
      )
      s = applyResult(s, { effects: { 'present.all.values.health': '=60' } }, {}, partyOf(system))
      s = stepTrip(options, s, { type: 'encounter', what: 'start' }).state
      const go = () => {
        for (let i = 0; i < 20 && s.encounter && !encounterView(s)?.choosing; i++)
          s = stepTrip(
            options,
            s,
            s.travel.waiting
              ? { type: 'resume', choice: s.travel.waiting.choices?.[0] }
              : { type: 'encounter', what: 'next' },
          ).state
      }
      go()
      const caller = s.members!.find((m) => m.id === s.acting)!
      s = stepTrip(options, s, { type: 'action', id: action }).state
      const double = s.present!.find((p) => p.character.id === id)!
      expect(double, id).toMatchObject({ side: 'party', played: true })
      expect((double.character.items ?? []).map((i) => i.id)).toEqual(
        (caller.items ?? []).map((i) => i.id),
      )
      for (let i = 0; i < 12 && s.encounter && s.acting !== id; i++) {
        go()
        if (s.acting !== id)
          s = stepTrip(options, s, { type: 'action', id: 'strike', with: { foe } }).state
      }
      if (s.present!.some((p) => p.character.id === id)) {
        expect(s.acting, id).toBe(id)
        const struck = stepTrip(options, s, { type: 'action', id: 'strike', with: { foe } })
        expect(
          struck.entries.filter((e) => /UNKNOWN|FAILED|NOT_WRITABLE|PROBLEM/.test(e.code)),
        ).toEqual([])
        s = struck.state
      }
      s = stepTrip(options, s, { type: 'encounter', what: 'end' }).state
      expect(s.present?.some((p) => p.character.id === id) ?? false, id).toBe(false)
    }
  })

  it('the Grey Marches: a fight started by hand with those here, shown in turns, and called off', () => {
    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: people(marches),
      seed: 'h',
      time: 9 * 60,
    })
    const options = {
      system: marches,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(2) }),
    }
    const s = applyResult(session, { effects: { 'present.bandit': 2 } }, {}, partyOf(marches))
    let done = stepTrip(options, s, { type: 'encounter', what: 'start' })
    expect(done.entries.map((e) => e.code)).toContain('ENCOUNTER_STARTED')
    // The panel: round 1, the four in the order rolled, someone's turn.
    const view = encounterView(done.state)!
    expect(view.round).toBe(1)
    expect(view.fighters.map((f) => f.id).sort()).toEqual(['bandit', 'bandit-2', 'kael', 'mara'])
    expect(view.fighters.filter((f) => f.acting)).toHaveLength(1)
    expect(tripAvailability(options, done.state).travel).toEqual({ encounter: 'fight' })
    // A strike asks whom: while it waits, the turn is still that one's.
    const acting = view.fighters.find((f) => f.acting)!.id
    done = stepTrip(options, done.state, { type: 'action', id: 'strike' })
    expect(done.state.travel.waiting?.ask).toBe('foe')
    const waiting = encounterView(done.state)!
    expect(waiting.fighters.find((f) => f.acting)?.id).toBe(acting)
    expect(waiting.fighters.find((f) => f.id === acting)?.done).toBe(false)
    done = stepTrip(options, done.state, { type: 'resume', choice: 'bandit' })
    done = stepTrip(options, done.state, { type: 'encounter', what: 'end' })
    expect(done.entries.map((e) => e.code)).toContain('ENCOUNTER_ENDED')
    expect(done.state.encounter).toBeUndefined()
    expect(encounterView(done.state)).toBeUndefined()
    // Called off, the bandits are still here: the Company is beset, and can't march away.
    expect(tripAvailability(options, done.state).travel).toEqual({ value: 'beset', who: 'party' })
  })

  it("for each member: the Marches' Mind the mail looks over every companion's mail after a fight, Core's Mend heals each one standing after a rest", () => {
    const begin = (system: typeof marches, effects: Record<string, unknown>) => {
      const { session } = startTrip({
        system,
        location: 'a',
        members: people(system),
        seed: 'e',
        time: 9 * 60,
      })
      const options = {
        system,
        world: heath,
        oracle: createOracleEngine({ registry, random: seeded(5) }),
      }
      return { options, s: applyResult(session, { effects }, {}, partyOf(system)) }
    }
    // Both wear mail: each one's is rolled for after the fight, called off on whoever's turn.
    const fight = begin(marches, {
      'present.bandit': 1,
      'characters.kael.items.mail': 1,
      'characters.mara.items.mail': 1,
    })
    const started = stepTrip(fight.options, fight.s, { type: 'action', id: 'stand' })
    const mail = stepTrip(fight.options, started.state, { type: 'encounter', what: 'end' })
    expect(mail.entries.map((e) => e.code)).toContain('ENCOUNTER_ENDED')
    const rolled = mail.entries.filter(
      (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'grey-marches/wear-and-tear',
    )
    expect(rolled).toHaveLength(2)
    // Core: Kael hurt (1), Mara down (0): after a rest only Kael mends.
    const night = begin(core, {
      'characters.kael.values.health': '=1',
      'characters.mara.values.health': '=0',
    })
    const camped = stepTrip(night.options, night.s, { type: 'action', id: 'rest' })
    const health = (id: string) => camped.state.members!.find((m) => m.id === id)!.values.health
    expect(health('kael')).toBe(2)
    expect(health('mara')).toBe(0)
  })

  it("a place measured its own way, things bundled: the Marches' bow takes both hands but a slot; rations three to a slot, five to a thing in Core", () => {
    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: people(marches),
      seed: 'b',
    })
    const placed = (s: SessionState) =>
      Object.fromEntries(
        s
          .members!.find((m) => m.id === 'kael')!
          .items!.filter((i) => i.place)
          .map((i) => [i.id, i.place]),
      )
    const used = (s: SessionState) =>
      characterFacts(
        s.members!.find((m) => m.id === 'kael')!,
        partyOf(marches).sheets!['grey-marches/companion'],
      ).places as Record<string, { used: number }>
    // The bow in hand: both hands (its `hands: 2`, the hands measured by `hands`), no torch beside it.
    // His two rations, in his hands as he starts, eaten first.
    let s = applyResult(
      session,
      {
        effects: { 'characters.kael.items.ration': -2, 'characters.kael.items.hunting-bow': 1 },
      },
      {},
      partyOf(marches),
    )
    s = applyResult(
      s,
      { effects: { 'characters.kael.items.hunting-bow.place': 'hands' } },
      {},
      partyOf(marches),
    )
    expect(placed(s)['hunting-bow']).toBe('hands')
    expect(used(s).hands.used).toBe(2)
    // Slung on the back: a single slot.
    s = applyResult(
      s,
      { effects: { 'characters.kael.items.hunting-bow.place': 'back' } },
      {},
      partyOf(marches),
    )
    expect(used(s).back.used).toBe(1)
    // Two rations take a slot wherever they go; a third shares it, a fourth takes another.
    const at = (x: SessionState) =>
      x.members!.find((m) => m.id === 'kael')!.items!.find((i) => i.id === 'ration')!.place!
    s = applyResult(s, { effects: { 'characters.kael.items.ration': 2 } }, {}, partyOf(marches))
    expect(used(s)[at(s)].used).toBe(1)
    s = applyResult(s, { effects: { 'characters.kael.items.ration': 1 } }, {}, partyOf(marches))
    expect(used(s)[at(s)].used).toBe(1)
    s = applyResult(s, { effects: { 'characters.kael.items.ration': 1 } }, {}, partyOf(marches))
    expect(used(s)[at(s)].used).toBe(2)
    // Core: ten things, rations five to a thing: twenty rations and eight more things.
    const { session: c } = startTrip({
      system: core,
      location: 'a',
      members: people(core),
      seed: 'c',
    })
    let t = applyResult(
      c,
      { effects: { 'characters.kael.items.ration': 20, 'characters.kael.items.rope': 8 } },
      {},
      partyOf(core),
    )
    const kael = () => t.members!.find((m) => m.id === 'kael')!
    expect(carriedOf(partyOf(core).sheets!['core/character']!.items, kael())).toMatchObject({
      used: 10,
      room: 10,
    })
    // A 21st ration needs a thing more: left behind.
    t = applyResult(t, { effects: { 'characters.kael.items.ration': 1 } }, {}, partyOf(core))
    expect(
      kael()
        .items!.filter((i) => i.id === 'ration')
        .reduce((n, i) => n + i.count, 0),
    ).toBe(20)
  })

  it("the Marches' ford tears from the leader's belt what hangs in the slot a d2 picks; an empty one loses nothing", () => {
    const rules = partyOf(marches)
    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: people(marches),
      seed: 'f',
    })
    // Kael leads: a rope in his belt's first slot, nothing in the second.
    let s: SessionState = {
      ...applyResult(
        session,
        {
          effects: { 'characters.kael.items.rope': 1, 'characters.kael.items.rope.place': 'belt' },
        },
        {},
        rules,
      ),
      acting: 'kael',
    }
    const kael = () => s.members!.find((m) => m.id === 'kael')!
    const ropes = () =>
      kael()
        .items!.filter((i) => i.id === 'rope')
        .reduce((n, i) => n + i.count, 0)
    expect(kael().items!.find((i) => i.id === 'rope')!.place).toBe('belt')
    const context = tripContext(s, {}, {}, rules)
    const acting = context.acting as { places: Record<string, { slots: string[] }> }
    expect(acting.places.belt.slots).toEqual(['rope'])
    const empty = rollUntil('grey-marches/belt-torn', 'second-empty', context)
    s = applyResult(s, empty.value, marches.bindings?.stats, rules)
    expect(ropes()).toBe(1)
    const torn = rollUntil('grey-marches/belt-torn', 'first', context)
    s = applyResult(s, torn.value, marches.bindings?.stats, rules)
    expect(ropes()).toBe(0)
  })

  it("Core's place of abilities: Tough goes there and nowhere else, weighs nothing, and raises the most health", () => {
    const { session } = startTrip({ system: core, location: 'a', members: people(core), seed: 't' })
    const s = applyResult(
      session,
      {
        effects: {
          'characters.kael.items.rope': 3,
          'characters.kael.items.tough': 1,
          'characters.kael.values.health': '=9',
        },
      },
      {},
      partyOf(core),
    )
    const kael = s.members!.find((m) => m.id === 'kael')!
    // The rope in no place (Core's gear is a plain list), Tough among the abilities.
    expect(kael.items!.map((i) => [i.id, i.place])).toEqual([
      ['rope', undefined],
      ['tough', 'abilities'],
    ])
    // Tough: one more health at most, so 4 though 9 were asked for.
    expect(kael.values).toMatchObject({ tough: 1, health: 4, harm: 0 })
    // Mara, without it, stays at 3.
    expect(s.members!.find((m) => m.id === 'mara')!.values.health).toBe(3)
    // A blow of 2 on each: Tough takes one off Kael's (health's `loss`), never below one.
    const hit = applyResult(
      s,
      { effects: { 'party.members.values.health': -2 } },
      {},
      partyOf(core),
    )
    expect(hit.members!.map((m) => [m.id, m.values.health])).toEqual([
      ['kael', 3],
      ['mara', 1],
    ])
    const grazed = applyResult(
      hit,
      { effects: { 'characters.kael.values.health': -1 } },
      {},
      partyOf(core),
    )
    expect(grazed.members!.find((m) => m.id === 'kael')!.values.health).toBe(2)
  })

  it('the Grey Marches: falling back, the clumsiest takes a blow from the fiercest; Core says how tough the toughest is', () => {
    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: people(marches),
      seed: 'p',
      time: 9 * 60,
    })
    const options = {
      system: marches,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(4) }),
    }
    const s = applyResult(
      session,
      { effects: { 'present.bandit-chief': 1, 'present.bandit': 1 } },
      {},
      partyOf(marches),
    )
    const started = stepTrip(options, s, { type: 'action', id: 'stand' })
    const health = (st: typeof s, id: string) => st.members!.find((m) => m.id === id)!.values.health
    // The chief's Harm (2) is over Mara's Stealth (0): she takes the difference.
    const before = health(started.state, 'mara')
    const back = stepTrip(options, started.state, { type: 'action', id: 'fall-back' })
    expect(back.state.encounter).toBeUndefined()
    expect(health(back.state, 'mara')).toBe(before - 2)
    expect(health(back.state, 'kael')).toBe(health(started.state, 'kael'))

    const { session: trip } = startTrip({
      system: core,
      location: 'a',
      members: people(core),
      seed: 'c',
    })
    const foes = applyResult(trip, { effects: { 'present.foe': 2 } }, {}, partyOf(core))
    const toughest = Math.max(...foes.present!.map((p) => p.character.values.health))
    const said = stepTrip({ ...options, system: core }, foes, { type: 'action', id: 'fight' })
    expect(said.entries.find((e) => e.code === 'SAID')?.data?.text).toMatchObject({
      en: `The toughest of them has ${toughest} health.`,
      es: `El más duro de ellos tiene ${toughest} de salud.`,
    })
  })

  it('the Grey Marches: after a fight, each piece the companion acting wears rolls its wear die', () => {
    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: people(marches),
      seed: 'w',
      time: 9 * 60,
    })
    const options = {
      system: marches,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(4) }),
    }
    // Kael acts, wearing two mail shirts: a new one (d8) and a worn one (d4).
    let s = applyResult(
      { ...session, acting: 'kael' },
      { effects: { 'present.bandit': 1, 'characters.kael.items.mail': 1 } },
      {},
      partyOf(marches),
    )
    const kael = s.members!.find((m) => m.id === 'kael')!
    kael.items = [
      ...kael.items!,
      { ...kael.items!.find((i) => i.id === 'mail')!, key: 'mail-2', fields: { wear: 4 } },
    ]
    const worn = (st: typeof s) =>
      st.members!.find((m) => m.id === 'kael')!.items!.filter((i) => i.place === 'body')
    expect(worn(s).map((i) => [i.key, i.fields.wear])).toEqual([
      ['mail', 8],
      ['mail-2', 4],
    ])
    let rolled = 0
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const play = { ...options, oracle: createOracleEngine({ registry, random: seeded(seed) }) }
      s = stepTrip(play, s, { type: 'action', id: 'stand' }).state
      const back = stepTrip(play, s, { type: 'action', id: 'fall-back' })
      const before = worn(s).map((i) => i.key)
      // One roll for each piece worn, in order, each of its own die.
      const rolls = back.entries
        .filter((e) => e.code === 'ROLLED' && e.data?.check === 'table.wear-and-tear')
        .map((e) => (e.data!.rolls as { entry: string }[])[0]!.entry)
      expect(rolls).toHaveLength(before.length)
      rolled += rolls.length
      // A piece ruined is the one its roll was for, thrown away by its key; the rest kept,
      // each still a die of its steps.
      const kept = before.filter((_, k) => rolls[k] !== 'ruined')
      expect(worn(back.state).map((i) => i.key)).toEqual(kept)
      for (const piece of worn(back.state)) expect([4, 6, 8]).toContain(piece.fields.wear)
      if (kept.length < before.length) return
      s = { ...back.state, travel: { ...back.state.travel } }
    }
    expect(rolled).toBeGreaterThan(0)
    throw new Error('the worn mail was never ruined in eight fights')
  })

  it('Core: a foe’s blow that lands takes the shield of whoever it hits a step down', () => {
    const dented: string[] = []
    for (const [n, seed] of ['c', 'd', 'e', 'f', 'g', 'h'].entries()) {
      const { session } = startTrip({ system: core, location: 'a', members: people(core), seed })
      const options = {
        system: core,
        world: heath,
        oracle: createOracleEngine({ registry, random: seeded(n + 1) }),
      }
      const armed = applyResult(
        session,
        {
          effects: {
            'present.foe': 4,
            'characters.kael.items.shield': 1,
            'characters.mara.items.shield': 1,
          },
        },
        {},
        partyOf(core),
      )
      expect(armed.members!.map((m) => m.items![0].fields.wear)).toEqual([6, 6])
      let done = stepTrip(options, armed, { type: 'action', id: 'fight' })
      for (let turn = 0; turn < 30 && done.state.encounter; turn++) {
        for (const e of done.entries) {
          if (e.code === 'CHANGED' && /items\.shield\.wear$/.test(String(e.data?.path)))
            dented.push(`${e.data?.from}→${e.data?.to}`)
        }
        const foe = done.state.present?.find((p) => p.at === done.state.travel.location)?.character
          .id
        if (!foe) break
        done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe } })
        if (done.state.travel.waiting)
          done = stepTrip(options, done.state, { type: 'resume', choice: foe })
      }
    }
    // A d6 to a d4, and never further: the last of its steps.
    expect(dented).toContain('6→4')
    expect(dented.every((d) => d === '6→4')).toBe(true)
  })

  it("Core: a shield carried adds its guard (the sheet's plus), and a foe's blow loses that much", () => {
    const { session } = startTrip({ system: core, location: 'a', members: people(core), seed: 'g' })
    const armed = applyResult(
      session,
      { effects: { 'characters.kael.items.shield': 1 } },
      {},
      partyOf(core),
    )
    const sheet = partyOf(core).sheet!.def
    const [kael, mara] = armed.members!
    // Kept at 0; the shield adds 1 while Kael carries it, nothing to Mara.
    expect(kael.values.guard).toBe(0)
    expect(valuesNow(sheet, kael).guard).toBe(1)
    expect(valuesNow(sheet, mara).guard).toBe(0)
    // A blow of 1 to 3 at Kael is 0 to 2; at Mara, 1 to 3.
    const blows = (guard: number) =>
      [1, 2, 3, 4, 5, 6, 7, 8]
        .map((n) => {
          const r = createOracleEngine({ registry, random: seeded(n) }).resolve(
            'core/table.foe-turn',
            {
              encounter: { target: 'kael' },
              characters: { kael: { values: { guard } } },
            },
          ).resolution
          const effects = (r.value.effects ?? {}) as Record<string, unknown>
          return Number(effects['characters[encounter.target].values.health'] ?? NaN)
        })
        .filter((n) => !Number.isNaN(n))
    expect(blows(1).length).toBeGreaterThan(3)
    expect(new Set(blows(1).map((n) => -n))).toContain(0)
    expect(Math.max(...blows(1).map((n) => -n))).toBeLessThanOrEqual(2)
    expect(Math.min(...blows(1).map((n) => -n))).toBeGreaterThanOrEqual(0)
    expect(Math.min(...blows(0).map((n) => -n))).toBeGreaterThanOrEqual(1)
  })

  it("a roll mode on one roll of a generator: Core's contest, the Grey Marches' blow on a lone foe", () => {
    const contest = (edge: boolean) =>
      createOracleEngine({ registry, random: seeded(5) }).resolve('core/generator.contest', {
        edge,
      }).resolution
    // With an edge, yours is rolled twice (one kept, one discarded); theirs once.
    const rolls = (r: ReturnType<typeof contest>) => r.rolls.map((x) => x.discarded?.length ?? 0)
    expect(rolls(contest(true))).toEqual([1, 0])
    expect(rolls(contest(false))).toEqual([0, 0])
    // It says who wins: the higher roll.
    for (let seed = 0; seed < 20; seed++) {
      const r = createOracleEngine({ registry, random: seeded(seed) }).resolve(
        'core/generator.contest',
        {},
      ).resolution
      const [yours, theirs] = r.rolls.map((x) => x.total)
      const said = yours! > theirs! ? 'you win' : yours! < theirs! ? 'they win' : 'a tie'
      expect(r.text).toBe(`${yours} against ${theirs}: ${said}`)
    }

    const { session } = startTrip({
      system: marches,
      location: 'a',
      members: people(marches),
      seed: 'b',
      time: 9 * 60,
    })
    const options = {
      system: marches,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(6) }),
    }
    const s = applyResult(session, { effects: { 'present.bandit': 1 } }, {}, partyOf(marches))
    const foe = s.present![0].character
    // In a fight, on a companion's turn.
    const fight = stepTrip(options, s, { type: 'action', id: 'stand' })
    const before = fight.state.present!.find((p) => p.character.id === foe.id)!.character
    let done = stepTrip(options, fight.state, {
      type: 'action',
      id: 'strike',
      with: { foe: foe.id },
    })
    if (done.state.travel.waiting)
      done = stepTrip(options, done.state, { type: 'resume', choice: foe.id })
    const rolled = done.entries.find(
      (e) => e.code === 'ROLLED' && e.data?.check === 'generator.blow',
    )
    // Alone, by day: rolled twice, the higher kept, and taken from its health.
    const dice = (rolled?.data?.rolls as { dice: string[] }[])[0].dice[0]
    expect(dice).toMatch(/^Harm: 1d6 →.*\(/)
    const harm = Number(/→ (\d+)/.exec(dice)![1])
    const left =
      done.state.present?.find((p) => p.character.id === foe.id)?.character.values.health ?? 0
    expect(left).toBe(Math.max(0, before.values.health - harm))
  })

  it("one of a list by its place: the Grey Marches' blow astray in the dark glances off an ally", () => {
    let astray = 0
    for (let seed = 0; seed < 40 && astray < 2; seed++) {
      const { session } = startTrip({
        system: marches,
        location: 'a',
        members: people(marches),
        seed: `astray${seed}`,
        time: 22 * 60,
      })
      const options = {
        system: marches,
        world: heath,
        oracle: createOracleEngine({ registry, random: seeded(`astray${seed}`) }),
      }
      const s = applyResult(
        session,
        { effects: { 'present.bandit': 1, 'present.vale-outrider': 1 } },
        {},
        partyOf(marches),
      )
      const foe = s.present!.find((p) => p.character.template?.id === 'bandit')!.character
      const ally = () => s.present!.find((p) => p.side === 'party')!.character
      const fight = stepTrip(options, s, { type: 'action', id: 'stand' })
      const health = (st: typeof s) =>
        st.present!.find((p) => p.side === 'party')!.character.values.health
      let done = stepTrip(options, fight.state, {
        type: 'action',
        id: 'strike',
        with: { foe: foe.id },
      })
      if (done.state.travel.waiting)
        done = stepTrip(options, done.state, { type: 'resume', choice: foe.id })
      const rolled = done.entries.find(
        (e) => e.code === 'ROLLED' && e.data?.check === 'generator.blow',
      )
      if (!rolled) continue
      const text = done.entries
        .filter((e) => e.code === 'ORACLE_RESULT')
        .map((e) => String(e.text))
        .join('\n')
      if (!/glances off/.test(text)) continue
      astray++
      // The one ally riding along, named, and 1 harm taken (besides what its foes did).
      expect(text).toContain(`glances off ${ally().name}: 1 harm`)
      expect(health(done.state)).toBeLessThan(health(fight.state)!)
    }
    expect(astray).toBeGreaterThan(0)
  })

  it("conditions given for a while: Core's staggered foe reels, the Grey Marches' rattled companion; both wear off", () => {
    const texts = (all: JournalEntry[]) => all.map((e) => JSON.stringify(e))
    const seeds = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
    const core1 = seeds.map((seed) => texts(fight(core, 'fight', seed).all))
    // A glancing 1 staggers a foe (Core's _A strike_), which loses its turn (the system's
    // `skip`); it wears off.
    expect(core1.some((t) => t.some((x) => x.includes('staggers')))).toBe(true)
    expect(core1.some((t) => t.some((x) => x.includes('ENCOUNTER_SKIPPED')))).toBe(true)
    expect(
      core1.some((t) => t.some((x) => x.includes('conditions.staggered') && x.includes('"to":0'))),
    ).toBe(true)
    // A heavy blow rattles a companion for 1d2 rounds; it wears off by itself.
    const marches1 = Array.from({ length: 40 }, (_, i) =>
      texts(fight(marches, 'stand', `m${i}`).all),
    )
    expect(marches1.some((t) => t.some((x) => x.includes('heavy blow')))).toBe(true)
    expect(
      marches1.some((t) => t.some((x) => x.includes('conditions.rattled') && x.includes('"to":0'))),
    ).toBe(true)
  })

  it('the Grey Marches: a wolf drags a companion down, and that one loses their next turn', () => {
    let lost = 0
    // Dragged down only when their nerve fails them (Hold your ground): a 1 or 2.
    for (let n = 1; n <= 120 && !lost; n++) {
      const { session } = startTrip({
        system: marches,
        location: 'a',
        members: people(marches),
        seed: `d${n}`,
        time: 9 * 60,
      })
      const options = {
        system: marches,
        world: heath,
        oracle: createOracleEngine({ registry, random: seeded(n) }),
      }
      const s = applyResult(
        session,
        // Enraged, their nerve never breaks: they bite on every turn.
        {
          effects: {
            'present.pack-leader': 1,
            'present.grey-wolf': 3,
            'present.all.conditions.enraged': true,
          },
        },
        {},
        partyOf(marches),
      )
      let done = stepTrip(options, s, { type: 'action', id: 'stand' })
      const all = [...done.entries]
      for (let turn = 0; turn < 8 && done.state.encounter; turn++) {
        const here = done.state.present?.filter((p) => p.at === done.state.travel.location) ?? []
        const foe = here.find((p) => p.character.id.startsWith('grey-wolf'))?.character.id
        if (!foe) break
        done = stepTrip(options, done.state, { type: 'action', id: 'strike', with: { foe } })
        if (done.state.travel.waiting)
          done = stepTrip(options, done.state, { type: 'resume', choice: foe })
        all.push(...done.entries)
      }
      const dragged = all.findIndex(
        (e) => e.code === 'CHANGED' && String(e.data?.path).endsWith('conditions.dragged-down'),
      )
      if (dragged < 0) continue
      const who = String(all[dragged].data?.path).split('.')[1]
      // That one's next turn is lost, and the condition with it.
      const next = all.slice(dragged).find((e) => e.code === 'ENCOUNTER_TURN' && e.data?.id === who)
      if (!next) continue
      const after = all[all.indexOf(next) + 1]
      expect(after.code).toBe('ENCOUNTER_SKIPPED')
      lost++
    }
    expect(lost).toBe(1)
  })

  it("a roll mode on every roll of whoever rolls: Core's Wounded strike, the Grey Marches' Terrified hold their ground", () => {
    // Core: a Wounded member's strike is at disadvantage; nothing else of theirs is.
    const coreRules = partyOf(core)
    const coreTrip = (wounded: boolean) => {
      const { session } = startTrip({
        system: core,
        location: 'a',
        members: people(core),
        seed: 'w',
      })
      const s = applyResult(
        session,
        { effects: { 'characters.kael.conditions.wounded': wounded } },
        {},
        coreRules,
      )
      return tripContext({ ...s, acting: 'kael' }, {}, { params: { foe: 'a-foe' } }, coreRules)
    }
    const coreMode = (table: string, wounded: boolean) =>
      createOracleEngine({ registry, random: seeded('w') }).resolve(table, coreTrip(wounded))
        .resolution.mode
    expect(coreMode('core/table.strike', false)).toBeUndefined()
    expect(coreMode('core/table.strike', true)).toBe('core/disadvantage')
    expect(coreMode('core/table.twists', true)).toBeUndefined()

    // The Grey Marches: whoever a wolf lunges at rolls their nerve (the roll is theirs, though
    // it's the wolf's turn); Terrified, twice and the lower kept, unless their nerve is a d12.
    const rules = partyOf(marches)
    const lunge = (dread: number, nerve: number) => {
      const { session } = startTrip({
        system: marches,
        location: 'a',
        members: people(marches),
        seed: 'h',
        time: 9 * 60,
      })
      const s = applyResult(
        session,
        {
          effects: {
            'present.grey-wolf': 1,
            'characters.mara.values.dread': `=${dread}`,
            'characters.mara.values.nerve': `=${nerve}`,
          },
        },
        {},
        rules,
      )
      const wolf = s.present![0]!.character.id
      const r = createOracleEngine({ registry, random: seeded('h') }).resolve(
        'grey-marches/table.hold-ground',
        tripContext({ ...s, acting: wolf }, {}, { encounter: { target: 'mara' } }, rules),
      ).resolution
      return r.mode
    }
    // Read off Mara, not the wolf acting.
    expect(lunge(0, 8)).toBeUndefined()
    expect(lunge(6, 8)).toBe('grey-marches/quailing')
    expect(lunge(6, 12)).toBeUndefined()
  })
})

describe('a turn of a fight and what it sets off', () => {
  const kael = () => [newMember(partyOf(marches), { id: 'kael', name: 'Kael' }, BARE)]
  const options = (seed: number) => ({
    system: marches,
    world: heath,
    oracle: createOracleEngine({ registry, random: seeded(seed) }),
  })
  /** A fight of Kael's against one bandit at 1 health, played on to Kael's turn. */
  function toKaelsTurn(rollWay: 'mine' | 'all') {
    const { session } = startPaced({ system: marches, location: 'a', members: kael(), seed: 'b' })
    let s = applyResult(
      { ...session, rollWay, foesAtOnce: true },
      { effects: { 'present.bandit': 1 } },
      {},
      partyOf(marches),
    )
    s = applyResult(
      s,
      // (Refused already: at 1 health it would beg for mercy.)
      {
        effects: {
          'characters.bandit.values.health': '=1',
          'characters.bandit.conditions.refused': true,
        },
      },
      {},
      partyOf(marches),
    )
    let done = stepTrip(options(5), s, { type: 'action', id: 'stand' })
    // Rolling everything, the foe's turn before Kael's may be the player's too.
    for (let i = 0; i < 6 && done.state.yours?.length; i++)
      done = stepTrip(options(5), done.state, { type: 'resolveCheck', id: done.state.yours[0]!.id })
    expect(encounterView(done.state)?.choosing).toBe(true)
    return done.state
  }

  it("my own rolls: the blow is the player's, the spoils of the one who fell the computer's", () => {
    let done = stepTrip(options(5), toKaelsTurn('mine'), {
      type: 'action',
      id: 'strike',
      with: { foe: 'bandit' },
    })
    expect(done.state.yours?.map((y) => y.table)).toEqual(['grey-marches/blow'])
    done = stepTrip(options(5), done.state, {
      type: 'rolled',
      id: done.state.yours![0]!.id,
      total: 3,
    })
    // The bandit fell and was stripped, nothing more asked: the fight is over.
    expect(done.state.yours ?? []).toEqual([])
    expect(done.entries.some((e) => e.data?.table === 'grey-marches/fallen')).toBe(true)
    expect(done.state.encounter).toBeUndefined()
  })

  it('I roll everything: the spoils are asked too', () => {
    let done = stepTrip(options(5), toKaelsTurn('all'), {
      type: 'action',
      id: 'strike',
      with: { foe: 'bandit' },
    })
    done = stepTrip(options(5), done.state, {
      type: 'rolled',
      id: done.state.yours![0]!.id,
      total: 3,
    })
    // The bandit's own footing, asked too as everything is.
    expect(done.state.yours?.[0]).toMatchObject({ label: 'Its footing' })
    done = stepTrip(options(5), done.state, {
      type: 'rolled',
      id: done.state.yours![0]!.id,
      total: 6,
    })
    expect(done.state.yours?.map((y) => y.table)).toEqual(['grey-marches/fallen'])
  })

  it("a roll without chance is never the player's: Fall back's parting blow (1d1)", () => {
    const { session } = startPaced({ system: marches, location: 'a', members: kael(), seed: 'b' })
    const s = applyResult(
      { ...session, rollWay: 'all', foesAtOnce: true },
      { effects: { 'present.bandit-chief': 1 } },
      {},
      partyOf(marches),
    )
    let done = stepTrip(options(5), s, { type: 'action', id: 'stand' })
    for (let i = 0; i < 6 && done.state.yours?.length; i++)
      done = stepTrip(options(5), done.state, { type: 'resolveCheck', id: done.state.yours[0]!.id })
    done = stepTrip(options(5), done.state, { type: 'action', id: 'fall-back' })
    expect(done.entries.some((e) => e.data?.table === 'grey-marches/parting-blow')).toBe(true)
    expect(done.state.yours ?? []).toEqual([])
    expect(done.state.encounter).toBeUndefined()
  })

  it('the Grey Marches: one who fell loses their turns, and the fight is lost when none stands', () => {
    const { session } = startPaced({ system: marches, location: 'a', members: kael(), seed: 'b' })
    let s = applyResult(
      { ...session, foesAtOnce: true, choosesForMe: true },
      { effects: { 'present.bandit-chief': 1, 'present.bandit': 2 } },
      {},
      partyOf(marches),
    )
    s = applyResult(s, { effects: { 'characters.kael.values.health': '=1' } }, {}, partyOf(marches))
    const morale = s.party!.values.morale as number
    let done = stepTrip(options(5), s, { type: 'action', id: 'stand' })
    const all = [...done.entries]
    for (let i = 0; i < 20 && done.state.encounter; i++) {
      const foe = done.state.present![0]!.character.id
      done = stepTrip(options(5), done.state, { type: 'action', id: 'strike', with: { foe } })
      all.push(...done.entries)
    }
    // Kael fell; from then on no turn of his was played, and the fight ended by itself.
    expect(done.state.encounter).toBeUndefined()
    const fell = all.findIndex((e) => e.data?.path === 'characters.kael.conditions.wounded')
    expect(fell).toBeGreaterThan(-1)
    const after = all.slice(fell)
    expect(after.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'strike')).toBe(false)
    expect(after.map((e) => e.code)).toContain('ENCOUNTER_ENDED')
    // Overcome: a morale less, and free to crawl away from the foes still here.
    expect(after.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'overcome')).toBe(true)
    expect(done.state.party!.values.morale).toBe(morale - 1)
    expect(done.state.party!.conditions).toHaveProperty('gave-ground')
    expect(done.state.present!.length).toBeGreaterThan(0)
  })
})

describe("things present that don't fight", () => {
  const road: TravelWorld = {
    km: () => 1,
    place: () => ({ terrain: 'plains' }),
    neighbors: (id) => (id === 'a' ? ['b'] : ['a']),
    distance: () => 1,
    connections: () => ['road'],
  }

  it('Core: a locked chest besets nobody and fights nobody; forced, then opened, it gives food', () => {
    const options = {
      system: core,
      world: road,
      oracle: createOracleEngine({ registry, random: seeded(1) }),
    }
    const rules = partyOf(core)
    const members = [newMember(rules, { id: 'kael', name: 'Kael' }, BARE)]
    const { session } = startTrip({ system: core, location: 'a', seed: 'c', time: 9 * 60, members })
    let s = settleTrip(
      options,
      applyResult(session, { effects: { 'present.chest': 1 } }, {}, rules),
    ).state
    expect(s.present).toEqual([expect.objectContaining({ fights: false })])
    expect(tripFacts(options, s).present).toMatchObject({ count: 1, fighters: { count: 0 } })
    const open = tripAvailability(options, s)
    // Not beset, no fight, nothing to get away from.
    expect(open.travel).toBeUndefined()
    expect(open.fight).toMatchObject({ condition: 'when' })
    expect(open['get-away']).toMatchObject({ condition: 'when' })
    expect(open['force-chest']).toBeUndefined()
    // Locked: Open it lists no chest, so nothing opens.
    s = stepTrip(options, s, { type: 'action', id: 'open-chest' }).state
    expect(s.present).toHaveLength(1)
    const food = s.party!.values.food
    for (let n = 0; n < 20 && s.present![0].character.conditions.locked; n++)
      s = stepTrip(options, s, {
        type: 'action',
        id: 'force-chest',
        with: { chest: 'chest' },
      }).state
    expect(s.present![0].character.conditions).not.toHaveProperty('locked')
    expect(tripAvailability(options, s)['force-chest']).toMatchObject({ condition: 'when' })
    s = stepTrip(options, s, { type: 'action', id: 'open-chest', with: { chest: 'chest' } }).state
    expect(s.present ?? []).toEqual([])
    expect(s.party!.values.food).toBe(food + 1)
  })

  it('Core: somebody lost goes along, no part in a fight, as far as a landmark', () => {
    const options = {
      system: core,
      world: {
        ...road,
        place: (id: string) => ({ ...road.place(id), tags: id === 'b' ? ['landmark'] : [] }),
      },
      oracle: createOracleEngine({ registry, random: seeded(1) }),
    }
    const rules = partyOf(core)
    const members = [newMember(rules, { id: 'kael', name: 'Kael' }, BARE)]
    const { session } = startTrip({ system: core, location: 'a', seed: 'c', time: 9 * 60, members })
    let s = applyResult(
      { ...session, foesAtOnce: true },
      { effects: { 'present.wanderer': 1, 'present.foe': 1 } },
      {},
      rules,
    )
    // With the party, but no fighter of its: a hound may still be called, and a fight goes on without them.
    expect(tripFacts(options, s).party).toMatchObject({
      allies: { count: 1, tags: ['lost'], fighters: { count: 0 } },
      fighters: { ids: ['kael'] },
    })
    expect(tripAvailability(options, s)['call-hound']).toBeUndefined()
    s = stepTrip(options, s, { type: 'action', id: 'fight' }).state
    expect(s.encounter!.order).toEqual(['kael', 'foe'])
    for (let n = 0; n < 30 && s.encounter; n++)
      s = stepTrip(options, s, { type: 'action', id: 'strike', with: { foe: 'foe' } }).state
    expect(s.present!.map((p) => p.character.id)).toEqual(['wanderer'])
    // At the landmark they know the way, and go.
    const morale = s.party!.values.morale
    s = stepTrip(options, s, { type: 'setDestination', place: 'b' }).state
    for (let n = 0; n < 5 && s.travel.location !== 'b'; n++)
      s = stepTrip(options, s, { type: 'action', id: 'march' }).state
    expect(s.travel.location).toBe('b')
    expect(s.present ?? []).toEqual([])
    expect(s.party!.values.morale).toBe(morale + 1)
  })

  it('Core: a chest beside a foe stays out of the fight, which ends with the foe', () => {
    const options = {
      system: core,
      world: road,
      oracle: createOracleEngine({ registry, random: seeded(1) }),
    }
    const rules = partyOf(core)
    const members = [newMember(rules, { id: 'kael', name: 'Kael' }, BARE)]
    const { session } = startTrip({ system: core, location: 'a', seed: 'c', time: 9 * 60, members })
    let s = applyResult(
      { ...session, foesAtOnce: true },
      { effects: { 'present.chest': 1, 'present.foe': 1 } },
      {},
      rules,
    )
    s = stepTrip(options, s, { type: 'action', id: 'fight' }).state
    expect(s.encounter!.order).toEqual(['kael', 'foe'])
    for (let n = 0; n < 30 && s.encounter; n++)
      s = stepTrip(options, s, { type: 'action', id: 'strike', with: { foe: 'foe' } }).state
    expect(s.encounter).toBeUndefined()
    expect(s.present!.map((p) => p.character.id)).toEqual(['chest'])
  })

  it('the Grey Marches: a grave-goods chest found in a crypt, looked over, picked or broken, and opened', () => {
    const rules = partyOf(marches)
    const crypt = rollUntil('grey-marches/table.crypt-contents', 'grave-goods', {})
    expect(crypt.value.effects).toEqual({ 'present.grave-chest': 1 })
    const members = [
      newMember(rules, { id: 'kael', name: 'Kael', values: { survival: 2, stealth: 3 } }, BARE),
      newMember(rules, { id: 'mara', name: 'Mara' }, BARE),
    ]
    const options = {
      system: marches,
      world: road,
      oracle: createOracleEngine({ registry, random: seeded(4) }),
    }
    const opened: number[] = []
    const kinds = new Set<string>()
    for (const [i, seed] of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].entries()) {
      const { session } = startTrip({ system: marches, location: 'a', seed, time: 9 * 60, members })
      // Kael and Mara by turns: Mara has neither Survival nor Stealth to speak of.
      const who = i % 2 ? 'mara' : 'kael'
      let s = settleTrip(options, {
        ...applyResult(session, crypt.value, {}, rules),
        acting: who,
      }).state
      const health = () => s.members!.find((m) => m.id === who)!.values.health
      const chest = () => s.present?.find((p) => p.character.template?.id === 'grave-chest')
      expect(chest()).toMatchObject({ fights: false, character: { sheet: 'grey-marches/chest' } })
      const { lock, needle } = chest()!.character.values
      expect(lock).toBeGreaterThanOrEqual(0)
      expect(lock).toBeLessThanOrEqual(4)
      expect(needle).toBeGreaterThanOrEqual(0)
      expect(needle).toBeLessThanOrEqual(2)
      expect(Object.keys(chest()!.character.conditions).sort()).toEqual(
        [...(lock ? ['locked'] : []), ...(needle ? ['needled'] : [])].sort(),
      )
      const open = tripAvailability(options, s)
      // A thing: not beset, nothing to stand and fight or drive off.
      expect(open.travel).toBeUndefined()
      expect(open.stand).toMatchObject({ condition: 'when' })
      expect(open['drive-off']).toMatchObject({ condition: 'when' })
      const closed = (yes: number) =>
        yes ? undefined : expect.objectContaining({ condition: 'when' })
      expect(open['look-chest']).toEqual(closed(needle))
      expect(open['pick-chest']).toEqual(closed(lock))
      expect(open['break-chest']).toEqual(closed(lock))
      const take = (id: string) => {
        const done = stepTrip(options, s, { type: 'action', id, with: { chest: 'grave-chest' } })
        s = done.state
        // What the noise brought stops the trip: on with it.
        const entries = [...done.entries]
        while (s.travel.pendingChecks.length) {
          const on = stepTrip(options, s, {
            type: 'resolveCheck',
            id: s.travel.pendingChecks[0].id,
          })
          s = on.state
          entries.push(...on.entries)
        }
        return entries
      }
      if (needle) {
        const before = health()
        take('look-chest')
        kinds.add(health() < before ? 'pricked' : 'drawn')
        expect(chest()!.character.values.needle).toBe(0)
      }
      // Kael picks it, a few times; Mara breaks it open, waking the noise.
      for (let n = 0; n < 3 && who === 'kael' && chest()!.character.values.lock; n++)
        take('pick-chest')
      if (chest()!.character.values.lock) {
        const lines = take('break-chest')
        expect(lines.some((e) => e.data?.event === 'table.door-noise')).toBe(true)
        kinds.add('broken')
      }
      const silver = s.party!.values.silver
      const lines = take('open-chest')
      expect(chest()).toBeUndefined()
      expect(lines.some((e) => e.data?.event === 'table.chest-goods')).toBe(true)
      opened.push(s.party!.values.silver - silver)
    }
    expect(opened).toHaveLength(10)
    expect(opened.some((n) => n > 0)).toBe(true)
    expect([...kinds].sort()).toEqual(['broken', 'drawn', 'pricked'])
  })

  it('the Grey Marches: travellers and a chest beside bandits are no side of the fight', () => {
    const rules = partyOf(marches)
    const members = [newMember(rules, { id: 'kael', name: 'Kael' }, BARE)]
    const options = {
      system: marches,
      world: road,
      oracle: createOracleEngine({ registry, random: seeded(1) }),
    }
    const { session } = startTrip({
      system: marches,
      location: 'a',
      seed: 'f',
      time: 9 * 60,
      members,
    })
    let s = applyResult(
      { ...session, acting: 'kael' },
      { effects: { 'present.grave-chest': 1, 'present.traveller': 1, 'present.bandit': 1 } },
      {},
      rules,
    )
    expect(tripFacts(options, s).present).toMatchObject({ count: 3, fighters: { count: 1 } })
    // Every one here routed (Driving them off): the bandit runs; the chest has no such
    // condition on its sheet, and stays.
    const routed = settleTrip(
      options,
      applyResult(s, { effects: { 'present.all.conditions.routed': true } }, {}, rules),
    ).state
    expect(routed.present!.map((p) => p.character.id)).toEqual(['grave-chest', 'traveller'])
    s = stepTrip(options, s, { type: 'action', id: 'stand' }).state
    expect(s.encounter!.order.filter((id) => id !== 'kael')).toEqual(['bandit'])
  })
})

describe('other kinds of scene in the bundled packs (scenes:)', () => {
  /** A trip with one foe here, the system's two companions, each step seeded. */
  function withFoe(system: typeof marches, template: string, seed: number) {
    const rules = partyOf(system)
    const { session } = startTrip({
      system,
      location: 'a',
      members: people(system),
      seed: 'scene',
      time: 9 * 60,
    })
    const s = applyResult(session, { effects: { [`present.${template}`]: 1 } }, {}, rules)
    const options = {
      system,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
    }
    return { s, options, rules }
  }
  const value = (s: SessionState, id: string) => s.party!.values[id]

  it('Core’s contest: Challenge starts it by its id, only Push and Give in on a turn, won or lost at 3', () => {
    const { s, options } = withFoe(core, 'foe', 3)
    let done = stepTrip(
      options,
      { ...s, party: { ...s.party!, values: { ...s.party!.values, lead: 2 } } },
      {
        type: 'action',
        id: 'challenge',
      },
    )
    expect(done.state.encounter).toMatchObject({ scene: 'contest', stage: 'acting' })
    expect(value(done.state, 'lead')).toBe(0)
    expect(tripFacts(options, done.state).encounter).toMatchObject({ scene: 'contest' })
    const open = tripAvailability(options, done.state)
    expect(open.strike).toBeDefined()
    expect(open.push).toBeUndefined()
    expect(open['give-in']).toBeUndefined()
    const morale = value(done.state, 'morale')
    const xp = done.state.members!.map((m) => m.values.xp)
    // Pushing until it's over: the foe pushes back by the contest's table, never its blow.
    const said: string[] = []
    for (let i = 0; i < 80 && done.state.encounter; i++) {
      done = stepTrip(options, done.state, { type: 'action', id: 'push' })
      said.push(...done.entries.map((e) => JSON.stringify(e.data ?? {})))
    }
    expect(done.state.encounter).toBeUndefined()
    const lead = value(done.state, 'lead')
    expect(Math.abs(lead)).toBe(3)
    expect(value(done.state, 'morale')).toBe(morale + Math.sign(lead))
    expect(said.join()).toContain('core/push-back')
    expect(said.join()).not.toContain('core/foe-turn')
    // The fight's end isn't heard: nobody gains experience from a contest.
    expect(done.state.members!.map((m) => m.values.xp)).toEqual(xp)
    expect(done.state.members!.map((m) => m.values.health)).toEqual(
      s.members!.map((m) => m.values.health),
    )
  })

  it('Core’s contest given in: lost at once, -1 morale', () => {
    const { s, options } = withFoe(core, 'foe', 1)
    let done = stepTrip(options, s, { type: 'action', id: 'challenge' })
    const morale = value(done.state, 'morale')
    done = stepTrip(options, done.state, { type: 'action', id: 'give-in' })
    expect(done.state.encounter).toBeUndefined()
    expect(value(done.state, 'lead')).toBe(-3)
    expect(value(done.state, 'morale')).toBe(morale - 1)
    expect(done.entries.find((e) => e.code === 'ENCOUNTER_ENDED')?.data).toMatchObject({
      scene: 'contest',
    })
  })

  it('the Marches’ chase: Run for it, 2 ahead; the wolf pursues by the chase’s table; gone to ground, away', () => {
    const { s, options, rules } = withFoe(marches, 'grey-wolf', 2)
    let done = stepTrip(options, s, { type: 'action', id: 'run-for-it' })
    expect(done.state.encounter).toMatchObject({ scene: 'chase' })
    expect(value(done.state, 'lead')).toBe(2)
    const open = tripAvailability(options, done.state)
    expect(open.strike).toBeDefined()
    expect(open.sprint).toBeUndefined()
    // Not yet 3 ahead on the heath: no going to ground.
    expect(open['go-to-ground']).toBeDefined()
    // Sprinting until the wolf has had a turn: the pursuit, not its bite.
    const seen: string[] = []
    for (let i = 0; i < 20 && done.state.encounter?.scene === 'chase'; i++) {
      if (seen.join().includes('pursuit')) break
      done = stepTrip(options, done.state, { type: 'action', id: 'sprint' })
      seen.push(...done.entries.map((e) => JSON.stringify(e.data ?? {})))
    }
    expect(seen.join()).toContain('grey-marches/pursuit')
    expect(seen.join()).not.toContain('grey-marches/wolf-turn')
    // 3 ahead: to ground, and away, free to march on, +1 fatigue.
    expect(done.state.encounter).toMatchObject({ scene: 'chase', stage: 'acting' })
    const fatigue = value(done.state, 'fatigue')
    const at3 = applyResult(done.state, { effects: { 'party.values.lead': '=3' } }, {}, rules)
    done = stepTrip(options, at3, { type: 'action', id: 'go-to-ground' })
    expect(done.state.encounter).toBeUndefined()
    expect(done.state.party!.conditions['gave-ground']).toBeTruthy()
    expect(value(done.state, 'fatigue')).toBe(fatigue + 1)
  })

  it('the Marches’ chase: turning to fight ends it, and a fight begins with the Company first', () => {
    const { s, options } = withFoe(marches, 'grey-wolf', 4)
    let done = stepTrip(options, s, { type: 'action', id: 'run-for-it' })
    // The first turn may be the wolf's: the Company's turn comes after it.
    expect(done.state.encounter?.stage).toBe('acting')
    done = stepTrip(options, done.state, { type: 'action', id: 'turn-and-fight' })
    expect(done.state.encounter?.scene).toBeUndefined()
    expect(done.state.encounter).toBeDefined()
    expect(sideOfFirst(done.state)).toBe('party')
    expect(done.entries.map((e) => e.code)).toEqual(
      expect.arrayContaining(['ENCOUNTER_ENDED', 'ENCOUNTER_STARTED']),
    )
  })
})

/** Whose side acts first in the fight going on. */
const sideOfFirst = (s: SessionState) =>
  ['kael', 'mara'].includes(s.encounter!.order[0]) ? 'party' : 'foes'
