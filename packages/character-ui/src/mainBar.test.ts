import { mainValue } from '@open-tabletop/character-engine'
import { loadPacks } from '@open-tabletop/oracle-engine'
import { travelSystems } from '@open-tabletop/session'
import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import { corePack, greyMarchesPack } from '../../session/src/core.testing'
import { newMember } from '../../session/src/party'
import { partyOf } from '../../session/src/trip'
import MainBar from './MainBar.svelte'

const { registry } = loadPacks([...corePack(), ...greyMarchesPack()])
const marches = travelSystems(registry).systems.find((s) => s.id === 'grey-marches')!
const rules = partyOf(marches)
const sheet = rules.sheet!.def

describe("a character's main value as a bar, in a list", () => {
  const kael = newMember(rules, { id: 'kael', name: 'Kael' }, { kit: [] })
  const main = mainValue(sheet)!
  const width = (html: string) => Number(/width: ([\d.]+)%/.exec(html)?.[1])

  it('is as full as its value against its top, red when low, with its name and number', () => {
    const bar = (value: number) =>
      render(MainBar, {
        props: {
          sheet,
          character: { ...kael, values: { ...kael.values, [main]: value } },
          locale: 'en',
        },
      }).body
    const top = Number(/: \d+\/(\d+)"/.exec(bar(1))![1])
    expect(width(bar(top))).toBe(100)
    expect(bar(top)).not.toContain('low')
    expect(width(bar(1))).toBeCloseTo((1 / top) * 100)
    expect(bar(1)).toContain('low')
    expect(bar(1)).toMatch(new RegExp(`aria-label="[^"]+: 1/${top}"`))
  })
})
