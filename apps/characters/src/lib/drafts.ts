import type { WizardState } from '@open-tabletop/character-ui'

/**
 * Characters half made in **New character**, kept in this browser (and its backups) until
 * they're made or thrown away, to be taken up again where they were left.
 */
export interface Draft {
  id: string
  /** The system it's made with. */
  system: string
  /** A party of the system's party sheet. */
  party?: boolean
  /** The campaign it goes into, by id (absent: none). */
  campaign?: string
  state: WizardState
  /** When it last changed (ISO). */
  updated: string
}

export const DRAFTS_KEY = 'opentabletop.characters.drafts'

const store = (): Storage | undefined =>
  typeof localStorage === 'undefined' ? undefined : localStorage

/** The drafts kept, the newest first; none if what's kept can't be read. */
export function readDrafts(): Draft[] {
  try {
    const kept: unknown = JSON.parse(store()?.getItem(DRAFTS_KEY) ?? '[]')
    return Array.isArray(kept)
      ? (kept as Draft[])
          .filter((d) => d && typeof d.id === 'string' && d.state)
          .sort((a, b) => b.updated.localeCompare(a.updated))
      : []
  } catch {
    return []
  }
}

function write(drafts: Draft[]): void {
  if (drafts.length) store()?.setItem(DRAFTS_KEY, JSON.stringify(drafts))
  else store()?.removeItem(DRAFTS_KEY)
}

/** Whether a character being made has anything worth keeping: a name, or a step decided. */
export const worthKeeping = (state: WizardState): boolean =>
  !!state.name.trim() ||
  Object.keys(state.values).length > 0 ||
  Object.values(state.chosen).some((c) => c.length > 0)

/** Keeps a draft (another with its id replaced). */
export function keepDraft(draft: Draft): void {
  write([draft, ...readDrafts().filter((d) => d.id !== draft.id)])
}

/** Throws a draft away. */
export function dropDraft(id: string): void {
  write(readDrafts().filter((d) => d.id !== id))
}

/** A new draft's id, unlike those kept. */
export function draftId(now = Date.now()): string {
  const taken = new Set(readDrafts().map((d) => d.id))
  let id = `draft-${now.toString(36)}`
  for (let n = 2; taken.has(id); n++) id = `draft-${now.toString(36)}-${n}`
  return id
}
