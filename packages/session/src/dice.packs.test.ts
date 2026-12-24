import { diceFacts } from '@open-tabletop/dice'
import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import { corePack, greyMarchesPack } from './core.testing'
import type { SessionState } from './index'
import { newMember } from './party'
import { partyOf, startTrip, stepTrip, travelSystems } from './trip'

const { registry, diagnostics } = loadPacks([...corePack(), ...greyMarchesPack()])
const { systems } = travelSystems(registry)
const marches = systems.find((s) => s.id === 'grey-marches')!
const rules = partyOf(marches)

// A wayside shrine on the heath.
const shrine: TravelWorld = {
  km: () => 1,
  place: () => ({ terrain: 'heath', tags: ['shrine'] }),
  neighbors: () => [],
  distance: () => 0,
  connections: () => [],
}
const optionsAt = (seed: string | number) => ({
  system: marches,
  world: shrine,
  oracle: createOracleEngine({ registry, random: seeded(seed) }),
})

/** A morning at the shrine, Kael acting (renown as given). */
const start = (seed: string, renown = 0): SessionState => {
  const kael = newMember(rules, { id: 'kael', name: 'Kael' })
  kael.values = { ...kael.values, renown }
  const { session } = startTrip({
    system: marches,
    location: 'a',
    members: [kael],
    seed,
    time: 9 * 60,
  })
  return { ...session, acting: 'kael' }
}

/** Casts the bones, the checks rolled by the computer; the state and the Augury's roll. */
function cast(seed: number, renown = 0) {
  const options = optionsAt(seed)
  let out = stepTrip(options, start(`bones-${seed}`, renown), { type: 'action', id: 'cast-bones' })
  const entries = [...out.entries]
  for (let j = 0; j < 4 && out.state.travel.pendingChecks.length; j++) {
    out = stepTrip(options, out.state, {
      type: 'resolveCheck',
      id: out.state.travel.pendingChecks[0].id,
    })
    entries.push(...out.entries)
  }
  const result = entries.find(
    (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'grey-marches/augury',
  )
  return { state: out.state, entries, result }
}

describe('dice of their own in the bundled packs', () => {
  it('load without problems', () => {
    expect(diagnostics.filter((d) => d.severity === 'error')).toEqual([])
    expect(registry.dice.get('grey-marches/bone')!.faces.map((f) => f.show ?? f.value)).toEqual([
      '☾',
      '·',
      3,
      4,
      '☼',
      '✦',
    ])
  })

  it('Core’s twist of fate reads the fate die’s marks', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) {
      const { resolution } = createOracleEngine({ registry, random: seeded(i) }).resolve(
        'core/twist-of-fate',
      )
      const marks = diceFacts(resolution.rolls![0]).marks
      seen.add(resolution.entry!)
      if (resolution.entry === 'boon') expect(marks).toEqual({ boon: 1 })
      if (resolution.entry === 'snag') expect(marks).toEqual({ snag: 1 })
      if (resolution.entry === 'nothing') expect(marks).toEqual({})
    }
    expect([...seen].sort()).toEqual(['boon', 'nothing', 'snag'])
  })

  it('the Grey Marches’ Cast the bones: three knucklebones at a shrine, read by their faces', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 60; i++) {
      const { result, state } = cast(i)
      expect(result).toBeDefined()
      const kind = /^Two crescents/.test(result!.text ?? '')
        ? 'ill'
        : /^Fair faces/.test(result!.text ?? '')
          ? 'fair'
          : /read the road/.test(result!.text ?? '')
            ? 'clear'
            : 'other'
      seen.add(kind)
      if (kind === 'ill') expect(state.stats.morale).toBeLessThan(start('x').stats.morale)
    }
    expect(seen).toContain('ill')
    expect(seen).toContain('fair')
    expect(seen).toContain('clear')
  })

  it('one with renown 2 casts four, Devout, the three that count most kept', () => {
    const options = optionsAt(1)
    const asked = stepTrip(
      options,
      { ...start('devout', 2), rollWay: 'all' },
      { type: 'action', id: 'cast-bones' },
    )
    let s = asked.state
    for (let j = 0; j < 4 && !s.yours?.length && s.travel.pendingChecks.length; j++)
      s = stepTrip(options, s, { type: 'resolveCheck', id: s.travel.pendingChecks[0].id }).state
    const yours = s.yours![0]
    expect(yours).toMatchObject({
      dice: '3d(dice.bone)',
      mode: 'grey-marches/devout',
      faces: { 'dice.bone': { id: 'grey-marches/bone' } },
    })
    expect(yours.faces!['dice.bone'].faces[0]).toMatchObject({ show: '☾', name: 'the crescent' })
    // Kael's own bones, given face by face: two suns, two crescents; a crescent
    // left out, the two fair faces kept.
    const done = stepTrip(options, s, { type: 'rolled', id: yours.id, dice: [[5, 5, 1, 1]] })
    const said = done.entries.find((e) => e.code === 'ORACLE_RESULT')
    expect(said?.text).toMatch(/^Fair faces/)
    expect(done.state.stats.morale).toBe(s.stats.morale + 1)
  })
})
