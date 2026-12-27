import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import Select from './Select.svelte'

describe('Select', () => {
  const props = {
    value: 'hands',
    label: 'Move to',
    options: [
      { value: '', label: 'In no place' },
      { value: 'hands', label: 'Hands' },
      { value: 'belt', label: 'Belt', unavailable: 'No room left there' },
    ],
    onchange: () => {},
  }

  it('shows what is chosen on its button, closed, never a native select', () => {
    const body = render(Select, { props }).body.replace(/<!--[^>]*-->/g, '')
    expect(body).not.toContain('<select')
    expect(body).toMatch(/role="combobox"[^>]*aria-label="Move to"/)
    expect(body).toMatch(/aria-expanded="false"/)
    expect(body).toMatch(/<span class="chosen[^"]*">Hands<\/span>/)
    expect(body).not.toContain('role="listbox"')
  })

  it('shows its placeholder, or the value as written, when no choice is it', () => {
    const body = (value: string, placeholder?: string) =>
      render(Select, { props: { ...props, value, placeholder } }).body
    expect(body('7')).toMatch(/class="chosen[^"]* empty">7</)
    expect(body('', 'Choose…')).toMatch(/>In no place</)
  })
})
