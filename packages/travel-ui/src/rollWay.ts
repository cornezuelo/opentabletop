import type { RollWay, SessionState } from '@open-tabletop/session'
import { dicePreferences, type DiceRolls } from '@open-tabletop/ui-kit'

/**
 * Who rolls a trip's dice is the player's preference (ui-kit's `dicePreferences.rolls`, in
 * **Preferences** of every app), not the trip's: every trip and scene follows it, saved ones
 * too. The session still carries it (`rollWay`), for the engine to read: a host gives it the
 * preference before every step (`followRollWay`).
 */

/**
 * The session with the way of rolling the player prefers (none: the computer rolls), and
 * whether the computer makes their choices too (**Always choose for me**, `choosesForMe`).
 */
export function followRollWay(session: SessionState): SessionState {
  const rolls = dicePreferences.rolls
  const way: RollWay | undefined = rolls && rolls !== 'computer' ? rolls : undefined
  const forMe = dicePreferences.choosesForMe
  if (session.rollWay === way && !!session.choosesForMe === forMe) return session
  const next = { ...session }
  if (way) next.rollWay = way
  else delete next.rollWay
  if (forMe) next.choosesForMe = true
  else delete next.choosesForMe
  return next
}

/** The player's choices made by the computer from now on, or not: kept, and the session follows. */
export function setChoosesForMe(session: SessionState, on: boolean): SessionState {
  dicePreferences.setChoosesForMe(on)
  return followRollWay(session)
}

/** The player's way of rolling changed (in a trip's **Rolls**): kept, and the session follows. */
export function setRollWay(session: SessionState, way: DiceRolls): SessionState {
  dicePreferences.setRolls(way)
  return followRollWay(session)
}
