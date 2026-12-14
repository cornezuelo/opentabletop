import { showView } from '@open-tabletop/ui-kit'
/**
 * What the main area shows, mirrored in the URL hash so views can be linked (the trip panel's
 * **Open in Characters**): #/character/<id>, #/new[/<draft>], #/bestiary[/<bestiary>/<template>].
 */
export type View =
  | { name: 'welcome' }
  | { name: 'new'; draft?: string }
  | { name: 'bestiary'; bestiary?: string; template?: string }
  | { name: 'character'; id: string }

function parse(hash: string): View {
  const [name, id, template] = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent)
  if (name === 'character' && id) return { name, id }
  if (name === 'bestiary' && id && template) return { name, bestiary: id, template }
  if (name === 'new') return id ? { name, draft: id } : { name }
  if (name === 'bestiary') return { name }
  return { name: 'welcome' }
}

const format = (view: View): string =>
  view.name === 'character'
    ? `#/character/${encodeURIComponent(view.id)}`
    : view.name === 'new'
      ? view.draft
        ? `#/new/${encodeURIComponent(view.draft)}`
        : '#/new'
      : view.name === 'bestiary'
        ? view.bestiary && view.template
          ? `#/bestiary/${encodeURIComponent(view.bestiary)}/${encodeURIComponent(view.template)}`
          : '#/bestiary'
        : '#/'

export const nav = $state<{
  view: View
  /** A character to list even if it isn't opened (the first of several just made). */
  reveal?: string
  /** Counts the views opened (not those replaced), so a page opened again starts afresh. */
  opened: number
}>({ view: parse(location.hash), opened: 0 })

/** Shows a view; `replace` takes the place of the current history entry instead of adding one. */
export function go(view: View, replace = false): void {
  nav.view = view
  if (!replace) nav.opened++
  const hash = format(view)
  showView(hash, replace)
}

window.addEventListener('popstate', () => {
  nav.view = parse(location.hash)
  nav.opened++
})
