import { describe, expect, it } from 'vitest'
import type { JournalEntry, SessionState } from '@open-tabletop/session'
import { stepEndOf } from './stepEnd'
import { translator } from './i18n'
import type { JournalContext } from './journal'

/** A journal line of a step (beat `beat`), at `time`. */
const line = (
  n: number,
  beat: number | undefined,
  time: number,
  code: string,
  data?: Record<string, unknown>,
): JournalEntry => ({
  id: `j${n}`,
  time,
  at: `t${n}`,
  source: 'travel',
  code,
  ...(beat !== undefined && { beat }),
  ...(data && { data }),
})

const session = (journal: JournalEntry[], lastStep: number) =>
  ({ journal, lastStep, travel: { time: journal.at(-1)!.time } }) as unknown as SessionState

describe('the end of a step, summed up', () => {
  const context: JournalContext = {
    t: translator(() => 'en'),
    startDay: 1,
    hexLabel: (hex) => hex,
    nameOf: (id) => id,
    actionName: (id) => (id === 'march' ? 'March' : id),
  }

  it('is named by its action and all the time it took, and counts a change said twice once', () => {
    const journal = [
      line(1, undefined, 0, 'TRIP_STARTED'),
      line(2, 2, 0, 'ACTION_TAKEN', { action: 'march', minutes: 120 }),
      line(3, 2, 120, 'PLACE_ENTERED', { place: 'b' }),
      line(4, 4, 120, 'ACTION_TAKEN', { action: 'march', minutes: 180 }),
      line(5, 4, 300, 'PLACE_ENTERED', { place: 'c' }),
    ]
    const end = stepEndOf(session(journal, 2), context)!
    expect(end.title).toBe('March · 5 h')
    // The time the party went on after its first: a march that ended later than it said.
    const later = { ...session(journal, 2), travel: { time: 480 } } as unknown as SessionState
    expect(stepEndOf(later, context)!.title).toBe('March · 8 h')
    expect(end.first.id).toBe('j2')
  })

  it('is none for a short step that told and changed nothing', () => {
    const journal = [
      line(1, undefined, 0, 'TRIP_STARTED'),
      line(2, 2, 0, 'ACTION_TAKEN', { action: 'wait', minutes: 10 }),
    ]
    expect(stepEndOf(session(journal, 2), context)).toBeUndefined()
  })
})
