/**
 * Moves an element to the end of the page's body while it's shown, so it covers everything:
 * an overlay drawn inside a panel would otherwise stay within that panel's layer, under what
 * sits above it (a button to hide the panel). Given a `target`, into that element instead
 * (a place a host keeps for it, such as the foot of a map).
 */
export function portal(node: HTMLElement, target?: HTMLElement): { destroy: () => void } {
  ;(target ?? document.body).appendChild(node)
  return { destroy: () => node.remove() }
}
