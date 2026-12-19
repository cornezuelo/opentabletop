import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import {
  applyResult,
  newMember,
  partyOf,
  rollDice,
  rollFacts,
  rollsAgain,
  settleTrip,
  startTrip,
  stepRolls,
  stepTrip,
  travelSystems,
  type SessionState,
  type TripAction,
} from '@open-tabletop/session'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import { corePack, greyMarchesPack } from '../../session/src/core.testing'
import {
  lastRolls,
  oracleOf,
  playAgain,
  playingWith,
  standing,
  withStep,
  type Playing,
  type Tape,
} from './steps'

const { registry } = loadPacks([...corePack(), ...greyMarchesPack()])
const systems = travelSystems(registry).systems
const core = systems.find((s) => s.id === 'core')!
const marches = systems.find((s) => s.id === 'grey-marches')!
const road: TravelWorld = {
  km: () => 1,
  place: () => ({ terrain: 'plains' }),
  neighbors: (id) => (id === 'a' ? ['b'] : ['a']),
  distance: () => 1,
  connections: () => ['road'],
}
const force: TripAction = { type: 'action', id: 'force-chest', with: { chest: 'chest' } }

/** A trip of Core's with Kael before a locked chest. */
function atTheChest(): SessionState {
  const rules = partyOf(core)
  const members = [newMember(rules, { id: 'kael', name: 'Kael' }, { kit: [] })]
  const { session } = startTrip({ system: core, location: 'a', seed: 'c', time: 9 * 60, members })
  const options = { system: core, world: road }
  return settleTrip(options, applyResult(session, { effects: { 'present.chest': 1 } }, {}, rules))
    .state
}

/** A trip as the player sees it: its journal's lines without when they were written. */
const seen = (s: SessionState) => ({
  ...s,
  journal: s.journal.map((e) => ({ ...e, at: undefined })),
})

describe('rolling again', () => {
  // A host that keeps its steps: each played with its own randomness, and played again.
  const oracle = createOracleEngine({ registry, random: seeded(7) })
  let trip = atTheChest()
  const play = (playing: Playing, action: () => void) => {
    const was = current
    current = playing
    try {
      action()
    } finally {
      current = was
    }
  }
  let current: Playing | undefined
  /** New randomness, as a host draws it (seeded here, to be the same each run). */
  const fresh = (seed: string) => playingWith(undefined, undefined, seeded(seed))
  const step = (action: TripAction) => {
    const options = {
      system: core,
      world: road,
      oracle: oracleOf(oracle, current),
      ...(current && { random: current.random, rolls: current.rolls }),
    }
    trip = stepTrip(options, trip, action).state
  }

  it('plays a step again as it came, and rolls one of its rolls again with Luck', async () => {
    const start = trip
    // A step whose 1d6 left the lock holding.
    let tape: Tape | undefined
    for (let n = 0; n < 50 && !tape; n++) {
      trip = start
      const playing = fresh(`s${n}`)
      play(playing, () => step(force))
      if (trip.present![0].character.conditions.locked) tape = playing.tape
    }
    expect(tape).toBeDefined()
    const once = trip
    // Played again from where it began, as it drew, it comes out the same.
    trip = start
    play(playingWith(tape, undefined, seeded('other')), () => step(force))
    expect(seen(trip)).toEqual(seen(once))
    const steps = withStep([], standing(start, undefined, 0), standing(once, undefined, 0), {
      tape: tape!,
      play: () => step(force),
      again: [],
    })
    // The step's one roll, Kael's: Luck rolls it again, for him.
    const rolls = lastRolls(steps[0], trip)
    expect(rolls).toHaveLength(1)
    expect(rolls[0]).toMatchObject({ who: 'kael', byHand: false, source: 'core/force-chest' })
    expect(rolls[0].result.total).toBeLessThanOrEqual(3)
    const offers = rollsAgain({ system: core, world: road }, trip, rolls)
    expect(offers).toContainEqual({ action: 'luck', who: 'kael', chooses: false, roll: rolls[0] })
    // Rolled again until the lock gives (a new randomness each time, as a host makes one).
    let again = 0
    let replayed = steps[0].replay
    for (; again < 50 && trip.present?.[0]?.character.conditions.locked; again++) {
      trip = once
      replayed = await playAgain(
        { ...steps[0], replay: steps[0].replay },
        {
          roll: { check: rolls[0].check, roll: rolls[0].roll },
          paid: {
            type: 'rolledAgain',
            id: 'luck',
            who: 'kael',
            was: rolls[0].result.total,
            check: rolls[0].check,
            roll: rolls[0].roll,
          },
        },
        {
          putBack: async () => void (trip = start),
          playing: play,
          step,
          now: () => trip,
          base: seeded(`again${again}`),
        },
      )
    }
    expect(trip.present![0].character.conditions).not.toHaveProperty('locked')
    // Its cost paid by Kael, once; the ten minutes passed once; the journal says both totals.
    expect(trip.members![0].values.luck).toBe(0)
    expect(trip.travel.time).toBe(start.travel.time + 10)
    const told = trip.journal.find((e) => e.code === 'ROLLED_AGAIN')!
    expect(told.data).toMatchObject({ action: 'luck', who: 'kael', was: rolls[0].result.total })
    expect(told.data!.now).toBeGreaterThanOrEqual(4)
    expect(replayed!.again).toHaveLength(1)
    // The step stands as played again, its lines numbered as they were; nothing left to spend.
    expect(trip.journal[0]!.id).toBe(once.journal[0]!.id)
    const now = stepRolls(trip, start.nextEntry)
    expect(now[0]!.result.total).toBe(told.data!.now)
    // Counted as rolled again once (`roll.again`), where it was never before.
    expect(rollFacts(rolls[0]).again).toBe(0)
    expect(rollFacts(now[0]!).again).toBe(1)
    expect(rollsAgain({ system: core, world: road }, trip, now)).toEqual([])
  })

  it('Core: Heave gives the roll played again +1 before it (its steps before reroll:), then costs 1 health', async () => {
    const start = atTheChest()
    const health = start.members![0]!.values.health as number
    expect(health).toBeGreaterThanOrEqual(2)
    // A step whose 1d6 left the lock holding.
    let tape: Tape | undefined
    let once: SessionState | undefined
    for (let n = 0; n < 50 && !tape; n++) {
      trip = start
      const playing = fresh(`h${n}`)
      play(playing, () => step(force))
      if (trip.present![0].character.conditions.locked) [tape, once] = [playing.tape, trip]
    }
    expect(tape).toBeDefined()
    const steps = withStep([], standing(start, undefined, 0), standing(once!, undefined, 0), {
      tape: tape!,
      play: () => step(force),
      again: [],
    })
    const [roll] = lastRolls(steps[0], once!)
    const offers = rollsAgain({ system: core, world: road }, once!, [roll!])
    expect(offers.map((o) => o.action).sort()).toEqual(['heave', 'luck'])
    // The same die again (the tape given back whole: the roll's own randomness as it came):
    // only the +1 Heave gives changes it.
    const was = roll!.result.total
    trip = once!
    await playAgain(
      steps[0],
      {
        roll: { check: roll!.check, roll: roll!.roll },
        paid: {
          type: 'rolledAgain',
          id: 'heave',
          who: 'kael',
          was,
          check: roll!.check,
          roll: roll!.roll,
        },
      },
      {
        putBack: async () => void (trip = start),
        playing: play,
        step,
        now: () => trip,
        base: seeded('heave'),
      },
    )
    const [now] = stepRolls(trip, start.nextEntry)
    // Rolled again, plus 1; the value of the day back to 0 once the roll was made.
    expect(now!.result.total).toBe(rollDice(now!.result)![0]! + 1)
    expect(trip.travel.today?.heave).toBe(0)
    expect(trip.members![0]!.values.health).toBe(health - 1)
    const told = trip.journal.find((e) => e.code === 'ROLLED_AGAIN')!
    expect(told.data).toMatchObject({ action: 'heave', who: 'kael', was })
  })

  it('the Grey Marches: Fortune rolls again the die picked of a lock that held, the other kept', async () => {
    const rules = partyOf(marches)
    const members = [
      newMember(rules, { id: 'kael', name: 'Kael', values: { stealth: 0 } }, { kit: [] }),
    ]
    const options = (playing?: Playing) => ({
      system: marches,
      world: road,
      oracle: oracleOf(oracle, playing),
      ...(playing && { random: playing.random, rolls: playing.rolls }),
    })
    const pick: TripAction = { type: 'action', id: 'pick-chest', with: { chest: 'grave-chest' } }
    let s: SessionState | undefined
    let start: SessionState | undefined
    let tape: Tape | undefined
    // A chest with a Lock, and a pick that failed (2d6 against 7 and its Lock).
    for (let n = 0; n < 80 && !tape; n++) {
      const { session } = startTrip({
        system: marches,
        location: 'a',
        seed: `m${n}`,
        time: 9 * 60,
        members,
      })
      start = settleTrip(options(), {
        ...applyResult(session, { effects: { 'present.grave-chest': 1 } }, {}, rules),
        acting: 'kael',
      }).state
      if (!start.present![0]!.character.values.lock) continue
      const playing = fresh(`p${n}`)
      s = stepTrip(options(playing), start, pick).state
      const roll = stepRolls(s, start.nextEntry)[0]
      if (roll?.against?.success === false) tape = playing.tape
    }
    expect(tape).toBeDefined()
    const [roll] = stepRolls(s!, start!.nextEntry)
    // Whoever acts pays from the Company's Fortune: the dice of it are theirs to pick.
    const offers = rollsAgain({ system: marches, world: road }, s!, [roll!])
    expect(offers).toEqual([{ action: 'fortune', who: 'kael', chooses: true, roll }])
    expect(rollFacts(roll!)).toMatchObject({ success: false, table: 'grey-marches/pick-chest' })
    const faces = rollDice(roll!.result)!
    expect(faces).toHaveLength(2)
    // The first die rolled again until it shows another face; the second stays as it came.
    let trip = s!
    for (
      let n = 0;
      n < 30 && rollDice(stepRolls(trip, start!.nextEntry)[0]!.result)![0] === faces[0];
      n++
    ) {
      let playing: Playing | undefined
      await playAgain(
        {
          before: standing(start!, undefined, 0),
          after: standing(s!, undefined, 0),
          replay: {
            tape: tape!,
            play: () => (trip = stepTrip(options(playing), trip, pick).state),
            again: [],
          },
        },
        {
          roll: { check: roll!.check, roll: roll!.roll, dice: [0] },
          paid: { type: 'rolledAgain', id: 'fortune', who: 'kael', was: roll!.result.total },
        },
        {
          putBack: async () => void (trip = start!),
          playing: (now, play) => {
            playing = now
            play()
            playing = undefined
          },
          step: (action) => (trip = stepTrip(options(playing), trip, action).state),
          now: () => trip,
          base: seeded(`d${n}`),
        },
      )
    }
    const now = rollDice(stepRolls(trip, start!.nextEntry)[0]!.result)!
    expect(now[0]).not.toBe(faces[0])
    expect(now[1]).toBe(faces[1])
    expect(trip.party!.values.fortune).toBe(start!.party!.values.fortune - 1)
    expect(trip.journal.some((e) => e.code === 'SAID' && e.data?.action === 'fortune')).toBe(true)
  })

  it('the Grey Marches: Look again rolls a failed scouting again, +1 to the skill, for fatigue', async () => {
    const rules = partyOf(marches)
    const members = [
      newMember(rules, { id: 'kael', name: 'Kael', values: { stealth: 2 } }, { kit: [] }),
    ]
    const options = (playing?: Playing) => ({
      system: marches,
      world: road,
      oracle: oracleOf(oracle, playing),
      ...(playing && { random: playing.random, rolls: playing.rolls }),
    })
    const scout: TripAction = { type: 'action', id: 'scout', with: { skill: 'stealth' } }
    const { session } = startTrip({
      system: marches,
      location: 'a',
      seed: 'la',
      time: 9 * 60,
      members,
    })
    const start: SessionState = { ...settleTrip(options(), session).state, acting: 'kael' }
    let s: SessionState | undefined
    let tape: Tape | undefined
    // A scouting that failed: a d6 over Kael's Stealth of 2.
    for (let n = 0; n < 80 && !tape; n++) {
      const playing = fresh(`l${n}`)
      s = stepTrip(options(playing), start, scout).state
      const roll = stepRolls(s, start.nextEntry).find((r) => r.source === 'grey-marches/scouting')
      if (roll?.against?.success === false) tape = playing.tape
    }
    expect(tape).toBeDefined()
    const roll = stepRolls(s!, start.nextEntry).find((r) => r.source === 'grey-marches/scouting')!
    expect(roll.against).toMatchObject({ target: 2 })
    // Offered beside Fortune (if the Company has any): the player chooses which pays.
    const offers = rollsAgain({ system: marches, world: road }, s!, [roll])
    expect(offers).toContainEqual({ action: 'look-again', who: 'kael', chooses: false, roll })
    let trip = s!
    let playing: Playing | undefined
    await playAgain(
      {
        before: standing(start, undefined, 0),
        after: standing(s!, undefined, 0),
        replay: {
          tape: tape!,
          play: () => (trip = stepTrip(options(playing), trip, scout).state),
          again: [],
        },
      },
      {
        roll: { check: roll.check, roll: roll.roll },
        paid: { type: 'rolledAgain', id: 'look-again', who: 'kael', was: roll.result.total },
      },
      {
        putBack: async () => void (trip = start),
        playing: (now, play) => {
          playing = now
          play()
          playing = undefined
        },
        step: (action) => (trip = stepTrip(options(playing), trip, action).state),
        now: () => trip,
        base: seeded('look'),
      },
    )
    // Rolled again against Stealth + 1; the effort back to 0 after it; the Company tired.
    const now = stepRolls(trip, start.nextEntry).find((r) => r.source === 'grey-marches/scouting')!
    expect(now.against).toMatchObject({ target: 3 })
    expect(trip.travel.today?.effort).toBe(0)
    expect(trip.party!.values.fatigue).toBe((s!.party!.values.fatigue as number) + 1)
    // Its line before the step played again, and what the roll was and is.
    expect(trip.journal.some((e) => e.code === 'SAID' && e.data?.action === 'look-again')).toBe(
      true,
    )
    expect(trip.journal.find((e) => e.code === 'ROLLED_AGAIN')!.data).toMatchObject({
      action: 'look-again',
    })
  })

  it('Core: Luck in a fight takes no turn, and is no offer for a foe’s roll', () => {
    const rules = partyOf(core)
    const members = [newMember(rules, { id: 'kael', name: 'Kael' }, { kit: [] })]
    const { session } = startTrip({ system: core, location: 'a', seed: 'f', time: 9 * 60, members })
    const options = { system: core, world: road, oracle }
    // The foes' turns at once, the player's choices made for them: the whole round in a step.
    let s = applyResult(
      { ...session, foesAtOnce: true, choosesForMe: true },
      { effects: { 'present.foe': 2 } },
      {},
      rules,
    )
    s = stepTrip(options, s, { type: 'action', id: 'fight' }).state
    const before = s
    // A blow that leaves a foe standing, so it strikes back in the same step.
    let played = s
    let rolls: ReturnType<typeof stepRolls> = []
    const theirs = (r: (typeof rolls)[number]) => r.who !== undefined && r.who !== 'kael'
    for (let n = 0; n < 40 && !(played.encounter && rolls.some(theirs)); n++) {
      const playing = fresh(`x${n}`)
      played = stepTrip(
        { ...options, oracle: oracleOf(oracle, playing), rolls: playing.rolls },
        before,
        { type: 'action', id: 'strike', with: { foe: 'foe' } },
      ).state
      rolls = stepRolls(played, before.nextEntry)
    }
    expect(played.encounter).toBeDefined()
    const kael = rolls.find((r) => r.source === 'core/strike')!
    expect(kael.who).toBe('kael')
    const offers = rollsAgain({ system: core, world: road }, played, rolls)
    expect(offers.map((o) => [o.action, o.who, o.roll.source])).toContainEqual([
      'luck',
      'kael',
      'core/strike',
    ])
    const paid = stepTrip(options, played, {
      type: 'rolledAgain',
      id: 'luck',
      who: 'kael',
      was: 1,
      now: 2,
    })
    // Nobody's turn went, nobody else acts; only the Luck spent, and the line that says so.
    expect(paid.state.encounter).toEqual(played.encounter)
    expect(paid.state.acting).toEqual(played.acting)
    expect(paid.state.lastStep).toBe(played.lastStep)
    expect(paid.state.members![0]!.values.luck).toBe(0)
    expect(paid.entries.at(-1)).toMatchObject({
      code: 'ROLLED_AGAIN',
      data: { was: 1, now: 2, name: 'Kael' },
    })
    // The foe's blow is the foe's roll: nobody of the party may spend Luck on it.
    const foes = rolls.filter(theirs)
    expect(foes.length).toBeGreaterThan(0)
    expect(rollsAgain({ system: core, world: road }, played, foes)).toEqual([])
  })

  it('offers nothing for a roll of nobody’s, nor for a step that can’t be played again', () => {
    const steps = withStep(
      [],
      standing(trip, undefined, 0),
      standing({ ...trip, nextEntry: 99 }, undefined, 0),
    )
    expect(lastRolls(steps[0], { ...trip, nextEntry: 99 })).toEqual([])
  })
})
