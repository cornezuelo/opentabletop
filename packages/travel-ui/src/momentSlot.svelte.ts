/**
 * Where a host shows what happens now in a trip (the moment card: what's told, an important
 * moment, a roll or a question waiting for the player, the step's end): an element it keeps
 * over its view, such as the foot of a map. A trip's panel puts its card there while the host
 * keeps one (`use:momentHost`), else in itself; `used` says a panel's card is there now, so a
 * strip that would say the same (Map's) leaves it to the card.
 */
class MomentSlot {
  el = $state<HTMLElement | null>(null)
  used = $state(false)
}

export const momentSlot = new MomentSlot()

/** The element a host keeps for the moment card (Map: the foot of the map). */
export function momentHost(node: HTMLElement): { destroy: () => void } {
  momentSlot.el = node
  return {
    destroy: () => {
      if (momentSlot.el === node) momentSlot.el = null
    },
  }
}
