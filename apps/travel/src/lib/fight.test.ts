import type { SessionState } from '@open-tabletop/session'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bundledPacks } from '@open-tabletop/pack-ui/bundled'

/**
 * A fight of the Grey Marches played in Travel, as the stage tells it (docs/fight-turn.md): a
 * turn in one piece, nothing said of what it hasn't done, its end.
 */
async function openTravel() {
  vi.resetModules()
  const { render } = await import('svelte/server')
  const { TripRoom, tellFight, journalContext, translator } =
    await import('@open-tabletop/travel-ui')
  const session = await import('@open-tabletop/session')
  const { trip } = await import('./trip.svelte')
  const { systems, library } = await import('./packs.svelte')
  const { packTexts } = await import('@open-tabletop/oracle-ui')
  // The pack's names of what it rolls, as Travel's system view gives them.
  const texts = packTexts(
    () => library.registry,
    () => 'en',
  )
  const text = () =>
    render(TripRoom, {
      props: {
        trip,
        nameOf: texts.nameOf,
        system: trip.system,
        systems: systems.list,
        locale: 'en',
        tags: [],
        onsystem: () => {},
      },
    })
      .body.replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
  /** The fight as told from the trip's journal, whatever the screen shows. */
  const told = () => {
    const s = trip.saved.session!
    const context = journalContext({
      system: trip.system,
      session: s,
      locale: 'en',
      t: translator(() => 'en'),
      startDay: 1,
    })
    const from = s.journal.findLastIndex((e) => e.code === 'ENCOUNTER_STARTED')
    return tellFight(s.journal.slice(from), context, {
      whoName: (id) => session.participantName(s, id),
      isMain: (path) => path.endsWith('.health'),
      waiting: !!s.yours?.length,
    })
  }
  return { trip, session, text, told }
}

describe('a fight on the stage', () => {
  beforeEach(() => {
    localStorage.clear()
    // The player rolls their own rolls (their preference, in every trip).
    localStorage.setItem('opentabletop.dice', JSON.stringify({ rolls: 'mine' }))
    vi.spyOn(Math, 'random').mockReturnValue(0.42)
  })

  it('the Grey Marches: a blow of the player’s told in one piece, from the roll waiting to the fight’s end', async () => {
    const { trip, session: s, text, told } = await openTravel()
    await trip.create('grey-marches', 'spring')
    const rules = s.partyOf(trip.system)
    // Kael against one bandit on its last legs.
    trip.edit((x) => {
      let next: SessionState = {
        ...x,
        members: [s.newMember(rules, { id: 'kael', name: 'Kael' })],
      }
      next = s.applyResult(next, { effects: { 'present.bandit': 1 } }, {}, rules)
      next = s.applyResult(
        next,
        // (Refused mercy already: it would beg for it.)
        {
          effects: {
            'characters.bandit.values.health': '=1',
            'characters.bandit.conditions.refused': true,
          },
        },
        {},
        rules,
      )
      s.refreshParty(next, rules)
      return next
    })
    await trip.step({ type: 'action', id: 'stand' })
    // On to Kael's turn (the bandit may act first: its turn is the computer's).
    for (let i = 0; i < 6 && !s.encounterView(trip.saved.session!)?.choosing; i++)
      await trip.step({ type: 'encounter', what: 'next' })
    expect(s.encounterView(trip.saved.session!)?.choosing).toBe(true)
    expect(text()).toContain('Kael’s turn')

    await trip.step({ type: 'action', id: 'strike', with: { foe: 'bandit' } })
    // The blow waits for the player's roll: who, what and whom, and not a word of its result.
    const yours = trip.saved.session!.yours!
    expect(yours.map((y) => y.table)).toEqual(['grey-marches/blow'])
    let shown = text()
    expect(shown).toContain('Strike one down')
    // A lone foe: the blow's roll mode, and how it rolls.
    expect(shown).toContain('Kael: roll 1d6 for')
    expect(shown).toContain('2 rolls, the highest kept')
    expect(shown).not.toContain('Nothing on the table changes')
    expect(told().turns.at(-1)).toMatchObject({ who: 'Kael', stage: 'rolling', outcome: [] })

    await trip.step({ type: 'rolled', id: yours[0]!.id, total: 3 })
    // The bandit fell, was stripped by the computer, and the fight is over: all of it Kael's turn.
    expect(trip.saved.session!.encounter).toBeUndefined()
    expect(trip.saved.session!.yours ?? []).toEqual([])
    const fight = told()
    const turn = fight.turns.at(-1)!
    expect(turn).toMatchObject({ who: 'Kael', stage: 'told', what: 'Kael strikes at Bandit' })
    expect(turn.outcome[0]).toMatch(/^3 harm/)
    expect(turn.outcome).toContain('Bandit: Health: 1 → 0')
    expect(turn.outcome).toContain('Bandit falls')
    // Said once: its leaving is the fall; what its fall set off is apart, in words.
    expect(turn.outcome.filter((line) => line.includes('Bandit')).length).toBe(2)
    expect(turn.more.some((line) => line.startsWith('What the fallen leave: '))).toBe(true)
    expect([...turn.outcome, ...turn.more].join(' ')).not.toMatch(
      /present\.leave|Whoever acts|Moment:/,
    )
    expect(fight.ended).toMatchObject({ rounds: 1, gone: ['Bandit falls'] })
    shown = text()
    expect(shown).not.toContain('present.leave')
  }, 30_000)

  it('Core: a foe’s blow waits for the choice of the one it goes for, on the stage, each with its guard', async () => {
    const { trip, session: s, text } = await openTravel()
    await trip.create('core', 'spring')
    const rules = s.partyOf(trip.system)
    trip.edit((x) => {
      let next: SessionState = {
        ...x,
        members: [s.newMember(rules, { id: 'kael', name: 'Kael' })],
      }
      next = s.applyResult(next, { effects: { 'present.foe': 2 } }, {}, rules)
      s.refreshParty(next, rules)
      return next
    })
    await trip.step({ type: 'action', id: 'fight' })
    // Kael strikes (his dice rolled for him: the choice is asked whoever rolls), until a foe's
    // blow comes at him.
    for (let i = 0; i < 30 && !trip.saved.session!.yours?.some((y) => y.choice); i++) {
      const session = trip.saved.session!
      if (!session.encounter) break
      const roll = session.yours?.[0]
      if (roll) await trip.step({ type: 'resolveCheck', id: roll.id })
      else if (s.encounterView(session)?.choosing) {
        const foe = s.fightersHere(session)[0]!.character.id
        await trip.step({ type: 'action', id: 'strike', with: { foe } })
      } else await trip.step({ type: 'encounter', what: 'next' })
    }
    const waiting = trip.saved.session!.yours!.find((y) => y.choice)!
    expect(waiting.choice).toMatchObject({ by: 'kael', best: 'duck' })
    const shown = text()
    expect(shown).toContain('Kael: How do you take the blow?')
    expect(shown).toContain('Take it')
    expect(shown).toContain('Duck: +1 guard, once a round')
    // What came up so far: whose turn, and the row being played.
    expect(shown).toMatch(/Foe \d: The foe strikes/)
    await trip.step({ type: 'chosen', id: waiting.id, choice: 'duck' })
    expect(trip.saved.session!.yours?.some((y) => y.id === waiting.id) ?? false).toBe(false)
    expect(
      trip.saved.session!.journal.some((e) => e.data?.path === 'characters.kael.values.ducked'),
    ).toBe(true)
  }, 30_000)

  it('Ironsworn: a fight in no turns, entered and fought on the stage, a foe’s moves on its card', async () => {
    const { trip, session: s, text, told } = await openTravel()
    await trip.create('ironsworn', 'spring')
    const rules = s.partyOf(trip.system)
    trip.edit((x) => {
      let next: SessionState = {
        ...x,
        members: [
          s.newMember(rules, {
            id: 'kira',
            name: 'Kira',
            values: { filo: 3, corazon: 2, hierro: 2, sombra: 1, ingenio: 1 },
          }),
        ],
        acting: 'kira',
      }
      next = s.applyResult(next, { effects: { 'present.wolf': 1 } }, {}, rules)
      s.refreshParty(next, rules)
      return next
    })
    /** Answers what the trip asks and throws the player's dice, till nothing waits. */
    const goOn = async (answers: Record<string, string>) => {
      for (let i = 0; i < 30; i++) {
        const session = trip.saved.session!
        const roll = session.yours?.[0]
        const w = session.travel.waiting
        if (roll) await trip.step({ type: 'rolled', id: roll.id, total: 6 })
        else if (w?.ask) {
          const key = `${w.action}.${w.ask}`
          const choice = answers[key] ?? (/\.(usar|quemar)$/.test(key) ? 'no' : w.choices?.[0])
          await trip.step({ type: 'resume', choice } as never)
        } else if (w) await trip.step({ type: 'resume' })
        else break
      }
    }
    // Entering the fray: how it comes out says where Kira stands.
    await trip.step({ type: 'action', id: 'enter-fray' })
    await goOn({ 'enter-fray.stat': 'corazon', 'pay-the-price.como': 'obvio' })
    const fight = s.encounterView(trip.saved.session!)!
    expect(fight).toMatchObject({ turnless: true, choosing: true })
    const control = !!trip.saved.session!.members![0]!.conditions.iniciativa
    let shown = text()
    expect(shown).toContain(control ? 'Kira · In control' : 'Kira · Foe in control')
    expect(shown).toContain('Kira: what do you do?')
    // No round, no order: what fits the position is on the wolf's card, and nothing else.
    expect(shown).not.toContain('Round 1')
    const [move, not] = control ? ['strike', 'clash'] : ['clash', 'strike']
    const stage = shown.slice(shown.indexOf('Foes'), shown.indexOf('What happened in the fight'))
    expect(stage).toContain(control ? 'Strike' : 'Clash')
    expect(stage).not.toContain(control ? 'Clash' : 'Strike')
    expect(stage).toContain('All moves')
    expect(not).not.toBe(move)
    await trip.step({ type: 'action', id: move, with: { foe: 'wolf' } })
    await goOn({
      [`${move}.stat`]: 'hierro',
      [`${move}.opcion`]: 'impulso',
      'pay-the-price.como': 'obvio',
    })
    // The move told in one piece, at the foe it went for.
    const turn = told().turns.at(-1)!
    expect(turn).toMatchObject({ who: 'Kira', on: 'Lobo', stage: 'told' })
    shown = text()
    expect(shown).not.toContain('Kira: what do you do?')
    expect(trip.saved.session!.encounter?.stage).toBe('acting')
  }, 30_000)

  // Built in the private packs until it plays whole: skipped where they aren't.
  const starforged = bundledPacks.some((p) => p.personal && p.root === 'starforged')
  it.skipIf(!starforged)(
    'Starforged: the objective drawn on the card of the foe it’s against, one against nobody a card of its own',
    async () => {
      const { trip, session: s, text } = await openTravel()
      await trip.create('starforged', 'spring')
      const rules = s.partyOf(trip.system)
      trip.edit((x) => {
        let next: SessionState = {
          ...x,
          members: [
            s.newMember(rules, {
              id: 'vex',
              name: 'Vex',
              values: { filo: 3, corazon: 2, hierro: 2, sombra: 1, ingenio: 1 },
            }),
          ],
          acting: 'vex',
        }
        next = s.applyResult(next, { effects: { 'present.persona': 1 } }, {}, rules)
        s.refreshParty(next, rules)
        return next
      })
      const foe = trip.saved.session!.present![0]!.character
      const goOn = async (answers: Record<string, string>) => {
        for (let i = 0; i < 30; i++) {
          const session = trip.saved.session!
          const roll = session.yours?.[0]
          const w = session.travel.waiting
          if (roll) await trip.step({ type: 'rolled', id: roll.id, total: 6 })
          else if (w?.ask) {
            const key = `${w.action}.${w.ask}`
            const choice =
              answers[key] ?? (/\.(usar|quemar|probar)$/.test(key) ? 'no' : w.choices?.[0])
            await trip.step({ type: 'resume', choice } as never)
          } else if (w) await trip.step({ type: 'resume' })
          else break
        }
      }
      await trip.step({ type: 'action', id: 'enter-fray' })
      await goOn({
        'enter-fray.contra': 'enemigo',
        'enter-fray.foe': foe.id,
        'enter-fray.oraculo': 'no',
        'enter-fray.rango': '2',
        'enter-fray.stat': 'corazon',
        'enter-fray.opcion': 'control',
      })
      expect(s.encounterView(trip.saved.session!)).toMatchObject({ turnless: true })
      let shown = text()
      const stage = (t: string) =>
        t.slice(t.indexOf('Foes'), t.indexOf('What happened in the fight'))
      // On the foe's card: its objective, its rank and its track, and the moves taken on it.
      const onCard = stage(shown).slice(stage(shown).indexOf(foe.name!))
      expect(onCard).toContain('Combat objective')
      expect(onCard).toContain('Dangerous')
      expect(onCard).toContain('0/10')
      const control = !!trip.saved.session!.members![0]!.conditions['en-control']
      expect(onCard).toContain(control ? 'Strike' : 'Clash')
      // Another, against nobody: a card of its own.
      await trip.step({ type: 'action', id: 'set-objective' })
      await goOn({ 'set-objective.contra': 'nadie', 'set-objective.rango': '1' })
      shown = text()
      expect(stage(shown).split('Combat objective Rank:').length - 1).toBe(2)
      expect(stage(shown)).toContain('Troublesome')
    },
    30_000,
  )
})
