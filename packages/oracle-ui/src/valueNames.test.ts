import { loadPacks } from '@open-tabletop/oracle-engine'
import { describe, expect, it } from 'vitest'
import { translator, type OracleUiKey } from './i18n'
import { lookupKeys, valueNames } from './valueNames'

const { registry } = loadPacks([
  { path: 'sys/pack.yaml', content: 'id: sys\nversion: 0.1.0\nlocale: en\n' },
  {
    path: 'sys/travel.yaml',
    content: `kind: travel-rules
id: default
day: { start: '06:00', nightfall: '20:00' }
travel: { hoursPerDay: 8 }
terrains: {}
modes: { foot: { kmPerDay: 25 } }
values: { lost: { name: Lost, blocks: [travel.move] } }
reads: { danger: { name: Danger, description: How dangerous the hex is. } }
---
kind: clocks
id: default
clocks: { wyrm: { name: The Wyrm wakes, segments: 6 } }
---
kind: calendar
id: default
months: [{ id: thaw, name: Thaw, days: 30 }]
moons: [{ id: ember, name: the Ember Moon, cycle: 45 }]
---
kind: bindings
id: default
on: {}
stats: { survival: { name: Survival, description: Added to foraging. } }
reads:
  icon.guards: { name: Guards, description: How many guards watch the gates. }
---
kind: sheet
id: map
values: { finds: { name: Finds die, description: The die exploring rolls., steps: [4, 6] } }
`,
  },
  {
    path: 'sys/locales/es/travel.yaml',
    content: `bindings/default:
  reads: { icon.guards: { name: Guardias } }
`,
  },
])

describe('names of the values tables read', () => {
  const names = (locale: string) => {
    const t = translator(() => locale)
    return valueNames(
      () => registry,
      () => locale,
      (key) => {
        const text = t(key as OracleUiKey)
        return text === key ? undefined : text
      },
    )
  }

  it('come from the app for its facts and from the pack for its own', () => {
    const en = names('en')
    expect(en('holidays')).toMatchObject({ name: 'Holidays', description: expect.any(String) })
    expect(en('survival')).toEqual({ name: 'Survival', description: 'Added to foraging.' })
    expect(en('party.stats.survival').name).toBe('Survival')
    expect(en('icon.guards')).toEqual({
      name: 'Guards',
      description: 'How many guards watch the gates.',
    })
    expect(en('moons.pale').name).toBe('Moon: pale')
    // A value of the day the system declares, today and the day after.
    expect(en('lost').name).toBe('Lost')
    expect(en('yesterday.lost').name).toBe('Yesterday: Lost')
    // A sheet's value, wherever it's read from.
    expect(en('map.values.finds')).toEqual({
      name: 'Finds die',
      description: 'The die exploring rolls.',
    })
    expect(en('mystery')).toEqual({})
  })

  it('in the UI language, with the pack’s translations', () => {
    const es = names('es')
    expect(es('holidays').name).toBe('Fiestas')
    expect(es('icon.guards').name).toBe('Guardias')
    // Not translated: the pack's base text.
    expect(es('survival').name).toBe('Survival')
  })

  it('by their full names too: the place, the moment, the world', () => {
    const en = names('en')
    expect(en('time.season').name).toBe('Season')
    expect(en('place.terrain').name).toBe('Terrain')
    expect(en('time.moons.pale').name).toMatch(/: pale$/)
    // A place's own value, as the system says it reads it; a progress clock by its name.
    expect(en('place.danger')).toEqual({ name: 'Danger', description: 'How dangerous the hex is.' })
    expect(en('world.clocks.wyrm').name).toBe('The Wyrm wakes')
    expect(en('time.moons.ember').name).toBe('The Ember Moon')
    expect(en('place.faction').name).toBe('Faction')
    expect(en('place.nobody').name).toBeUndefined()
  })

  it('looks a key up by itself and its short names', () => {
    expect(lookupKeys('time.season')).toEqual(['time.season', 'season'])
    expect(lookupKeys('time.moons.ember')).toEqual(['time.moons.ember', 'moons.ember'])
    expect(lookupKeys('place.tags')).toEqual(['place.tags', 'tags'])
    expect(lookupKeys('place.danger')).toEqual(['place.danger', 'danger'])
    expect(lookupKeys('charisma')).toEqual(['charisma'])
  })
})
