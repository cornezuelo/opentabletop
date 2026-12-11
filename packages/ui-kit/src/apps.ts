/**
 * The OpenTabletop apps, for the shared header and the app switcher. Built together
 * (`make site`) they live side by side as `<site>/<app>/`; in development each runs on
 * its own port.
 */
import {
  APP_BLURBS,
  APP_ICON_SVGS,
  APP_LIST,
  APP_NAMES,
  FRAME,
  logoSvg,
  REPO,
} from './apps.data.mjs'

export { REPO }

export type AppId =
  'campaign' | 'map' | 'oracle' | 'travel' | 'characters' | 'notes' | 'packs' | 'manual'

export interface AppInfo {
  id: AppId
  /** Vite dev server port (vite.config.ts). */
  devPort: number
  /** False while the app doesn't exist yet: listed as coming soon. */
  available: boolean
}

export const APPS: AppInfo[] = APP_LIST

/** Gold-on-dark app icons (32×32 SVG), one style for the whole ecosystem. */
export const APP_ICONS: Record<AppId, string> = APP_ICON_SVGS

/** Each app's name, in the interface's language (English otherwise). */
export const appName = (id: AppId, locale: string): string =>
  (APP_NAMES[locale as keyof typeof APP_NAMES] ?? APP_NAMES.en)[id]

/** Each app's name in every language, for the dictionaries (`vocabulary.<locale>.apps`). */
export { APP_NAMES }

/** What each app is for, in the interface's language (English otherwise). */
export const appBlurb = (id: AppId, locale: string): string =>
  (APP_BLURBS[locale as keyof typeof APP_BLURBS] ?? APP_BLURBS.en)[id]

/** OpenTabletop's own mark as an image URL. */
export const logoUrl = (): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logoSvg())}`

export const appIconUrl = (id: AppId): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(APP_ICONS[id])}`

/**
 * An app's sign without its frame, to use as a CSS mask: drawn in the text's colour like
 * any other glyph (`background: currentColor; mask: url(…)`).
 */
export const appGlyphUrl = (id: AppId): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(APP_ICONS[id].replace(FRAME, ''))}`

/** Where another app is: its dev server in development, its sibling folder when built. */
export function appUrl(id: AppId): string {
  const app = APPS.find((a) => a.id === id)!
  const dev = (import.meta as { env?: { DEV?: boolean } }).env?.DEV
  // Rendered without a page (tests render on the server), the built layout.
  return dev && typeof location !== 'undefined'
    ? `${location.protocol}//${location.hostname}:${app.devPort}/`
    : `../${id}/`
}

/** A tab of a campaign in the Campaign app. */
export type CampaignTab =
  | 'overview'
  | 'world'
  | 'maps'
  | 'trips'
  | 'scenes'
  | 'characters'
  | 'factions'
  | 'timeline'
  | 'log'

/** A campaign in the Campaign app (the other apps' **Open in Campaign ↗**), at one of its tabs. */
export const campaignUrl = (id: string, tab?: CampaignTab): string =>
  `${appUrl('campaign')}#/campaign/${encodeURIComponent(id)}${tab && tab !== 'overview' ? `/${tab}` : ''}`

/**
 * A new scene of a campaign in the Campaign app, with those a result brings (by template:
 * the Oracle's **Open a scene**): `#/new-scene/<campaign>/<template>=<n>,…`.
 */
export const newSceneUrl = (campaign: string, present: Record<string, number>): string =>
  `${appUrl('campaign')}#/new-scene/${encodeURIComponent(campaign)}/${Object.entries(present)
    .map(([template, n]) => `${encodeURIComponent(template)}=${n}`)
    .join(',')}`

/** Reads `#/new-scene/<campaign>/<present>` (see `newSceneUrl`); null for anything else. */
export function parseNewScene(
  hash: string,
): { campaign: string; present: Record<string, number> } | null {
  const match = /^#\/new-scene\/([^/]+)(?:\/([^/]*))?\/?$/.exec(hash)
  if (!match) return null
  try {
    const present: Record<string, number> = {}
    for (const part of (match[2] ?? '').split(',').filter(Boolean)) {
      const [template, n] = part.split('=')
      const count = Number(n)
      if (template && Number.isInteger(count) && count > 0)
        present[decodeURIComponent(template)] = count
    }
    return { campaign: decodeURIComponent(match[1]), present }
  } catch {
    return null
  }
}

/** The Campaign app making a new campaign. */
export const newCampaignUrl = (): string => `${appUrl('campaign')}#/new`

/**
 * A map of Map or a trip of Travel put in a campaign from the Campaign app: a new
 * one (no `id`), or one kept there joining it (asking what stays, as its own settings do).
 */
export const inCampaignUrl = (app: 'map' | 'travel', campaign: string, id?: string): string =>
  `${appUrl(app)}#/in-campaign/${encodeURIComponent(campaign)}${id ? `/${encodeURIComponent(id)}` : ''}`

/**
 * A new map in Map from one a system is played on (its pack and the file there): in a
 * campaign kept there, or one of its own; with `play`, its trip starts at once.
 */
export const startMapUrl = (pack: string, path: string, campaign?: string, play = false): string =>
  `${appUrl('map')}#/start/${encodeURIComponent(pack)}/${path
    .split('/')
    .map(encodeURIComponent)
    .join('/')}${campaign ? `?in=${encodeURIComponent(campaign)}${play ? '&play' : ''}` : ''}`

/** Reads `#/start/<pack>/<path>[?in=<campaign>[&play]]` (see `startMapUrl`); null for anything else. */
export function parseStartMap(
  hash: string,
): { pack: string; path: string; campaign?: string; play?: true } | null {
  const match = /^#\/start\/([^/]+)\/(.+\.otd\.json)(?:\?in=([^&]+)(&play)?)?$/.exec(hash)
  if (!match) return null
  try {
    return {
      pack: decodeURIComponent(match[1]),
      path: match[2].split('/').map(decodeURIComponent).join('/'),
      ...(match[3] && { campaign: decodeURIComponent(match[3]) }),
      ...(match[4] && { play: true as const }),
    }
  } catch {
    return null
  }
}

/** A new blank map in a campaign, whatever map its system is played on. */
export const startBlankUrl = (campaign: string): string =>
  `${appUrl('map')}#/start-blank/${encodeURIComponent(campaign)}`

/** The campaign of `#/start-blank/<campaign>` (see `startBlankUrl`); null for anything else. */
export function parseStartBlank(hash: string): string | null {
  const match = /^#\/start-blank\/([^/]+)$/.exec(hash)
  try {
    return match && decodeURIComponent(match[1])
  } catch {
    return null
  }
}

/** Reads `#/in-campaign/<campaign>[/<id>]` (see `inCampaignUrl`); null for anything else. */
export function parseInCampaign(hash: string): { campaign: string; id?: string } | null {
  const match = /^#\/in-campaign\/([^/]+)(?:\/([^/]+))?\/?$/.exec(hash)
  if (!match) return null
  try {
    const campaign = decodeURIComponent(match[1])
    return match[2] ? { campaign, id: decodeURIComponent(match[2]) } : { campaign }
  } catch {
    return null
  }
}
