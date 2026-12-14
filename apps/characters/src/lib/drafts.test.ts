import { beforeEach, describe, expect, it } from 'vitest'
import { DRAFTS_KEY, draftId, dropDraft, keepDraft, readDrafts, worthKeeping } from './drafts'

const state = (name = '') => ({
  at: 1,
  name,
  values: {},
  arranged: {},
  chosen: {},
  seed: 'seed',
})

describe('drafts of characters half made', () => {
  beforeEach(() => localStorage.clear())

  it('keeps them under an opentabletop. key, the newest first, and throws them away', () => {
    keepDraft({ id: 'a', system: 'core/rules', state: state('Tobin'), updated: '2026-12-01' })
    keepDraft({ id: 'b', system: 'core/rules', state: state('Mira'), updated: '2026-12-02' })
    expect(readDrafts().map((d) => d.id)).toEqual(['b', 'a'])
    expect(localStorage.getItem(DRAFTS_KEY)).toContain('Tobin')

    // Kept again: replaced, not doubled.
    keepDraft({ id: 'a', system: 'core/rules', state: state('Old Tobin'), updated: '2026-12-03' })
    expect(readDrafts().map((d) => [d.id, d.state.name])).toEqual([
      ['a', 'Old Tobin'],
      ['b', 'Mira'],
    ])

    dropDraft('a')
    dropDraft('b')
    expect(readDrafts()).toEqual([])
    expect(localStorage.getItem(DRAFTS_KEY)).toBeNull()
  })

  it('reads nothing from what it cannot read', () => {
    localStorage.setItem(DRAFTS_KEY, '{broken')
    expect(readDrafts()).toEqual([])
  })

  it('keeps only what has something decided', () => {
    expect(worthKeeping(state())).toBe(false)
    expect(worthKeeping(state('Tobin'))).toBe(true)
    expect(worthKeeping({ ...state(), chosen: { kit: ['rope'] } })).toBe(true)
    expect(worthKeeping({ ...state(), values: { might: 2 } })).toBe(true)
  })

  it('gives ids unlike those kept', () => {
    keepDraft({ id: draftId(1000), system: 's', state: state('x'), updated: '2026-12-01' })
    expect(draftId(1000)).not.toBe(readDrafts()[0]!.id)
  })
})
