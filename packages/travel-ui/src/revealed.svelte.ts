import { tripTab } from './tripTab.svelte'

/** How much of the top is covered by what's pinned above a node (the trip's buttons). */
function pinnedAbove(node: HTMLElement): number {
  let height = 0
  for (let at: Element | null = node; at; at = at.parentElement)
    for (let s = at.previousElementSibling; s; s = s.previousElementSibling)
      if (s instanceof HTMLElement && getComputedStyle(s).position === 'sticky')
        height += s.offsetHeight
  return height
}

/**
 * Who a card shows in the Party or Here tab (`showInParty`, `showHere`): asked for, the card and the folds around
 * it open, and it's scrolled to, its head right under what's pinned at the top (never its
 * end, nor its head behind the trip's buttons).
 */
export function revealed(node: HTMLElement, id: string) {
  let current = id
  const stop = $effect.root(() => {
    $effect(() => {
      const shown = tripTab.shown
      if (!shown || shown.id !== current) return
      for (let d: HTMLElement | null = node; d; d = d.parentElement)
        if (d instanceof HTMLDetailsElement) d.open = true
      node.style.scrollMarginTop = `${pinnedAbove(node) + 6}px`
      node.scrollIntoView({ block: 'start', behavior: 'smooth' })
    })
  })
  return {
    update(next: string) {
      current = next
    },
    destroy: stop,
  }
}
