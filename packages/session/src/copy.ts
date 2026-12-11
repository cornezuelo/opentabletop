import type { SessionState } from './index'

/**
 * A copy of a trip to change. Its journal's lines are shared with the original, as what was
 * written is never changed: copying a long trip's whole journal at every step of a fight is
 * what made it slow.
 */
export function copySession(session: SessionState): SessionState {
  const { journal, ...rest } = session
  return { ...structuredClone(rest), journal: [...journal] }
}
