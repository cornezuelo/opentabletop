/**
 * The arithmetic of dragging things in a list with a mouse or a finger (`dragDrop.ts` does
 * the pointer's part): when a press becomes a drag, how fast a list scrolls by itself near
 * its edges, and where a dropped entry goes. No DOM here.
 */

/** How far (px) a press moves before it's a drag, not a click or a tap. */
export const DRAG_START = 5

/** Whether a press that moved `dx`, `dy` from where it began is now a drag. */
export const isDrag = (dx: number, dy: number, start = DRAG_START) =>
  dx * dx + dy * dy >= start * start

/** How near an edge (px) a list starts scrolling by itself while something is dragged. */
export const SCROLL_EDGE = 48
/** The fastest it scrolls, in px a frame, with the pointer at (or past) the edge. */
export const SCROLL_SPEED = 18

/**
 * How many px a frame a box from `start` to `end` (on one axis) scrolls with the pointer at
 * `at`: towards the start (negative) or the end (positive), faster the nearer the edge, 0
 * away from both. A box smaller than two edges uses a third of its size for each.
 */
export function edgeScroll(
  at: number,
  start: number,
  end: number,
  edge = SCROLL_EDGE,
  max = SCROLL_SPEED,
): number {
  const size = end - start
  if (size <= 0) return 0
  const band = Math.min(edge, size / 3)
  if (at < start + band) return -Math.ceil(max * Math.min(1, (start + band - at) / band))
  if (at > end - band) return Math.ceil(max * Math.min(1, (at - (end - band)) / band))
  return 0
}

/** The list with the entry at `from` moved to `to` (the place of the one it was dropped on). */
export function moveEntry<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list]
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return next
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}
