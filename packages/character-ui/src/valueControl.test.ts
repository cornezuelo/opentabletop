import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import ValueControl from './ValueControl.svelte'

describe('a value drawn as a bar', () => {
  /** The class names of the elements of a drawing, those Svelte adds aside. */
  const classes = (disabled: boolean) =>
    [
      ...render(ValueControl, {
        props: {
          view: { value: 2, max: 4, fill: 0.5, display: 'bar' },
          label: 'Health',
          locale: 'en',
          disabled,
          onset: () => {},
        },
      }).body.matchAll(/class="([^"]*)"/g),
    ].map((m) => m[1]!.split(' '))

  // The wrapper is named after the display: with the bar's own class too, it took the bar's
  // height and clipping, and on a touch screen the bar itself was left out of sight.
  it('never gives its wrapper the class of the bar itself', () => {
    for (const disabled of [true, false]) {
      const all = classes(disabled)
      expect(all.filter((c) => c.includes('gauge'))).toHaveLength(1)
      expect(all.find((c) => c.includes('control'))).toContain('bar')
      expect(all.filter((c) => c.includes('bar'))).toHaveLength(1)
    }
  })
})
