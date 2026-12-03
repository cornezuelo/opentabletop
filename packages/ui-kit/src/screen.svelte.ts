/**
 * How big the screen is, for the layouts that change with it (docs/mobile.md): a **phone**
 * (up to 700 px wide) shows one pane at a time, chosen in tabs at the bottom (`PaneTabs`); a
 * **tablet** (701–1000 px) shows the list beside the view, and what goes on the right (the
 * help, the Oracle's history) over it, as a drawer. Wider, every column in sight.
 *
 * The same widths are written in the apps' CSS (`@media (max-width: 700px)`,
 * `(max-width: 1000px)`); this is for what CSS can't do (which pane is shown, a menu instead
 * of a row of buttons).
 */
export const PHONE = 700
export const TABLET = 1000

class Screen {
  phone = $state(false)
  tablet = $state(false)
  /** A finger, not a mouse: no keyboard shortcuts to show, bigger targets. */
  touch = $state(false)
}

export const screen = new Screen()

if (typeof window !== 'undefined' && window.matchMedia) {
  const phone = window.matchMedia(`(max-width: ${PHONE}px)`)
  const tablet = window.matchMedia(`(max-width: ${TABLET}px)`)
  const touch = window.matchMedia('(pointer: coarse)')
  const read = () => {
    screen.phone = phone.matches
    screen.tablet = !phone.matches && tablet.matches
    screen.touch = touch.matches
  }
  read()
  for (const query of [phone, tablet, touch]) query.addEventListener('change', read)
}

/** Fired as an app opens something new: every app's `go` pushes its view into the address. */
const OPENED = 'opentabletop:opened'
if (typeof history !== 'undefined' && !(history.pushState as { opened?: true }).opened) {
  const push = history.pushState.bind(history)
  const pushState: typeof history.pushState & { opened?: true } = (...args) => {
    push(...args)
    window.dispatchEvent(new Event(OPENED))
  }
  pushState.opened = true
  history.pushState = pushState
}

/**
 * Puts an app's view into the address (`#/…`), as every app's `go` does: pushed, so the
 * browser's back returns to it, or put in place of the current one (`replace`). Opening again
 * what's open already (a tap on the list's chosen entry) changes no address but still shows the
 * view on a phone.
 */
export function showView(hash: string, replace = false): void {
  if (location.hash === hash) {
    if (!replace) window.dispatchEvent(new Event(OPENED))
    return
  }
  if (replace) history.replaceState(null, '', hash)
  else history.pushState(null, '', hash)
}

/** Whether the address names something open (the apps keep it in the hash). */
const named = () => typeof location !== 'undefined' && location.hash.replace(/^#\/?/, '') !== ''

/**
 * Which pane a phone shows, for an app with a list and a view (and maybe more): it opens on
 * the view when the address names something, else on the list; whatever is opened afterwards
 * (pushed into the address, or typed in it) shows the view, and going back to nothing open
 * (the phone's back) shows the list again.
 */
export class Panes<Id extends string = string> {
  current = $state('') as Id

  constructor(list: Id, view: Id) {
    this.current = named() ? view : list
    if (typeof window === 'undefined') return
    window.addEventListener(OPENED, () => (this.current = view))
    window.addEventListener('hashchange', () => (this.current = view))
    window.addEventListener('popstate', () => (this.current = named() ? view : list))
  }
}
