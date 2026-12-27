/**
 * A textarea as tall as its text (a description, a long note), never cut mid-line nor
 * a box much taller than what it holds: at least its `rows`, at most `max` pixels (then it
 * scrolls). Used as `{@attach grow(value)}`: passing the value fits it again when it's set
 * from outside (undo, another language); typing fits it as it goes.
 */
export function grow(_value?: unknown, max = 480) {
  return (el: HTMLTextAreaElement) => {
    const fit = () => {
      const style = getComputedStyle(el)
      const edges =
        style.boxSizing === 'border-box'
          ? parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth)
          : -(parseFloat(style.paddingTop) + parseFloat(style.paddingBottom))
      el.style.height = 'auto'
      const height = Math.min(el.scrollHeight + edges, max)
      el.style.height = `${height}px`
      el.style.overflowY = el.scrollHeight + edges > max ? 'auto' : 'hidden'
    }
    fit()
    el.addEventListener('input', fit)
    // Narrower or wider, its lines wrap again.
    let width = el.clientWidth
    const resized = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      fit()
    })
    resized.observe(el)
    return () => {
      el.removeEventListener('input', fit)
      resized.disconnect()
    }
  }
}
