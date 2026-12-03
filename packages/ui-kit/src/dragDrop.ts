import { edgeScroll, isDrag } from './drag'

/**
 * Dragging entries of a list onto others, the same with a mouse and a finger: our own drag by
 * pointer events, not the browser's drag and drop (which a finger hardly works). A handle
 * (`use:dragHandle`, or `DragGrip`) is pressed and moved; a copy of its entry follows the
 * pointer; the target under it (`use:dropTarget` of the same `list`) is told it's over and,
 * on release, gets what was dragged. Near the edges of the list's scrolling box (or the
 * page) it scrolls by itself. Escape, or a second finger, cancels.
 */

/** What a drop or a hover knows of the drag: its data and whether Shift is held. */
export interface DragInfo<T = unknown> {
  data: T
  shiftKey: boolean
}

export interface DragHandleOptions<T = unknown> {
  /** Which list it belongs to: it's only dropped on targets of the same list. */
  list: string
  data: T
  /** The element shown moving, found from the handle (default: its parent). */
  ghost?: string
  disabled?: boolean
  onstart?: () => void
  /** At the end of a drag, dropped or not. */
  onend?: () => void
}

export interface DropTargetOptions<T = unknown> {
  list: string
  /** Whether it takes what's dragged (default: anything of its list). */
  accepts?: (drag: DragInfo<T>) => boolean
  /** The drag came over it (true) or left it (false). */
  onover?: (over: boolean) => void
  ondrop: (drag: DragInfo<T>) => void
  disabled?: boolean
}

const targets = new Map<Element, DropTargetOptions<never>>()

/** Something dragged right now (a class on `<body>`, for the cursor and to stop selecting). */
const DRAGGING = 'ott-dragging'

/** The nearest box that scrolls on the y axis, from `node` up (none: the page). */
function scroller(node: Element | null): Element | null {
  for (let el = node; el && el !== document.body; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el)
    if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight)
      return el
  }
  return null
}

export function dragHandle<T>(node: HTMLElement, options: DragHandleOptions<T>) {
  let opts = options
  /** The press in progress, before and while it's a drag. */
  let press: {
    id: number
    x: number
    y: number
    dragging: boolean
    ghost?: HTMLElement
    dx: number
    dy: number
    over?: Element
    shiftKey: boolean
    box: Element | null
    frame: number
  } | null = null

  const info = (): DragInfo<T> => ({ data: opts.data, shiftKey: press?.shiftKey ?? false })
  /** The target of this list under a point, the innermost if they nest. */
  function targetAt(x: number, y: number): Element | undefined {
    for (let el = document.elementFromPoint(x, y); el; el = el.parentElement) {
      const t = targets.get(el) as DropTargetOptions<T> | undefined
      if (t && t.list === opts.list && !t.disabled) return el
    }
  }
  function setOver(el: Element | undefined) {
    if (!press) return
    const t = el && (targets.get(el) as DropTargetOptions<T> | undefined)
    const next = t && (t.accepts?.(info()) ?? true) ? el : undefined
    if (next === press.over) return
    if (press.over) targets.get(press.over)?.onover?.(false)
    press.over = next
    if (next) targets.get(next)?.onover?.(true)
  }

  function begin(x: number, y: number) {
    if (!press) return
    press.dragging = true
    const source = (opts.ghost ? node.closest(opts.ghost) : node.parentElement) ?? node
    const rect = source.getBoundingClientRect()
    press.dx = x - rect.left
    press.dy = y - rect.top
    const ghost = source.cloneNode(true) as HTMLElement
    ghost.classList.add('ott-drag-ghost')
    // A copy keeps what its fields show (a select's choice isn't copied with it).
    const fields = source.querySelectorAll('input, select, textarea')
    ghost.querySelectorAll('input, select, textarea').forEach((f, i) => {
      ;(f as HTMLInputElement).value = (fields[i] as HTMLInputElement).value
    })
    ghost.removeAttribute('id')
    Object.assign(ghost.style, {
      position: 'fixed',
      left: '0',
      top: '0',
      width: `${rect.width}px`,
      margin: '0',
      pointerEvents: 'none',
      zIndex: '10000',
      opacity: '0.9',
      boxShadow: '0 6px 18px rgb(0 0 0 / 35%)',
      background: 'var(--surface, var(--bg))',
      borderRadius: '4px',
    })
    document.body.append(ghost)
    press.ghost = ghost
    press.box = scroller(source)
    document.body.classList.add(DRAGGING)
    opts.onstart?.()
    place(x, y)
    press.frame = requestAnimationFrame(scroll)
  }
  let last = { x: 0, y: 0 }
  function place(x: number, y: number) {
    last = { x, y }
    if (!press?.ghost) return
    press.ghost.style.transform = `translate(${x - press.dx}px, ${y - press.dy}px)`
    setOver(targetAt(x, y))
  }
  /** Each frame while dragging: the list (and the page) scroll near their edges. */
  function scroll() {
    if (!press?.dragging) return
    const box = press.box
    if (box) {
      const r = box.getBoundingClientRect()
      const by = edgeScroll(last.y, Math.max(r.top, 0), Math.min(r.bottom, innerHeight))
      if (by) box.scrollTop += by
    }
    const page = edgeScroll(last.y, 0, innerHeight)
    if (page) scrollBy(0, page)
    setOver(targetAt(last.x, last.y))
    press.frame = requestAnimationFrame(scroll)
  }

  function finish(drop: boolean) {
    if (!press) return
    const p = press
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', up)
    removeEventListener('pointercancel', cancel)
    removeEventListener('pointerdown', second, true)
    removeEventListener('keydown', key, true)
    if (p.dragging) {
      cancelAnimationFrame(p.frame)
      p.ghost?.remove()
      document.body.classList.remove(DRAGGING)
      const target = p.over && targets.get(p.over)
      if (p.over) target?.onover?.(false)
      const what = info()
      press = null
      if (drop && target) (target as DropTargetOptions<T>).ondrop(what)
      opts.onend?.()
      // The click that follows a release isn't a click on what's under it.
      addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => removeEventListener('click', swallow, true), 0)
    }
    press = null
  }
  const swallow = (e: Event) => {
    e.stopPropagation()
    e.preventDefault()
  }

  function down(e: PointerEvent) {
    if (opts.disabled || press || e.button !== 0) return
    // A button inside the handle (a pill's ×) is pressed, not dragged.
    if (e.target !== node && (e.target as Element).closest('button, input, a, select, textarea'))
      return
    press = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      dragging: false,
      dx: 0,
      dy: 0,
      shiftKey: e.shiftKey,
      box: null,
      frame: 0,
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', cancel)
    addEventListener('pointerdown', second, true)
    addEventListener('keydown', key, true)
    if (e.pointerType === 'mouse') e.preventDefault()
  }
  function move(e: PointerEvent) {
    if (!press || e.pointerId !== press.id) return
    press.shiftKey = e.shiftKey
    if (!press.dragging) {
      if (!isDrag(e.clientX - press.x, e.clientY - press.y)) return
      begin(e.clientX, e.clientY)
    }
    e.preventDefault()
    place(e.clientX, e.clientY)
  }
  function up(e: PointerEvent) {
    if (!press || e.pointerId !== press.id) return
    press.shiftKey = e.shiftKey
    if (press.dragging) place(e.clientX, e.clientY)
    finish(true)
  }
  const cancel = (e: PointerEvent) => {
    if (press && e.pointerId === press.id) finish(false)
  }
  /** A second finger (to pinch or scroll) cancels the drag. */
  const second = (e: PointerEvent) => {
    if (press && e.pointerId !== press.id) finish(false)
  }
  function key(e: KeyboardEvent) {
    if (!press) return
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      finish(false)
    } else if (e.key === 'Shift' && press.dragging) {
      press.shiftKey = true
      setOver(targetAt(last.x, last.y))
    }
  }

  node.addEventListener('pointerdown', down)
  // The browser's own drag (of an image, a text) would steal the press.
  const native = (e: Event) => e.preventDefault()
  node.addEventListener('dragstart', native)
  // A finger on the handle drags it instead of scrolling the page.
  const touch = () => (node.style.touchAction = opts.disabled ? '' : 'none')
  touch()
  return {
    update(next: DragHandleOptions<T>) {
      opts = next
      touch()
    },
    destroy() {
      finish(false)
      node.removeEventListener('pointerdown', down)
      node.removeEventListener('dragstart', native)
    },
  }
}

export function dropTarget<T>(node: Element, options: DropTargetOptions<T>) {
  targets.set(node, options as DropTargetOptions<never>)
  return {
    update(next: DropTargetOptions<T>) {
      targets.set(node, next as DropTargetOptions<never>)
    },
    destroy() {
      targets.delete(node)
    },
  }
}
