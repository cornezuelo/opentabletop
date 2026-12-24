import { makeCharacter, parseSheet } from '@open-tabletop/character-engine'
import { render } from 'svelte/server'
import type { Made } from './wizard'
import { describe, expect, it } from 'vitest'
import BuildPoints from './BuildPoints.svelte'
import CharacterWizard from './CharacterWizard.svelte'

/** The page as text, its comments out. */
const html = (body: string) => body.replace(/<!--[^>]*-->/g, '')

describe('making a character step by step', () => {
  // A made-up sheet: an origin chosen first, two skills it starts, then points that may lower
  // none of them, and a gift of the origin's own.
  const { sheet, errors } = parseSheet({
    kind: 'sheet',
    id: 'made-up',
    values: {
      lore: { default: 0, min: 0, max: 5 },
      song: { default: 0, min: 0, max: 5 },
    },
    build: { id: 'skills', points: 3, values: ['lore', 'song'], lower: 0 },
    items: {
      choose: {
        gift: { from: 'items.gifts', where: { 'item.tags': '{{chosen.origin}}' } },
      },
    },
  })

  it('reads', () => expect(errors).toEqual([]))

  /** The − and + buttons of each value, disabled or not, in order. */
  const minus = (body: string) =>
    [...html(body).matchAll(/<button[^>]*aria-label="([^"]+)"[^>]*>−<\/button>/g)].map((m) =>
      /disabled/.test(m[0]),
    )

  it('a value at where it starts goes no lower when the sheet lowers none (lower: 0)', () => {
    const props = { sheet: sheet!, build: sheet!.build as never, locale: 'en' }
    // Lore starts at 2 (the steps before), song at 0 (its min).
    const starts = { lore: 2, song: 0 }
    expect(minus(render(BuildPoints, { props: { ...props, starts } }).body)).toEqual([true, true])
    // Raised, it goes back down.
    const raised = render(BuildPoints, { props: { ...props, starts, values: { lore: 3 } } })
    expect(minus(raised.body)).toEqual([false, true])
  })

  it('a value may go under where it starts while the sheet lowers some (lower: 1), one at a time', () => {
    const one = { ...sheet!, build: { ...(sheet!.build as object), lower: 1 } } as typeof sheet
    const props = {
      sheet: one!,
      build: one!.build as never,
      locale: 'en',
      starts: { lore: 2, song: 2 },
    }
    expect(minus(render(BuildPoints, { props }).body)).toEqual([false, false])
    // Lore lowered already: song may not be too, lore may go lower still.
    const lowered = render(BuildPoints, { props: { ...props, values: { lore: 1 } } })
    expect(minus(lowered.body)).toEqual([false, true])
  })

  it('a choice that offers nothing yet is shown as nothing to choose, not as decided', () => {
    const preview = (made: Made) =>
      makeCharacter(
        sheet!,
        'made-up',
        { id: 'x', name: made.name },
        {
          chosen: made.chosen,
          offers: { gift: [] },
        },
      )
    const page = html(
      render(CharacterWizard, {
        props: {
          title: 'New',
          sheet: sheet!,
          locale: 'en',
          create: 'Create',
          // Nothing of the origin's own: no origin chosen yet.
          choices: [{ id: 'gift', choice: sheet!.items!.choose!.gift!, entries: [] }],
          preview,
          oncreate: () => {},
        },
      }).body,
    )
    const gift = page.slice(page.indexOf('>gift<') - 300, page.indexOf('>gift<') + 200)
    expect(gift).toContain('Nothing to choose yet')
    expect(gift).toMatch(/class="mark[^"]*"[^>]*>–</)
    expect(gift).not.toContain('✓')
  })
})
