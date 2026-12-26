import type { JournalEntry, SessionState } from '@open-tabletop/session'
import { lastStepBeats, tellBeat, type BeatTold } from './beats'
import type { JournalContext } from './journal'

/** A step this long or longer (game minutes) is summed up at its end even if nothing changed. */
export const SUMMED_FROM = 60

/**
 * The last step summed up, for the end of it: its first moment's title (_March · 8 h_), the
 * story of all its moments, everything it changed (the same change twice said once, ×2) and,
 * folded, the rules behind it. None for a step that took less than an hour and changed and
 * told nothing (waiting a moment), nor for what was rolled by hand after it.
 */
export function stepEndOf(session: SessionState, context: JournalContext): BeatTold | undefined {
  const beats = lastStepBeats(session).filter((b) => b.entries[0]!.beat !== undefined)
  if (!beats.length) return undefined
  const tolds = beats.map((b) => tellBeat(b, context, 'story'))
  const first: JournalEntry = beats[0]!.entries[0]!
  const last = beats.at(-1)!.entries.at(-1)!
  // Its title the whole step's: the action taken and all the time it took (a march of legs,
  // the time the party went on after its first).
  const taken = beats.flatMap((b) => b.entries.filter((e) => e.code === 'ACTION_TAKEN'))
  const minutes = Math.max(
    taken
      .filter((e) => e.data?.action === taken[0]?.data?.action)
      .reduce((sum, e) => sum + (Number(e.data?.minutes) || 0), 0),
    Math.max(last.time, session.travel.time) - first.time,
  )
  const head = beats[0]!
  const title =
    taken[0] && head.entries.includes(taken[0]) && minutes !== Number(taken[0].data?.minutes)
      ? tellBeat(
          {
            ...head,
            entries: head.entries.map((e) =>
              e === taken[0] ? { ...e, data: { ...e.data, minutes } } : e,
            ),
          },
          context,
          'story',
        ).title
      : tolds[0]!.title
  const changes = merged(tolds.flatMap((t) => t.changes))
  const lines = tolds.flatMap((t) => t.lines)
  if (!changes.length && !lines.length && last.time - first.time < SUMMED_FROM) return undefined
  return {
    id: `end:${first.id}`,
    title,
    lines,
    changes,
    why: tolds.flatMap((t) => t.why),
    notable: false,
    first,
  }
}

/** The same change said once, with how many times it came (_Ration −1 ×2_). */
function merged(changes: string[]): string[] {
  const counts = new Map<string, number>()
  for (const c of changes) counts.set(c, (counts.get(c) ?? 0) + 1)
  return [...counts].map(([c, n]) => (n > 1 ? `${c} ×${n}` : c))
}
