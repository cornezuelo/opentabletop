import {
  cellCenter,
  cellDistance,
  keyOf,
  neighborCells,
  parseKey,
  type HexKey,
} from '@open-tabletop/hex'
import { loadLinks, makeLaidWays, placeLabel } from '../io/submaps'
import {
  askTimePassed,
  journalContext,
  keepInJournal,
  pacing,
  timeBehind,
  translator,
  showWaiting,
  whyText,
  followRollWay,
} from '@open-tabletop/travel-ui'
import {
  addEntry,
  calendarOf,
  SEASON_START_DAYS,
  seasonStart,
  type LaidPiece,
  startTrip,
  stepTrip,
  settleTrip,
  shareTrip,
  type Season,
  moveTrip,
  type SessionState,
  type TravelSystem,
  type TripAction,
  type RollOffer,
  type DicePicked,
  travels,
  tripAvailability,
  type JournalEntry,
} from '@open-tabletop/session'
import { oracleOf } from '@open-tabletop/campaign'
import { chooseOne, movingActions } from '@open-tabletop/travel-engine'
import { getLocale, t } from '../i18n/index.svelte'
import {
  cellOfPlace,
  DEFAULT_TOKEN_ICONS,
  type HexMap,
  type MapConnection,
  mapWalls,
  newId,
  partyToken,
  placeOfCell,
  type PlayState,
} from '@open-tabletop/map'
import { editor } from '../store/editor.svelte'
import { view } from '../store/view'
import { confirmAction, showToast } from '@open-tabletop/ui-kit'
import {
  keepMapSheet,
  MAX_HEARD,
  otherTrip,
  playTrip,
  takeMoments,
  tripOnMap,
  type CampaignTrip,
} from '@open-tabletop/campaign'
import { chooseSystem, keepOpenMap, openLibraryMap } from '../io/actions.svelte'
import { ARROWS } from '../tools/keyboardDraw'
import { terrainLabel } from '../terrainName'
import { joinedByCast } from './roster'
import { getSystem, mapSystemId, oracle } from './systems'
import { mapWorld, parsePlaceOn, withPieces } from '@open-tabletop/map'
import { tripStepped, worldBlocked, worldFactsNow } from './world.svelte'
import { packTexts } from '@open-tabletop/oracle-ui'
import { library } from './packs'
import { forgetSteps, recordStep, rollAgain, stepPlaying, undoStep } from './steps.svelte'

export { SEASON_START_DAYS, type Season }

// A march told a place at a time moves the party's token (and its trail) with the telling.
pacing.listen(() => editor.notify({ kind: 'tokens' }))

/**
 * The map as the trip sees it with the system's scale: its places, and the ways into its
 * sub-maps and out of it (the maps the library keeps).
 */
export function playWorld(system: TravelSystem, map: HexMap = editor.map) {
  return mapWorld(map, system.rules.travel.cellKm, editor.linked)
}

function current(): PlayState {
  return structuredClone(editor.map.play ?? NO_PLAY)
}

/**
 * The play state as it stands, not copied: for reading only (a step's engines copy what they
 * change). Copying it whole, journal and all, at every read made a step slow on a long trip.
 */
function viewed(): Readonly<PlayState> {
  return editor.map.play ?? NO_PLAY
}

const NO_PLAY: PlayState = { mode: 'simple', trail: [], showTrail: true }

function save(play: PlayState | undefined): void {
  editor.setPlay(play)
  keepTrip(play)
}

/** What the trip played that its campaign's journal hasn't got yet, copied in. */
function keepTrip(play: PlayState | undefined): void {
  const session = play && sessionOf(play)
  if (!session || !play.rules) return
  const system = getSystem(play.rules.system)
  const { campaign, map } = editor
  void keepInJournal(
    { id: campaign.id, name: campaign.name },
    { app: 'map', id: map.meta.id, name: map.meta.name },
    {
      system,
      session,
      startDay: play.rules.startDay,
      facts: worldFactsNow(),
      words: (locale) => ({
        hexLabel: placeLabel,
        terrainName: (id) => terrainLabel(id, locale),
        nameOf: packTexts(
          () => library.registry,
          () => locale,
        ).nameOf,
      }),
    },
  )
}

export function updatePlay(update: (play: PlayState) => PlayState): void {
  save(update(current()))
}

/** Where the party stands (its token's hex). */
export function partyLocation(): HexKey | undefined {
  return partyToken(editor.map)?.hex
}

/** Whether the party stands at this cell's place: on it, or anywhere in its room. */
export function partyAt(key: HexKey): boolean {
  const location = partyLocation()
  return !!location && placeOfCell(editor.map, location) === placeOfCell(editor.map, key)
}

/**
 * Moves the party token (creating it the first time). Like the rest of play, outside
 * the editor's undo history.
 */
function placeParty(hex: HexKey | undefined): void {
  const token = partyToken(editor.map)
  if (token?.hex === hex) return
  if (token) editor.map.tokens = editor.map.tokens.map((t) => (t === token ? { ...t, hex } : t))
  else if (hex) {
    const id = newId()
    editor.map.tokens = [
      ...editor.map.tokens,
      { id, name: '', kind: 'party', hex, iconId: DEFAULT_TOKEN_ICONS.party },
    ]
    if (editor.tool === 'play') editor.selectedToken = id
  }
  editor.notify({ kind: 'tokens' })
}

/**
 * The party token was dragged by hand (token tool): extend the trail and, during a trip,
 * put the party there (a jump, not travel: no time passes and the route is dropped).
 */
export function partyMoved(hex: HexKey | undefined): void {
  forgetSteps()
  const play = current()
  if (!hex) return save({ ...play, trail: [], rules: undefined })
  if (play.trail.at(-1) !== hex) play.trail = [...play.trail, hex]
  save(jump(play, hex))
}

/** The trip's party is now at `hex` without travelling: the route is dropped. */
function jump(play: PlayState, hex: HexKey): PlayState {
  const session = sessionOf(play)
  if (!session || !play.rules) return play
  const travel = { ...session.travel, ...standingOn(hex), progress: 0 }
  if (travel.location === hex) delete travel.at
  delete travel.destination
  delete travel.route
  return { ...play, rules: { ...play.rules, session: { ...session, travel } } }
}

/**
 * Another token became the party (or none is): the trip, its journal and time go on
 * with it, from where it stands; its trail starts there.
 */
export function partyChanged(): void {
  forgetSteps()
  const hex = partyLocation()
  const play = current()
  play.trail = hex ? [hex] : []
  save(hex ? jump(play, hex) : play)
}

/** A trip's place and where in it the party stands, standing on a cell (a room's: the room). */
function standingOn(cell: HexKey): { location: string; at?: string } {
  const location = placeOfCell(editor.map, cell)
  return location === cell ? { location } : { location, at: cell }
}

/** The rules-mode session, recreated if missing or from an incompatible save. */
export function sessionOf(play: PlayState): SessionState | null {
  const session = play.rules?.session as SessionState | undefined
  return session && typeof session === 'object' && session.travel?.location ? session : null
}

function newSession(
  play: PlayState,
  location: HexKey,
  system: string,
  season: Season = 'spring',
): PlayState {
  forgetSteps()
  // A system without travel rules plays no trips (Play says so).
  if (!travels(getSystem(system)))
    return {
      ...play,
      rules: { system, startDay: seasonStart(getSystem(system), season), session: null },
    }
  // Keep stats the user already set with this system; its declared defaults fill the rest.
  const { startDay, session } = startTrip({
    system: getSystem(system),
    // A cell of a room starts the trip in the room.
    location: placeOfCell(editor.map, location),
    season,
    stats: play.rules?.system === system ? sessionOf(play)?.stats : undefined,
    // …and its characters: the same party goes on to the next trip.
    members:
      play.rules?.system === system ? (sessionOf(play)?.members ?? play.rules.members) : undefined,
    // …and its party, the roster's if it was.
    ...(play.rules?.system === system && {
      party: sessionOf(play)?.party,
      partyRef: sessionOf(play)?.partyRef,
    }),
    // With the world clock running, trips start at the world's time.
    ...(editor.campaign.world && { time: editor.campaign.world.time }),
    // What the trip's rolls in conditions are seeded with: each trip its own.
    seed: Math.random().toString(36).slice(2, 10),
  })
  // The map's own sheet: the one the campaign keeps for it.
  // Who rolls its dice: as the player prefers.
  // …standing on that cell of the room.
  const { at } = standingOn(location)
  const here = tripOnMap(
    editor.campaign,
    followRollWay(at ? { ...session, travel: { ...session.travel, at } } : session),
    getSystem(system),
    editor.map.meta.id,
  )
  // Nobody in the party yet: the campaign's characters without a trip join it.
  const joined = here.members?.length ? here : joinedByCast(here, getSystem(system))
  return { ...play, rules: { system, startDay, session: joined } }
}

/** Play tool click: place the party, move it (simple) or set the destination (rules). */
export function clickHex(key: HexKey): void {
  const play = current()
  // The trip went on into another map: this one waits for it, untouched.
  if (play.away) return void showToast(t('submap.awayHere'), 'info', 6000)
  // A campaign has one party: placing it here (Simple) or a trip starting here pauses the one
  // going on elsewhere first, else the party would be put where it isn't drawn.
  const other = otherTrip(editor.campaign, mapTrip())
  if (other && (play.mode === 'simple' || !sessionOf(play)))
    return void claimThen(other, () => clickHex(key))
  const location = partyLocation()
  // The party is placed and a system chosen, but the trip hasn't started: it starts
  // where the party is, heading for the hex clicked.
  if (play.mode === 'rules' && location && !sessionOf(play)) {
    // A system without travel rules plays no trips (Play says so).
    if (!travels(getSystem(mapSystemId()))) return
    save(newSession(play, location, mapSystemId()))
    layFirstPiece()
    if (key !== location) headFor(key)
    return
  }
  if (play.mode === 'simple' || !location || !sessionOf(play)) {
    if (location === key && (play.mode === 'simple' || sessionOf(play))) return
    placeParty(key)
    if (play.trail.at(-1) !== key) play.trail = [...play.trail, key]
    if (play.mode !== 'rules') return save(play)
    save(newSession(play, key, mapSystemId()))
    return layFirstPiece()
  }
  headFor(key)
}

/**
 * The trip heads for a cell (a cell of a room: the room, standing there once in it). Already
 * in its room, the party steps across to it.
 */
function headFor(cell: HexKey): void {
  const travel = sessionOf(viewed())?.travel
  const across =
    !!travel &&
    cell !== (travel.at ?? travel.location) &&
    placeOfCell(editor.map, cell) === travel.location
  if (across) return stepInside(cell)
  step({ type: 'setDestination', place: cell })
}

/** A map laid piece by piece starts under the party's feet, as soon as a trip stands on it. */
function layFirstPiece(): void {
  const session = sessionOf(viewed())
  if (!session || viewed().discover?.on !== true || viewed().discover?.reveal !== 'pieces') return
  if (session.travel.destination) return
  step({ type: 'setDestination', place: session.travel.location })
  editSession((s) => {
    const travel = { ...s.travel }
    delete travel.destination
    return { ...s, travel }
  })
}

/** Whether a map has nothing drawn yet: what a trip finds is all it will have. */
export const blankMap = (): boolean =>
  !Object.values(editor.map.hexes).some((hex) => hex.terrain) &&
  !editor.map.tokens.some((token) => token.kind === 'party')

/**
 * Starts playing a blank map: the party at the way that leads here, or in the middle of the
 * map, on a trip of the map's system.
 */
export function startOnBlankMap(): void {
  const { width, height } = editor.map.grid
  const start = editor.map.meta.parent?.ways[0]?.entrance
  editor.tool = 'play'
  setMode('rules')
  clickHex((start ?? keyOf({ col: Math.floor(width / 2), row: Math.floor(height / 2) })) as HexKey)
  lookAtParty()
}

/**
 * Starts playing a map just made: where its party stands, or in the middle of one to be
 * discovered; any other, placing the party starts it.
 */
export function startPlaying(): void {
  editor.tool = 'play'
  if (partyLocation()) setMode('rules')
  else if (blankMap() && editor.map.play?.discover?.on) startOnBlankMap()
  else showToast(t('play.placeFirst'), 'info', 6000)
  lookAtParty()
}

/** The view on the party, close enough to see where it stands. */
function lookAtParty(): void {
  const hex = partyLocation()
  if (hex) view.centerOn(parseKey(hex))
}

/**
 * The party walks to a cell (or a place of another map): the route planned as for a click,
 * and the system's way of going on taken at once. A place no route reaches stays out of
 * reach: nothing moves, and it says so (`refused`). A cell of its own room is a step across it.
 */
export function walkTo(to: string, refused = t('play.noWayThere')): void {
  const session = sessionOf(viewed())
  if (!session) return
  const place = parsePlaceOn(to) ? to : placeOfCell(editor.map, to)
  if (to === (session.travel.at ?? session.travel.location)) return
  if (place === session.travel.location && !parsePlaceOn(to)) return stepInside(to as HexKey)
  const rules = getSystem(mapSystemId()).rules
  const onward = rules.travel.onward
  const id = onward ? onward.do.replace(/^actions\./, '') : movingActions(rules)[0]
  // Lost for the day, a check waiting, a rule of the system: nothing moves, and it says why.
  const why = walkBlocked(id)
  if (why) return void showToast(why, 'info', 6000)
  step({ type: 'setDestination', place: to })
  // No way there: the way it had before isn't taken instead.
  const travel = sessionOf(viewed())?.travel
  if (travel?.destination !== to || !travel.route || travel.route.length < 2)
    return void showToast(refused, 'info', 5000)
  if (id) step({ type: 'action', id, ...(onward?.with && { with: onward.with }) })
}

/**
 * A connection clicked in Play (a door): on a trip, the party walks to its side of it (the
 * cell in its own place, else the nearer end), where what's done at a door is at hand, and
 * the trip's panel shows it. Without a trip, a click on the cell it starts from.
 */
export function goToConnection(connection: MapConnection): void {
  const travel = sessionOf(viewed())?.travel
  const [a, b] = connection.between
  if (!travel || !onTrip()) return clickHex(a)
  const here = (travel.at ?? travel.location) as HexKey
  const away = (cell: HexKey) =>
    parsePlaceOn(here) || parsePlaceOn(cell)
      ? Infinity
      : cellDistance(parseKey(here), parseKey(cell), editor.map.grid)
  const side =
    [a, b].find((cell) => placeOfCell(editor.map, cell) === travel.location) ??
    (away(a) <= away(b) ? a : b)
  if (side !== here) walkTo(side)
  showPlayPanel()
}

/**
 * The party steps across its room to a cell, each step's time passing as the system says,
 * but not while the trip is held (a check or a pause waiting for Continue, a fight): it says why.
 */
function stepInside(cell: HexKey): void {
  const why = walkBlocked(undefined)
  if (why) return void showToast(why, 'info', 6000)
  step({ type: 'step', to: cell })
}

/** Why the party can't walk now (the trip held, or its way of going on), in words; '' if it can. */
function walkBlocked(action: string | undefined): string {
  const play = viewed()
  const session = sessionOf(play)
  if (!session || !play.rules) return ''
  const system = getSystem(play.rules.system)
  const blocked = tripAvailability(
    { system, world: playWorld(system), facts: worldFactsNow() },
    session,
  )
  const because = blocked.travel ?? (action ? blocked[action] : undefined)
  if (!because) return ''
  const context = journalContext({
    system,
    session,
    locale: getLocale(),
    t: translator(getLocale),
    startDay: play.rules.startDay,
    facts: worldFactsNow(),
  })
  return whyText(because, context) || t('play.noWayThere')
}

/** What to do next, in words: where to head (`again`: having arrived), or which exit to open. */
export function destinationHelp(again = false): string {
  if (viewed().discover?.on && viewed().discover?.reveal === 'pieces') return t('play.exitsHelp')
  return t(again ? 'play.newDestination' : 'play.destinationHelp')
}

/** Whether the trip's panel is in sight: Play's view of the side panel, not hidden. */
export const playPanelShown = (): boolean =>
  !editor.panelHidden && editor.panelView === 'tool' && editor.tool === 'play'

/** Brings the trip's panel into sight. */
export function showPlayPanel(): void {
  editor.tool = 'play'
  editor.panelView = 'tool'
  editor.panelHidden = false
}

/** **Choose…** in the strip: the panel, scrolled to what the trip waits for and marked. */
export function showWaitingInPanel(): void {
  showPlayPanel()
  showWaiting()
}

/** Whether a trip goes on here: what the party does then follows its rules. */
export const onTrip = (): boolean =>
  viewed().mode === 'rules' && !viewed().away && !!sessionOf(viewed())

/** W A S D, as the arrows in Play. */
const WASD: Record<string, string> = {
  w: 'arrowup',
  a: 'arrowleft',
  s: 'arrowdown',
  d: 'arrowright',
}

/**
 * Playing with the keyboard: an arrow (or W A S D) steps the party onto the cell that way. In
 * a room (a region played as one place) a cell of the same room is a step across it (its
 * time passing, entering nothing); a cell of another place, through a door or an opening, is
 * a step of the trip there. A wall, the map's edge or a place no step reaches stops it: never
 * another cell instead. True if the key was for it.
 */
export function walkByKey(key: string): boolean {
  const direction = ARROWS[WASD[key] ?? key]
  if (!direction || editor.mode !== 'play' || !onTrip()) return false
  const next = cellToward(direction)
  const place = next && placeOfCell(editor.map, next)
  if (!next || !place) showToast(t('play.noWayThere'), 'info', 5000)
  else {
    const terrain = editor.map.hexes[next]?.terrain
    walkTo(next, t('play.notThrough', { terrain: terrain ? terrainLabel(terrain) : next }))
  }
  return true
}

/**
 * The cell a key's direction on the screen steps onto from the party's: of the cells next to
 * it lying most nearly that way (on hexes two may, where none lies straight that way), the
 * first with no wall between that is its own room or a place a step reaches; else the far end
 * of a connection drawn from its cell straight that way (a door across a thick wall).
 */
export function cellToward(direction: { x: number; y: number }): HexKey | undefined {
  const here = partyLocation()
  if (!sessionOf(viewed()) || !here) return undefined
  const { grid } = editor.map
  const start = cellCenter(parseKey(here), grid, 1)
  const fit = (cell: HexKey) => {
    const to = cellCenter(parseKey(cell), grid, 1)
    const [x, y] = [to.x - start.x, to.y - start.y]
    return (x * direction.x + y * direction.y) / (Math.hypot(x, y) || 1)
  }
  const reached = new Set(playWorld(getSystem(mapSystemId())).neighbors(here))
  const reaches = (cell: HexKey) => reached.has(cell)
  const near = neighborCells(parseKey(here), grid).map((cell) => keyOf(cell) as HexKey)
  const best = Math.max(...near.map(fit))
  const walls = mapWalls(editor.map)
  const next =
    best > 0.4
      ? near.find((cell) => fit(cell) >= best - 0.01 && !walls.between(here, cell) && reaches(cell))
      : undefined
  return (
    next ??
    editor.map.connections
      .flatMap(({ between: [a, b] }) => (a === here ? [b] : b === here ? [a] : []))
      .find((cell) => !near.includes(cell) && fit(cell) > 0.9 && reaches(cell))
  )
}

export function setMode(mode: PlayState['mode']): void {
  const play = current()
  play.mode = mode
  const location = partyLocation()
  if (mode !== 'rules' || !location || sessionOf(play)) return save(play)
  // A trip starting here pauses the one going on elsewhere in the campaign first.
  const other = otherTrip(editor.campaign, mapTrip())
  if (other) {
    save(play)
    return void claimThen(other, () => save(newSession(current(), location, mapSystemId())))
  }
  save(newSession(play, location, mapSystemId()))
}

/**
 * Starts a new trip (with another system, which becomes the campaign's, asking first if
 * other maps or trips are in it, or season); the party stays where it is. False if not.
 */
export async function restartRules(system: string, season: Season): Promise<boolean> {
  // A campaign has one party: a trip starting here pauses the one going on elsewhere first,
  // else it would start with its party not drawn.
  const other = otherTrip(editor.campaign, mapTrip())
  if (other && !(await confirmAction(t('play.pauseOther', { trip: other.name })))) return false
  if (!(await chooseSystem(system))) return false
  if (other) {
    editor.setPlaying(mapTrip())
    editor.notify({ kind: 'tokens' })
  }
  newTrip(system, season)
  return true
}

function newTrip(system: string, season: Season): void {
  // A new trip here: the one gone to another map stays there, and this map plays again, with
  // rules (started from Play without rules, it was made but never shown).
  const play: PlayState = { ...current(), mode: 'rules' }
  delete play.away
  const location = partyLocation()
  if (!location) {
    // Nothing shows yet: say what starts it.
    showToast(t('play.placeFirst'), 'info', 6000)
    return save({
      ...play,
      rules: { system, startDay: seasonStart(getSystem(system), season), session: null },
    })
  }
  save(newSession(play, location, system, season))
}

/** The map's trip, as the trip going on in its campaign. */
const mapTrip = (): CampaignTrip => ({
  app: 'map',
  id: editor.map.meta.id,
  name: editor.map.meta.name,
})

/**
 * Makes the map's trip the one going on in its campaign: if another trip played there last
 * (one of Travel's, another map's), asks to pause it; then goes on with `then`.
 */
async function claimThen(other: CampaignTrip, then: () => void): Promise<void> {
  if (!(await confirmAction(t('play.pauseOther', { trip: other.name })))) return
  editor.setPlaying(mapTrip())
  editor.notify({ kind: 'tokens' })
  then()
}

/** Plays `action`, hearing the world's moments before and after it. */
function stepHearing(action: TripAction, heard = 0): void {
  recordStep(() => {
    if (heard === 0) hearWorld()
    stepOnly(action)
    hearWorld(heard)
  })
}

/** The campaign's clock went on without the trip: the party lives that time or skips it. */
async function catchUpThen(until: number, action: TripAction): Promise<void> {
  const play = current()
  const session = sessionOf(play)
  if (!session || !play.rules) return
  const system = getSystem(play.rules.system)
  const choice = await askTimePassed(getLocale(), session, until, calendarOf(system))
  if (!choice) return
  if (choice === 'live') stepHearing({ type: 'wait', until })
  else {
    // What the world had waiting for the party passed it by.
    editor.takeWorld({ campaign: takeMoments(editor.campaign, system.rules).campaign })
    recordStep(() => stepOnly({ type: 'skip', until }))
  }
  stepHearing(action)
}

/**
 * Runs a travel action through the session (Oracle resolves bound checks). The trip hears
 * the moments of the world first, those that came while it wasn't stepping (a clock filled
 * by hand, in another app), and then those its step made happen.
 */
export function step(action: TripAction, heard = 0): void {
  const play = viewed()
  const session = sessionOf(play)
  if (!session || !play.rules) return
  // The player acts: what's left of a march being told is told at once.
  if (heard === 0) pacing.finish()
  // The campaign's world waits for the player: the trip doesn't move until it's answered.
  if (heard === 0 && worldBlocked()) return
  // One trip at a time in a campaign: another one that played there last is paused first.
  const other = otherTrip(editor.campaign, mapTrip())
  if (other) return void claimThen(other, () => step(action))
  if (playTrip(editor.campaign, mapTrip()) !== editor.campaign) editor.setPlaying(mapTrip())
  const time = editor.campaign.world?.time
  if (heard === 0 && timeBehind(session, time)) return void catchUpThen(time, action)
  stepHearing(action, heard)
}

/**
 * The moments the world has waiting for the map's trip, if it's the one going on in its
 * campaign: each told in its journal and played (an action's `on:`, a check's `at:`).
 */
export function hearWorld(heard = 0): void {
  recordStep(() => hearNow(heard))
}

function hearNow(heard: number): void {
  const play = editor.map.play
  if (heard >= MAX_HEARD || !play?.rules || !sessionOf(play)) return
  if (!editor.campaign.playing || otherTrip(editor.campaign, mapTrip())) return
  const taken = takeMoments(editor.campaign, getSystem(play.rules.system).rules)
  if (taken.campaign === editor.campaign) return
  editor.takeWorld({ campaign: taken.campaign })
  for (const { at, clock, told } of taken.heard) {
    const now = current()
    const trip = sessionOf(now)
    if (!trip || !now.rules) return
    // A full clock is told; a world turn too if played elsewhere (here, as it was played).
    const line =
      clock !== undefined
        ? { code: 'CLOCK_FILLED', text: clock }
        : told && { code: 'WORLD_TURN', ...told }
    if (line) {
      const session = addEntry(trip, { source: 'travel', ...line })
      save({ ...now, rules: { ...now.rules, session } })
    }
    if (at !== undefined) step({ type: 'moment', at }, heard + 1)
  }
}

/**
 * A room laid on cells the trip stood on takes them in: the trip is in the room, one place to
 * the rules, standing on its cell, as on any cell of a room.
 */
function intoRooms(state: SessionState): SessionState {
  const place = (p: string) => (parsePlaceOn(p) ? p : placeOfCell(editor.map, p))
  const { location, at } = state.travel
  const cell = at ?? location
  const travel = { ...state.travel, location: place(cell) }
  if (travel.location !== cell) travel.at = cell
  // Those present on those cells are in the room too: else a fight met as the room was laid
  // would find nobody there, and end as it starts.
  const present = state.present?.map((p) => {
    const there = place(p.at)
    return there === p.at ? p : { ...p, at: there }
  })
  const same =
    travel.location === location &&
    travel.at === at &&
    present?.every((p, i) => p === state.present![i]) !== false
  return same ? state : { ...state, travel, ...(present && { present }) }
}

/** Runs a travel action through the session, and what it did in the world. */
function stepOnly(action: TripAction): void {
  const play = viewed()
  const session = sessionOf(play)
  if (!session || !play.rules) return
  const system = getSystem(play.rules.system)
  const playing = stepPlaying()
  const tables = oracle()
  const options = {
    system,
    world: playWorld(system),
    oracle: tables && oracleOf(tables, playing),
    // Played with the step's own randomness, so it can be played again.
    ...(playing && { random: playing.random, rolls: playing.rolls }),
    locale: getLocale(),
    discover: discoverMode(play, system),
    facts: worldFactsNow(),
    // A piece laid is read at once, as the map will keep it: its room, values and exits.
    withLaid: (laid: LaidPiece[]) => playWorld(system, withPieces(editor.map, laid)),
  }
  // Checks roll with the map's Oracle state, the same one hand rolls use; the map's own
  // sheet is the one the campaign keeps for this map; who rolls the dice, as the player
  // prefers now.
  const shared = editor.campaign.oracle
  const here = tripOnMap(editor.campaign, followRollWay(session), system, editor.map.meta.id)
  let result
  try {
    result = stepTrip(options, shared ? { ...here, oracle: shared.state } : here, action)
  } catch (error) {
    // A broken pack shouldn't silently stop play: say what failed.
    showToast(error instanceof Error ? error.message : String(error), 'error', 8000)
    return
  }
  const { entries, discovered, laid } = result
  editor.takeWorld({ campaign: keepMapSheet(editor.campaign, result.state) })
  editor.applyDiscovery(discovered)
  editor.applyLaid(laid)
  const state = intoRooms(result.state)
  // Ways into maps of their own (a piece's exit, a result's `place.ways.<kind>`): each new map
  // made and kept, hanging from its cell (the party's, for a result).
  const ways = [
    ...laid.flatMap((piece) => piece.ways ?? []),
    ...entries.flatMap((e) => {
      const place = String(e.data?.place ?? '')
      if (e.code !== 'WAY_MADE' || !place || parsePlaceOn(place)) return []
      const at = cellOfPlace(editor.map, place, partyLocation())
      return at ? [{ at, kind: String(e.data?.kind) }] : []
    }),
  ]
  // A step that made a map can't be undone: the map stays.
  if (ways.length) forgetSteps()
  void makeLaidWays(ways).catch((error) =>
    showToast(error instanceof Error ? error.message : String(error), 'error', 8000),
  )
  // Places of another map (a way in or out) are that map's trail, not this one's; a room is
  // drawn on the cell the party stepped into.
  let near: string | undefined = partyLocation()
  const entered = entries.flatMap((e) => {
    const place = String(e.data?.place)
    if (e.code !== 'PLACE_ENTERED' || parsePlaceOn(place)) return []
    const at = (e.data?.at as HexKey | undefined) ?? cellOfPlace(editor.map, place, near)
    near = at ?? near
    return at ? [at] : []
  })
  const into = parsePlaceOn(state.travel.location)
  // Where it stands: its cell in the room, or the place's.
  const stands = !into
    ? ((state.travel.at as HexKey | undefined) ??
      cellOfPlace(editor.map, state.travel.location, near))
    : undefined
  if (stands && stands !== (entered.at(-1) ?? partyLocation())) entered.push(stands)
  if (!into) placeParty(stands)
  // The checks rolled on the campaign's Oracle, what the step did to the world (its clocks,
  // its factions) and the world clock following the trip; what came due goes to the journal.
  let journaled = state
  for (const line of tripStepped({
    oracle: state.oracle,
    entries,
    time: state.travel.time,
  }))
    journaled = addEntry(journaled, { source: 'travel', code: line.code, text: line.text })
  // A march is told a place at a time: the party's token follows the telling.
  if (!into) pacing.tell(session, journaled)
  else pacing.finish()
  save({
    ...play,
    trail: [...play.trail, ...entered],
    rules: { ...play.rules, session: journaled },
  })
  // The party went through a way into another map: the trip goes on there.
  if (into) {
    forgetSteps()
    void goOnIn(into.map)
  }
}

/** Takes the trip's last step back (**Undo step**, Ctrl+Z while playing). */
export const undoLastStep = (): Promise<void> => undoStep(placeParty)

/** Rolls one of the last step's rolls again (an action's `reroll:`), the dice picked, if any. */
export const rollLastAgain = (offer: RollOffer, picked?: DicePicked[]): Promise<void> =>
  rollAgain(offer, picked, { place: placeParty, step, stepOnly })

/**
 * The trip reached a place of another map of its tree (into a sub-map, or out of it): it
 * goes on there, the same trip (members, journal, time), and that map opens. This map keeps
 * the party where it left from, and says where the trip went (`away`).
 */
export async function goOnIn(map: string): Promise<boolean> {
  const play = current()
  const session = sessionOf(play)
  if (!session || !play.rules) return false
  const moved = moveTrip(session, editor.map.meta.id, map)
  const { rules, discover } = play
  save({ ...play, away: map, rules: { ...rules, session: null } })
  await keepOpenMap().catch(console.error)
  if (!(await openLibraryMap(map))) {
    // The other map isn't kept here: the trip stays where it was.
    save({ ...play, rules: { ...rules, session } })
    showToast(t('submap.missing'), 'error')
    return false
  }
  const here = current()
  delete here.away
  // The cell of the way taken (an entrance in a room: the room, standing there); a trip kept
  // before, at a room, stands on its entrance of the way.
  const place = moved.travel.at ?? moved.travel.location
  const entrance = editor.map.meta.parent?.ways
    .map((w) => w.entrance)
    .find((e) => placeOfCell(editor.map, e) === place)
  const location = cellOfPlace(editor.map, place, entrance)
  if (location) {
    moved.travel = { ...moved.travel, ...standingOn(location) }
    if (moved.travel.location === location) delete moved.travel.at
  }
  placeParty(location)
  // This map's own sheet now: the one the campaign keeps for it.
  const onMap = tripOnMap(editor.campaign, moved, getSystem(rules.system), editor.map.meta.id)
  save({
    ...here,
    mode: 'rules',
    trail: !location || here.trail.at(-1) === location ? here.trail : [...here.trail, location],
    rules: { system: rules.system, startDay: rules.startDay, session: onMap },
    // A map says how it's discovered; one that doesn't goes on as the trip was.
    ...((here.discover ?? discover) && { discover: here.discover ?? discover }),
  })
  editor.setPlaying(mapTrip())
  // A map laid piece by piece starts under the party's feet.
  if (viewed().discover?.on && viewed().discover?.reveal === 'pieces') {
    const heading = moved.travel.destination
    step({ type: 'setDestination', place: moved.travel.location })
    if (!heading)
      editSession((s) => {
        const travel = { ...s.travel }
        delete travel.destination
        return { ...s, travel }
      })
  }
  // Heading on beyond (out by another way of a tunnel): the route is planned again here, or
  // the destination given up if this map's ways don't reach it.
  const destination = moved.travel.destination
  if (destination && destination !== moved.travel.location) {
    await loadLinks()
    step({ type: 'setDestination', place: destination })
    if (!sessionOf(viewed())?.travel.route)
      editSession((s) => {
        const travel = { ...s.travel }
        delete travel.destination
        return { ...s, travel }
      })
  }
  // Said where you look: a moment of its own, after what the step did here (written as it
  // is: nothing to settle, and the last step's moments stay the news).
  const there = current()
  const trip = sessionOf(there)
  const name = editor.map.meta.name || t('map.untitled')
  if (trip && there.rules)
    save({
      ...there,
      rules: {
        ...there.rules,
        session: addEntry(trip, {
          source: 'travel',
          code: 'MAP_ENTERED',
          data: { map, name },
          beat: trip.nextEntry,
        }),
      },
    })
  // What was played before is behind: the step that led here can't be undone.
  forgetSteps()
  return true
}

/** How this trip discovers the map: off, or revealing neighbours or the entered hex only. */
export function discoverMode(
  play: PlayState,
  system: TravelSystem,
): 'neighbors' | 'entered' | 'pieces' | undefined {
  const bindings = system.bindings?.discover
  if (!bindings || !play.discover?.on) return undefined
  return play.discover.reveal ?? bindings.reveal
}

export function setDiscover(discover: PlayState['discover']): void {
  updatePlay((play) => ({ ...play, discover }))
}

/**
 * One of those present clicked on the map while the trip asks to choose among them (whom to
 * strike): it's chosen (of several, or no longer), as its card in the fight would be. False
 * when nothing asks for it.
 */
export function chooseOnMap(id: string): boolean {
  const session = sessionOf(viewed())
  const waiting = session?.travel.waiting
  if (!waiting?.choices?.includes(id)) return false
  step(chooseOne(waiting, id))
  return true
}

/** Edits the session directly (stats, mode, the party) without a travel step. */
export function editSession(update: (session: SessionState) => SessionState): void {
  recordStep(() => editNow(update))
}

/**
 * The trip after a change by hand: what the reactions it brought did to the world (its clocks,
 * its factions) reaches it, as a step's does, and what came due goes to the journal.
 */
function settled(done: { state: SessionState; entries: JournalEntry[] }): SessionState {
  if (!done.entries.length) return done.state
  const lines = tripStepped({
    oracle: editor.campaign.oracle?.state ?? done.state.oracle,
    entries: done.entries,
    time: done.state.travel.time,
  })
  return lines.reduce(
    (s, line) => addEntry(s, { source: 'travel', code: line.code, text: line.text }),
    done.state,
  )
}

function editNow(update: (session: SessionState) => SessionState): void {
  const play = current()
  const session = sessionOf(play)
  if (!session || !play.rules) return
  const system = getSystem(play.rules.system)
  // What holds by itself in the trip's world follows the change at once.
  const next = settled(
    settleTrip(
      {
        system,
        world: playWorld(system),
        locale: getLocale(),
        facts: worldFactsNow(),
      },
      update(structuredClone(session)),
    ),
  )
  save({ ...play, rules: { ...play.rules, session: next } })
  // The map's own sheet and its places', changed by hand, are the campaign's for this map.
  if (next.map?.id === editor.map.meta.id || next.placeSheets?.map === editor.map.meta.id)
    editor.takeWorld({ campaign: keepMapSheet(editor.campaign, next) })
}

/**
 * Answers the first share waiting (**Ask who gives**): what each member gives or takes, or
 * nothing to keep the system's rule's share.
 */
export function shareSession(moved?: Record<string, number>): void {
  recordStep(() => shareNow(moved))
}

function shareNow(moved?: Record<string, number>): void {
  const play = current()
  const session = sessionOf(play)
  if (!session || !play.rules) return
  const system = getSystem(play.rules.system)
  const next = settled(
    shareTrip(
      {
        system,
        world: playWorld(system),
        locale: getLocale(),
        facts: worldFactsNow(),
      },
      session,
      moved,
    ),
  )
  save({ ...play, rules: { ...play.rules, session: next } })
}

export function resolvePending(id: string): void {
  step({ type: 'resolveCheck', id })
}

export function clearTrail(): void {
  const location = partyLocation()
  updatePlay((play) => ({ ...play, trail: location ? [location] : [] }))
}

/** Takes the party off the map (its token keeps its look) and ends the trip. */
export function resetParty(): void {
  forgetSteps()
  placeParty(undefined)
  updatePlay((play) => ({ ...play, trail: [], rules: undefined }))
}
