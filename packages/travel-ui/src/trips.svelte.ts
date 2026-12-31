import {
  DEFAULT_SYSTEM,
  migrateFatigue,
  migrateGenericSheets,
  migrateLost,
  migratePlaces,
  migrateRolls,
  migrateSupplies,
  migrateTotals,
  missingSystem,
  leavePlace,
  bringCast,
  campaignPlace,
  castBack,
  partyOf,
  pullMembers,
  SEASON_START_DAYS,
  settlePlace,
  settleSession,
  startTrip,
  systemName,
  systemIdOf,
  stepTrip,
  settleTrip,
  shareTrip,
  type RosterPlace,
  type Season,
  type SessionState,
  type TravelSystem,
  type TripAction,
  type RollOffer,
  type DicePicked,
  type StepRoll,
  addEntry,
  addHandEntries,
  calendarOf,
  changePresent,
  withAddedPacks,
  type JournalEntry,
} from '@open-tabletop/session'
import {
  campaignBefore,
  changedWorld,
  lastRolls,
  oracleOf,
  playAgain,
  playingWith,
  createCampaign,
  hasWorld,
  joinCampaign,
  leaveTrip,
  otherTrip,
  playTrip,
  MAX_HEARD,
  standing,
  stillStands,
  takeMoments,
  tripBefore,
  tripStepped,
  waitingSaid,
  withStep,
  worldAnswer,
  worldFactsOf,
  type Campaign,
  type CampaignTrip,
  againOf,
  type Playing,
  type Standing,
  type StepPlayed,
  type WaitingSaid,
  type WorldHost,
} from '@open-tabletop/campaign'
import { roster } from '@open-tabletop/character-ui'
import { rerollOf } from '@open-tabletop/travel-engine'
import { mathRandom } from '@open-tabletop/random'
import { ask, confirmAction, freeCampaignName, showToast } from '@open-tabletop/ui-kit'
import { listCampaigns } from '@open-tabletop/storage'
import { campaignPlaces, type CampaignPlace } from './places'
import { CampaignKeeper } from '@open-tabletop/ui-kit'
import { translator } from './i18n'
import { askTimePassed, timeBehind } from './timePassed'
import { wayWorld, type WayHex } from './way'
import { keepInJournal, takeFromJournal } from './campaignJournal'
import { followRollWay } from './rollWay'
import { terrainName } from './terrains'
import { pacing } from './pacing.svelte'
import { campaignTexts, clockFilledText, worldWords } from '@open-tabletop/campaign-ui'

/**
 * v2: the party's fatigue is one of the system's stats; v3: being lost is a value the
 * system declares (`today.lost`); v4: the trip's totals (`travel.totals`), rebuilt from the
 * journal; v5: the party's characters (`session.members`, `acting`), none in older trips;
 * v6: the party's own sheet (`session.party`), made when the trip next plays if its
 * system has one, and who rolls (`rolls`, `askRolls`; absent: the best); v7: the Generic
 * rules are Core's system (`generic` reads as `core`, and its sheets `generic/…` as
 * `core/…`); v8: where the last step's journal lines start (`session.lastStep`), none in
 * older trips until they next step; v9: the campaign it plays in (`campaign`), for older
 * trips one of its own (the trip's id); v10: the party's supplies are its values or items
 * (`travel.resources` moves to the party sheet's values); v11: a way's hexes join the next by
 * `connections` (their `edges` before), and the trip's journal and totals say places where
 * they said hexes; v12: a hex's km is `cellKm` (`hexKm` before). All migrated on reading.
 */
const VERSION = 12

/** A trip without a map: its system, its way and the session. */
export interface Saved {
  id: string
  /** Given by the user; empty until then (the list shows the system and day). */
  name: string
  system: string
  season: Season
  cellKm: number
  way: WayHex[]
  startDay: number
  session: SessionState | null
  /**
   * The campaign it plays in (its world clock, factions and Oracle): one of its own (with
   * the trip's id) unless it joined another.
   */
  campaign: string
}

interface Stored {
  version: number
  current: string
  trips: Saved[]
}

/** Where a host keeps its trips and what they play with. */
export interface TripStoreOptions {
  /** The browser storage key (starting with `opentabletop.`, so backups include it). */
  key: string
  /** Before several trips: the key of the only one, migrated on reading. */
  oldKey?: string
  systems: () => TravelSystem[]
  oracle: () => Parameters<typeof stepTrip>[0]['oracle']
  /** The loaded packs, for the bestiaries the trip's campaign adds (absent: only its system's). */
  registry?: () => Registry
  locale: () => string
  /**
   * The app whose trips take roster characters (`travel`): each trip is a place of the
   * roster, its linked members kept in step with it. Absent: trips don't use the roster
   * (Packs' Try it).
   */
  rosterApp?: string
  /**
   * The app whose trips play in campaigns (`travel`): each in one, its time the campaign's
   * world clock, with its factions and Oracle, one trip at a time. Absent: trips keep their
   * own Oracle and no world (Packs' Try it).
   */
  campaignApp?: string
  /**
   * The host's keeper of the campaign it shows, shared with its trips (Campaign's scenes):
   * two keepers in one page don't hear each other's changes. Absent: one of their own.
   */
  keeper?: CampaignKeeper
  /**
   * Its trips are scenes (Campaign's fights without a trip, docs/conflicts.md): each in a
   * campaign kept already, never one of its own; a new one takes the campaign's cast, which
   * goes back to the campaign when it's deleted, and the campaign stays.
   */
  scenes?: boolean
  /**
   * Name of a definition of the Oracle by id, in a language: how its campaign's journal says
   * the tables a step rolled (absent: by id).
   */
  nameOf?: (id: string, locale: string) => string
}

/** What a step changes of a trip without a map, besides its session: its way, when edited. */
interface TripOwn {
  way: WayHex[]
}

/** The loaded packs, as session reads them. */
type Registry = Parameters<typeof withAddedPacks>[1]

/** The time of a change, for the roster (plain text, not reactive state). */
const now = (): string => new Date(Date.now()).toISOString()

const newTripId = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const blank = (system = DEFAULT_SYSTEM, id = newTripId()): Saved => ({
  id,
  campaign: id,
  name: '',
  system,
  season: 'spring',
  cellKm: 10,
  way: [{ terrain: 'plains', tags: [], connections: [] }],
  startDay: SEASON_START_DAYS.spring,
  session: null,
})

const isTrip = (raw: unknown): raw is Omit<Saved, 'id' | 'name' | 'campaign'> & Partial<Saved> =>
  typeof raw === 'object' &&
  raw !== null &&
  Array.isArray((raw as Saved).way) &&
  (raw as Saved).way.length > 0

/** A trip saved before v12 kept its hexes' km as `hexKm`. */
function withCellKm<T extends Partial<Saved>>(t: T & { hexKm?: number }): T & { cellKm: number } {
  const { hexKm, ...rest } = t
  return { ...(rest as T), cellKm: t.cellKm ?? hexKm ?? 10 }
}

/** A trip saved before campaigns plays in one of its own, named by its id. */
function withCampaign<T extends Partial<Saved>>(t: T): T & { id: string; campaign: string } {
  const id = t.id || newTripId()
  return { ...t, id, campaign: t.campaign || id }
}

/** A hex of an older way, whose connections to the next were its `edges` (before version 11). */
function connectionsOf(hex: WayHex & { edges?: string[] }): WayHex {
  if (!hex.edges) return hex
  const { edges, ...rest } = hex
  return { ...rest, connections: rest.connections ?? edges }
}

/** Saved trips, migrating the single trip of older versions. */
export function readTrips(
  key: string,
  oldKey?: string,
  storage: Pick<Storage, 'getItem'> = localStorage,
): Stored {
  try {
    const raw = JSON.parse(storage.getItem(key) ?? 'null') as Partial<Stored> | null
    if (raw && Array.isArray(raw.trips)) {
      const trips = raw.trips
        .filter(isTrip)
        .map(withCampaign)
        .map(withCellKm)
        .map((t) => ({
          ...t,
          name: t.name ?? '',
          system: systemIdOf(t.system),
          way: t.way.map(connectionsOf),
          session:
            t.session &&
            migrateRolls(
              migratePlaces(
                migrateSupplies(
                  migrateGenericSheets(
                    migrateTotals(migrateLost(migrateFatigue(t.session)), t.cellKm),
                  ),
                ),
                t.cellKm,
              ),
            ),
        }))
      if (trips.length)
        return {
          version: VERSION,
          current: trips.some((t) => t.id === raw.current) ? raw.current! : trips[0].id,
          trips,
        }
    }
    const old: unknown = oldKey ? JSON.parse(storage.getItem(oldKey) ?? 'null') : null
    if (isTrip(old)) {
      const id = newTripId()
      const trip = withCellKm({ ...old, id, name: '', campaign: id })
      return { version: VERSION, current: trip.id, trips: [trip] }
    }
  } catch {
    // Broken storage: start again.
  }
  const trip = blank()
  return { version: VERSION, current: trip.id, trips: [trip] }
}

/** The system a campaign's scenes play: its own, if loaded, else the first there is. */
export function sceneSystem(campaign: Pick<Campaign, 'system'>, systems: TravelSystem[]): string {
  const id = systemIdOf(campaign.system ?? '')
  return (systems.find((s) => s.id === id) ?? systems[0])?.id ?? id
}

/** Every trip a host keeps in this browser, and which one is open. */
export class TripStore {
  private stored: Stored = $state.raw({ version: VERSION, current: '', trips: [] })

  /** Each trip's last steps, to undo them, while the page is open (`campaign`'s steps). */
  private steps: Record<string, StepPlayed<TripOwn>[]> = $state.raw({})
  /** A step is being played: what it plays inside is part of it. */
  private recording = false
  /** The randomness of the step being played (`campaign`'s `Playing`). */
  private playing: Playing | undefined

  /** The open trip's campaign, kept where campaigns are (none when trips play without). */
  private readonly keeper?: CampaignKeeper

  private readonly oracleOf: TripStoreOptions['oracle']

  /** The Oracle its trips play with (a new character's sheet rolls its tables on it). */
  get oracle(): ReturnType<TripStoreOptions['oracle']> {
    return this.oracleOf()
  }

  constructor(private readonly options: TripStoreOptions) {
    this.oracleOf = options.oracle
    this.stored = readTrips(options.key, options.oldKey)
    if (options.campaignApp) this.keeper = options.keeper ?? new CampaignKeeper()
    this.pullRoster()
    // A scene's campaign is the host's to open: a shared keeper opens one at a time.
    if (!options.scenes) void this.openCampaign()
    // Trips deleted in another page (their campaign deleted with all in it) are gone here
    // too, never saved again from this one.
    if (typeof window !== 'undefined')
      window.addEventListener('storage', (e) => {
        if (e.key !== options.key) return
        const there = readTrips(options.key).trips.map((t) => t.id)
        const gone = this.stored.trips.filter((t) => !there.includes(t.id)).map((t) => t.id)
        if (gone.length) this.forget(gone, false)
      })
  }

  /** Whether trips play in campaigns here. */
  get inCampaigns(): boolean {
    return !!this.keeper
  }

  /**
   * The campaigns the open trip may play in, by name: those kept in this browser (a map's,
   * another trip's) and its own.
   */
  async campaigns(): Promise<{ id: string; name: string }[]> {
    if (!this.keeper) return []
    const kept = await listCampaigns().catch(() => [])
    return kept.map(({ id, name }) => ({ id, name: name || id }))
  }

  /** The open trip's campaign (undefined while it's read, or when trips play without). */
  get campaign(): Campaign | undefined {
    const c = this.keeper?.campaign
    return c?.id === this.saved.campaign ? c : undefined
  }

  /** The open trip as the trip going on in its campaign. */
  private get me(): CampaignTrip | undefined {
    const place = this.placeOf(this.saved, this.options.campaignApp)
    return place && { app: place.app, id: place.id, name: place.name }
  }

  /** Reads the open trip's campaign (a new one of its own if none is kept). */
  private openCampaign(): Promise<Campaign> | undefined {
    return this.keeper?.open(this.saved.campaign, this.me?.name ?? '')
  }

  /**
   * Moves the open trip to another campaign (`campaign`: its id; the trip's own id: one of
   * its own again). Its time becomes that campaign's when it next steps (§9.1 of the
   * campaigns design: it waits until the campaign's clock if that is ahead).
   */
  async joinCampaign(campaign: string): Promise<boolean> {
    const keeper = this.keeper
    const from = this.campaign
    const trip = this.saved.id
    if (!keeper || !from || campaign === this.saved.campaign) return true
    const t = translator(this.options.locale)
    const to =
      (await keeper.read(campaign)) ??
      createCampaign(
        campaign,
        campaign === trip ? await freeCampaignName(this.me?.name ?? '', campaign) : '',
      )
    // Its world (a clock, factions, Oracle rolls): which stays, as when a map moves.
    let stays: 'theirs' | 'mine' = 'theirs'
    if (hasWorld(from)) {
      const theirs = hasWorld(to)
      const name = to.name || to.id
      const choice = await ask(
        t('campaign.whatStaysTitle', { campaign: name }),
        t(theirs ? 'campaign.whatStays' : 'campaign.bringWorld', { campaign: name }),
        [
          { value: 'cancel', label: t('campaign.cancel') },
          {
            value: 'theirs',
            label: t(theirs ? 'campaign.keepTheirs' : 'campaign.leaveBehind'),
            ...(theirs && { kind: 'primary' as const }),
          },
          {
            value: 'mine',
            label: t('campaign.bringMine'),
            kind: theirs ? ('danger' as const) : ('primary' as const),
          },
        ],
      )
      if (choice !== 'theirs' && choice !== 'mine') return false
      stays = choice
    }
    if (this.saved.id !== trip || this.campaign !== from) return false
    const others = await this.othersIn(from.id)
    // The campaign it leaves: without this trip going on, or gone if nothing else is in it.
    if (others.length) keeper.write(this.me ? leaveTrip(from, this.me) : from)
    else keeper.remove(from.id)
    const joined = joinCampaign(from, to, stays)
    if (joined !== to) keeper.write({ ...joined, modified: now() })
    this.saved = { ...this.saved, campaign }
    this.save()
    await this.openCampaign()
    if (systemIdOf(joined.system) !== systemIdOf(from.system)) {
      const system = this.options.systems().find((s) => s.id === systemIdOf(joined.system))
      showToast(
        t('campaign.adopted', {
          system: system ? systemName(system, this.options.locale()) : systemIdOf(joined.system),
        }),
        'info',
        6000,
      )
    }
    return true
  }

  /** The maps, trips and scenes in a campaign besides the open trip. */
  private async othersIn(campaign: string, me = this.saved.id): Promise<CampaignPlace[]> {
    const app = this.options.scenes ? 'scene' : 'travel'
    return (await campaignPlaces(campaign)).filter((p) => p.app !== app || p.id !== me)
  }

  /**
   * Makes `system` the open trip's campaign's (a trip started with it): if other maps or
   * trips are in the campaign, asks first, since it's theirs too. False if not changed.
   */
  async chooseSystem(system: string): Promise<boolean> {
    const keeper = this.keeper
    if (!keeper) return true
    const campaign = await this.openCampaign()
    const id = systemIdOf(system)
    if (!campaign || systemIdOf(campaign.system) === id) return true
    const others = await this.othersIn(campaign.id)
    if (others.length) {
      const t = translator(this.options.locale)
      const places = others
        .map((p) => `“${p.name || t(p.app === 'travel' ? 'campaign.trip' : 'campaign.map')}”`)
        .join(', ')
      if (!(await confirmAction(t('campaign.systemShared', { places }), { danger: false })))
        return false
    }
    const next = { ...(this.campaign ?? campaign) }
    if (id === DEFAULT_SYSTEM) delete next.system
    else next.system = id
    keeper.set(next)
    return true
  }

  /** The open trip as a place of the roster (none when this host doesn't use it). */
  get place(): RosterPlace | undefined {
    return this.placeOf(this.saved)
  }

  private placeOf(trip: Saved, app = this.options.rosterApp): RosterPlace | undefined {
    if (!app) return undefined
    const system = this.options.systems().find((s) => s.id === trip.system)
    const name = trip.name || (system ? systemName(system, this.options.locale()) : trip.system)
    return { app, id: trip.id, name }
  }

  /**
   * Brings the open trip's roster characters up to date (they changed in the Characters
   * app, or in another tab): on opening it, and whenever the roster changes.
   */
  pullRoster(): void {
    const place = this.place
    const session = this.saved?.session
    if (!place || !session) return
    const next = pullMembers(session, roster.roster, place, partyOf(this.system))
    if (next === session) return
    this.forgetSteps()
    this.saved = { ...this.saved, session: next }
    this.save()
  }

  /** Every saved trip, oldest first. */
  get trips(): Saved[] {
    return this.stored.trips
  }

  /** The open trip. */
  get saved(): Saved {
    return this.stored.trips.find((t) => t.id === this.stored.current) ?? this.stored.trips[0]
  }

  set saved(trip: Saved) {
    this.stored = {
      ...this.stored,
      trips: this.stored.trips.map((t) => (t.id === trip.id ? trip : t)),
    }
  }

  /** Opens another saved trip. */
  open(id: string): void {
    if (!this.stored.trips.some((t) => t.id === id)) return
    this.stored = { ...this.stored, current: id }
    this.pullRoster()
    this.save()
    void this.openCampaign()
  }

  /** The saved trips of a campaign that have started (a scene's list), oldest first. */
  tripsIn(campaign: string): Saved[] {
    return this.stored.trips.filter((t) => t.campaign === campaign && t.session)
  }

  /**
   * A new trip (kept beside the others) with a system and season, and opens it: in a
   * campaign of its own, or in `campaign` (its time the campaign's world clock).
   */
  create(system: string, season: Season, campaign?: string): void | Promise<void> {
    const trip = { ...blank(system), season }
    if (campaign) trip.campaign = campaign
    this.stored = { ...this.stored, current: trip.id, trips: [...this.stored.trips, trip] }
    return this.begin(system, season)
  }

  /**
   * A trip of a system not started yet, opened: its way to make before **Start** (`begin`).
   * Nothing is kept of it in a campaign until then.
   */
  draft(system: string, season: Season): void {
    const trip = { ...blank(system), season }
    this.stored = { ...this.stored, current: trip.id, trips: [...this.stored.trips, trip] }
    this.save()
  }

  /** Starts the open trip, with its campaign (asked first in one shared with others). */
  begin(system: string, season: Season): void | Promise<void> {
    const opening = this.openCampaign()
    if (!opening) return this.start(system, season)
    // In a campaign of its own, its system is the trip's; in another, asked first.
    return opening.then(async () => {
      await this.chooseSystem(system)
      this.start(system, season)
      // Nobody in it yet: the campaign's cast takes part at once, as in a scene.
      if (this.options.scenes || !this.saved.session?.members?.length) this.takeCast()
    })
  }

  /**
   * A new scene in a campaign (kept already), named `name`, with its cast and those a result
   * brings (`present`: by template, as `present.<template>: n` effects would), and opens it.
   */
  async createScene(
    system: string,
    campaign: string,
    name: string,
    present: Record<string, number> = {},
  ): Promise<void> {
    await this.create(system, this.saved.season, campaign)
    this.rename(name)
    // They come as those added from the bestiary do: each made, and said in the journal.
    const brought = Object.entries(present)
    if (brought.length)
      this.edit((input) => {
        const s = structuredClone(input)
        const events = brought.flatMap(([template, n]) =>
          changePresent(s, partyOf(this.system, this.options.locale()), template, n),
        )
        return addHandEntries(s, events)
      })
  }

  /** A new scene, or a trip nobody is in yet, takes its campaign's cast: the party in it without a trip, and the others. */
  private takeCast(): void {
    const place = this.place
    if (!place || !this.saved.session) return
    this.edit((s) => {
      const brought = bringCast(
        roster.roster,
        s,
        this.saved.campaign,
        place,
        partyOf(this.system),
        now(),
      )
      roster.set(brought.roster)
      return brought.session
    })
  }

  rename(name: string): void {
    const before = this.me?.name
    this.saved = { ...this.saved, name: name.trim() }
    this.save()
    void this.followName(before)
  }

  /**
   * A trip's campaign of its own is named after it (its name, else its system's): while it
   * still has the name it was given (`before`, maybe numbered: `… (2)`), it follows the trip's
   * when that changes (renamed, played with another system). A name given by hand stays.
   */
  private async followName(before: string | undefined): Promise<void> {
    const keeper = this.keeper
    const campaign = this.campaign
    const name = this.me?.name
    if (!keeper || !campaign || !before || !name || name === before) return
    if (campaign.id !== this.saved.id) return
    const given = campaign.name.replace(/ \(\d+\)$/, '')
    if (given !== before) return
    const free = await freeCampaignName(name, campaign.id)
    // As it is now (a step may have changed it meanwhile), unless renamed or left meanwhile.
    const current = this.campaign
    if (current?.id !== campaign.id || current.name !== campaign.name) return
    const renamed = { ...current, name: free }
    keeper.set(renamed)
  }

  /** Deletes the open trip (the last one left is emptied instead) and opens another. */
  remove(): void {
    // Its roster characters stay in the roster, playing nowhere; a scene's go back to its
    // campaign's cast.
    const place = this.place
    const campaign = this.campaign
    const me = this.me
    if (place)
      roster.set(
        this.options.scenes && campaign
          ? castBack(roster.roster, place, campaignPlace(campaign.id, campaign.name))
          : leavePlace(roster.roster, place),
      )
    // Its campaign no longer has it going on (or goes with it, if nothing else is in it; a
    // scene's always stays).
    if (campaign && me && this.options.scenes) this.keeper?.set(leaveTrip(campaign, me))
    else if (campaign && me)
      void this.othersIn(campaign.id, me.id).then((others) =>
        others.length
          ? this.keeper?.write(leaveTrip(campaign, me))
          : this.keeper?.remove(campaign.id),
      )
    const rest = this.stored.trips.filter((t) => t.id !== this.saved.id)
    const trips = rest.length ? rest : [blank(this.saved.system)]
    this.stored = { ...this.stored, current: trips.at(-1)!.id, trips }
    this.save()
    if (!this.options.scenes) void this.openCampaign()
  }

  /**
   * Forgets these trips, as they are (their campaign was deleted with all in it, their
   * characters let go already); the open one gone, the newest left opens.
   */
  forget(ids: string[], save = true): void {
    const rest = this.stored.trips.filter((t) => !ids.includes(t.id))
    if (rest.length === this.stored.trips.length) return
    const trips = rest.length ? rest : [blank(this.saved.system)]
    const open = trips.some((t) => t.id === this.stored.current)
    this.stored = { ...this.stored, current: open ? this.stored.current : trips.at(-1)!.id, trips }
    if (save) this.save()
    if (!open) {
      this.pullRoster()
      if (!this.options.scenes) void this.openCampaign()
    }
  }

  /**
   * The open trip's system as it is now: edits to its rules count from the next step. With
   * the bestiaries of the packs its campaign adds, after its own.
   */
  get system(): TravelSystem {
    const list = this.options.systems()
    const system =
      list.find((s) => s.id === this.saved.system) ?? list[0] ?? missingSystem(this.saved.system)
    const packs = this.campaign?.packs ?? []
    const registry = this.options.registry?.()
    if (!packs.length || !registry) return system
    const key = packs.join('\n')
    const kept = this.added.get(system)
    if (kept?.packs === key && kept.registry === registry) return kept.system
    const done = withAddedPacks(system, registry, packs).system
    this.added.set(system, { packs: key, registry, system: done })
    return done
  }
  /** Systems with their campaign's bestiaries, kept while its packs stay the same. */
  private added = new WeakMap<
    TravelSystem,
    { packs: string; registry: Registry; system: TravelSystem }
  >()

  private save() {
    try {
      localStorage.setItem(this.options.key, JSON.stringify(this.stored))
      if (this.options.oldKey) localStorage.removeItem(this.options.oldKey)
    } catch {
      // Not kept for the next visit; the trip still goes on.
    }
    // What it played, in its campaign's journal.
    this.keepInJournal()
    // Its roster characters, as the trip has them now.
    const place = this.place
    if (place)
      roster.set(
        this.saved.session
          ? settleSession(roster.roster, this.saved.session, place, now())
          : settlePlace(roster.roster, [], place, now()),
      )
  }

  /** A new trip with a system and season, at the first hex of the way. */
  start(system = this.saved.system, season = this.saved.season): void {
    const before = this.me?.name
    const list = this.options.systems()
    const s = list.find((x) => x.id === system) ?? list[0] ?? missingSystem(system)
    const { startDay, session } = startTrip({
      system: s,
      location: '0',
      season,
      stats: this.saved.system === system ? this.saved.session?.stats : undefined,
      // The same party of characters goes on to the next trip with the same system.
      members: this.saved.system === system ? this.saved.session?.members : undefined,
      // …and its party, the roster's if it was.
      ...(this.saved.system === system && {
        party: this.saved.session?.party,
        partyRef: this.saved.session?.partyRef,
      }),
      // What the trip's rolls in conditions are seeded with: each trip its own.
      seed: Math.random().toString(36).slice(2, 10),
      // With its campaign's world clock running, the trip starts at the world's time.
      ...(this.campaign?.world && { time: this.campaign.world.time }),
    })
    this.forgetSteps()
    // Who rolls its dice: as the player prefers.
    this.saved = {
      ...this.saved,
      system: s.id,
      season,
      startDay,
      session: followRollWay(session),
    }
    this.aim()
    void this.followName(before)
  }

  /** Heads for the last hex of the way (a no-op if already there or no trip). */
  private aim(way?: WayHex[]): void {
    const session = this.saved.session
    const last = String(this.saved.way.length - 1)
    if (!session || session.travel.location === last || session.travel.destination === last) {
      this.save()
      return
    }
    this.step({ type: 'setDestination', place: last }, way)
  }

  /**
   * Plays an action. In a campaign, the trip first takes its place as the one going on
   * (asking, if another trip played there last) and catches up with the campaign's clock.
   */
  step(
    action: TripAction,
    /** The way before a change of it that the step plans the route for: undone with it. */
    way?: WayHex[],
  ): void | Promise<void> {
    // The player acts: what's left of a march being told is told at once.
    pacing.finish()
    if (!this.keeper) return this.stepNow(action, 0, way)
    return this.stepInCampaign(action, way)
  }

  private async stepInCampaign(action: TripAction, way?: WayHex[]): Promise<void> {
    const trip = this.saved.id
    await this.openCampaign()
    // The campaign's world waits for the player: the trip doesn't move until it's answered.
    if (this.campaign?.waiting) {
      const texts =
        campaignTexts[this.options.locale() as keyof typeof campaignTexts] ?? campaignTexts.en
      return void showToast(texts.world.waiting.blocked, 'info')
    }
    if (trip !== this.saved.id || !(await this.claim())) return
    this.stepNow(action, 0, way)
  }

  /** What the campaign's world waits for the player to answer, in words, if anything. */
  worldWaiting(): WaitingSaid | undefined {
    const campaign = this.campaign
    const session = this.saved.session
    const host = campaign?.waiting && session && this.worldHost(session)
    return host ? waitingSaid(campaign, host) : undefined
  }

  /**
   * Goes on with what the world waits for (a question's `choice`): the rest is played, the
   * world following the trip's time; the trip hears what came on the way.
   */
  answerWorld(choice?: string): void {
    this.record(() => this.answerNow(choice))
  }

  private answerNow(choice?: string): void {
    const campaign = this.campaign
    const session = this.saved.session
    const host = campaign && session && this.worldHost(session)
    if (!campaign || !host) return
    const done = worldAnswer({ campaign }, host, choice)
    this.keeper!.set(done.campaign)
    for (const { clock, text } of done.filled)
      showToast(clockFilledText(this.options.locale(), clock, text), 'info', 8000)
    this.hearWorld()
  }

  /**
   * Makes the open trip the one going on in its campaign: if another one played there last,
   * asks to pause it; if the campaign's clock went on meanwhile, asks what the party did.
   */
  private async claim(): Promise<boolean> {
    const campaign = this.campaign
    const me = this.me
    if (!campaign || !me) return true
    const other = otherTrip(campaign, me)
    const t = translator(this.options.locale)
    if (other && !(await confirmAction(t('campaign.pauseOther', { trip: other.name }))))
      return false
    if (this.campaign !== campaign) return false
    this.keeper!.set(playTrip(campaign, me))
    return this.catchUp()
  }

  /** If the campaign's clock went on without the trip, the party lives that time or skips it. */
  private async catchUp(): Promise<boolean> {
    const campaign = this.campaign
    const until = campaign?.world?.time
    const session = this.saved.session
    if (!campaign || !session || !timeBehind(session, until)) return true
    const calendar = calendarOf(this.system)
    const choice = await askTimePassed(this.options.locale(), session, until, calendar)
    if (!choice || this.campaign !== campaign) return false
    if (choice === 'live') this.stepNow({ type: 'wait', until })
    else {
      // What the world had waiting for the party passed it by.
      this.keeper!.set(takeMoments(campaign, this.system.rules).campaign)
      this.record(() => this.stepOnly({ type: 'skip', until }))
    }
    return true
  }

  /** What the campaign's world plays with on this trip: its system, its Oracle (if loaded). */
  private worldHost(session: SessionState): WorldHost | undefined {
    const oracle = this.options.oracle()
    if (!oracle) return undefined
    const system = this.system
    const factions = this.campaign?.factions
    const factionsSystem = factions
      ? this.options.systems().find((s) => s.id === factions.system)?.factions
      : undefined
    return {
      calendar: calendarOf(system),
      clocks: system.clocks,
      world: system.world,
      fallback: system.locale,
      factions: factionsSystem,
      oracle: oracleOf(oracle, this.playing),
      random: this.playing?.world ?? mathRandom(),
      locale: this.options.locale(),
      trip: { weather: session.travel.weather },
      ...(session.skipPauses && { skipPauses: true }),
      words: worldWords(this.options.locale),
    }
  }

  /**
   * Plays an action. The trip hears the moments of the world first, those that came while it
   * wasn't stepping (a clock filled by hand, in another app), and then those its step made
   * happen (a clock filling).
   */
  private stepNow(action: TripAction, heard = 0, way?: WayHex[]): void {
    if (!this.saved.session) return
    this.record(() => {
      if (heard === 0) this.hearWorld()
      this.stepOnly(action)
      this.hearWorld(heard)
    }, way)
  }

  /** How the open trip and its campaign stand now, for a step to keep. */
  private standing(session: SessionState, way = this.saved.way): Standing<TripOwn> {
    return standing(session, this.campaign, { way })
  }

  /**
   * Plays something that changes the open trip, keeping what it was to undo it, and how to
   * play it again (with randomness of its own) to roll one of its rolls again.
   */
  private record(play: () => void, way?: WayHex[]): void {
    const { id, session } = this.saved
    if (this.recording || !session) return play()
    const before = this.standing(session, way)
    const playing = playingWith()
    this.replaying(playing, play)
    const after = this.saved.id === id && this.saved.session
    if (after)
      this.steps = {
        ...this.steps,
        [id]: withStep(this.steps[id] ?? [], before, this.standing(after), {
          tape: playing.tape,
          play,
          again: [],
        }),
      }
  }

  /** Plays a step with its randomness (what's played inside is part of it). */
  private replaying(playing: Playing, play: () => void): void {
    const was = this.playing
    this.recording = true
    this.playing = playing
    try {
      play()
    } finally {
      this.recording = false
      this.playing = was
    }
  }

  /** The rolls of the open trip's last step the player may roll again (`reroll:` actions). */
  get lastRolls(): StepRoll[] {
    const session = this.saved.session
    return session ? lastRolls(this.steps[this.saved.id]?.at(-1), session) : []
  }

  /**
   * Rolls one of the last step's rolls again (`offer`; with `picked`, the dice picked of its
   * check's rolls alone): the step played again from where it began, every other roll as it
   * came, and what the action that does it costs paid after it. One the player gave by hand:
   * the step taken back to where it asked for it, to roll it again, and the cost paid.
   */
  async rollAgain(offer: RollOffer, picked?: DicePicked[]): Promise<void> {
    const { id, session } = this.saved
    const step = this.steps[id]?.at(-1)
    if (!step?.replay || !session || !stillStands(step, session)) return
    pacing.finish()
    const again = againOf(offer, picked)
    if (offer.roll.byHand) {
      this.takeBack(step, session)
      // What it gives the roll first (an add, its steps before `reroll:`), then what it costs.
      if (rerollOf(this.system.rules.actions?.[offer.action])?.before)
        this.step({ ...again.paid, before: true })
      return void this.step(again.paid)
    }
    const replay = await playAgain(step, again, {
      putBack: async () => {
        const campaign = this.campaign
        const now = this.saved.session!
        if (campaign) {
          await takeFromJournal(
            { id: campaign.id, name: campaign.name },
            now.journal,
            step.before.session.journal,
          )
          this.keeper!.set(campaignBefore(step, this.campaign!))
        }
        this.saved = { ...this.saved, way: step.before.host.way, session: step.before.session }
      },
      playing: (playing, play) => this.replaying(playing, play),
      step: (action) => this.stepOnly(action),
      now: () => this.saved.session ?? undefined,
    })
    const after = this.saved.id === id && this.saved.session
    if (!replay || !after) return
    // It stands as played again: undone, all of it goes back.
    this.steps = {
      ...this.steps,
      [id]: [...this.steps[id]!.slice(0, -1), { ...step, after: this.standing(after), replay }],
    }
    this.save()
  }

  /** Forgets the open trip's steps: it started again, or its way changed under them. */
  private forgetSteps(): void {
    const { [this.saved.id]: gone, ...rest } = this.steps
    if (gone) this.steps = rest
  }

  /** Whether the open trip has a step to undo. */
  get canUndo(): boolean {
    return !!this.steps[this.saved.id]?.length
  }

  /**
   * Takes the open trip's last step back: the trip, its way and what it did in the campaign
   * (its clock, its factions, the decks drawn, its journal). Asks first when the step changed
   * the world others play in; says so when the trip changed elsewhere since.
   */
  async undoStep(): Promise<void> {
    const { id, session } = this.saved
    const step = this.steps[id]?.at(-1)
    if (!step || !session) return
    const t = translator(this.options.locale)
    if (!stillStands(step, session)) {
      this.forgetSteps()
      return void showToast(t('undoStep.changed'), 'info')
    }
    if (changedWorld(step) && !(await confirmAction(t('undoStep.world')))) return
    if (this.saved.id !== id || this.steps[id]?.at(-1) !== step) return
    pacing.finish()
    this.takeBack(step, this.saved.session!)
  }

  /** The open trip as it was before its last step, with its way and its campaign. */
  private takeBack(step: StepPlayed<TripOwn>, now: SessionState): void {
    const id = this.saved.id
    const before = tripBefore(step, now)
    const campaign = this.campaign
    if (campaign) {
      void takeFromJournal({ id: campaign.id, name: campaign.name }, now.journal, before.journal)
      this.keeper!.set(campaignBefore(step, campaign))
    }
    this.steps = { ...this.steps, [id]: this.steps[id]!.slice(0, -1) }
    this.saved = { ...this.saved, way: step.before.host.way, session: before }
    this.save()
  }

  /** The moments the campaign's world has waiting for the trip: each journaled and played. */
  private hearWorld(heard = 0): void {
    const campaign = this.campaign
    const me = this.me
    if (heard >= MAX_HEARD || !campaign || !me || !this.saved.session) return
    if (!campaign.playing || otherTrip(campaign, me)) return
    const taken = takeMoments(campaign, this.system.rules)
    if (taken.campaign === campaign) return
    this.keeper!.set(taken.campaign)
    for (const { at, clock, told } of taken.heard) {
      const session = this.saved.session
      if (!session) return
      // A full clock is told; a world turn too if played elsewhere (here, as it was played).
      const line =
        clock !== undefined
          ? { code: 'CLOCK_FILLED', text: clock }
          : told && { code: 'WORLD_TURN', ...told }
      if (line)
        this.saved = {
          ...this.saved,
          session: addEntry(session, { source: 'travel', ...line }),
        }
      if (at !== undefined) this.stepNow({ type: 'moment', at }, heard + 1)
    }
    this.save()
  }

  /** A hex of the way by its index, in a language: its number and terrain. */
  private hexLabel(locale: string): (hex: string) => string {
    const t = translator(() => locale)
    return (hex) => {
      const h = this.saved.way[Number(hex)]
      return `${t('play.hex', { n: Number(hex) + 1 })}${h ? ` (${terrainName(t, h.terrain, { system: this.system, locale })})` : ''}`
    }
  }

  /** What the trip played that its campaign's journal hasn't got yet, copied in. */
  private keepInJournal(): void {
    const session = this.saved.session
    const campaign = this.campaign
    const me = this.me
    if (!session || !campaign || !me) return
    const host = this.worldHost(session)
    const nameOf = this.options.nameOf
    void keepInJournal({ id: campaign.id, name: campaign.name }, me, {
      system: this.system,
      session,
      startDay: this.saved.startDay,
      ...(host && { facts: worldFactsOf({ campaign }, host) }),
      words: (locale) => ({
        hexLabel: this.hexLabel(locale),
        terrainName: (id) =>
          terrainName(
            translator(() => locale),
            id,
            { system: this.system, locale },
          ),
        ...(nameOf && { nameOf: (id: string) => nameOf(id, locale) }),
      }),
    })
  }

  /** Plays an action, and what it did in the campaign's world. */
  private stepOnly(action: TripAction): void {
    const session = this.saved.session
    if (!session) return
    const campaign = this.campaign
    const host = campaign && this.worldHost(session)
    try {
      const oracle = this.options.oracle()
      const playing = this.playing
      const options = {
        system: this.system,
        world: wayWorld(this.saved.way, this.cellKm),
        oracle: oracle && oracleOf(oracle, playing),
        locale: this.options.locale(),
        ...(campaign && host && { facts: worldFactsOf({ campaign }, host) }),
        // Played with the step's own randomness, so it can be played again.
        ...(playing && { random: playing.random, rolls: playing.rolls }),
      }
      // Checks roll with the campaign's Oracle state, shared with its maps and hand rolls;
      // who rolls the dice, as the player prefers now.
      const followed = followRollWay(session)
      const input = campaign?.oracle ? { ...followed, oracle: campaign.oracle.state } : followed
      const { state, entries } = stepTrip(options, input, action)
      let next = state
      if (campaign && host) next = this.toWorld({ state, entries }, state.oracle, campaign, host)
      else
        // Without a campaign there's no world to turn: the journal says nothing happened.
        for (const e of entries)
          if (e.code === 'WORLD_DO')
            next = addEntry(next, { source: 'travel', code: 'WORLD_TURN', text: '' })
      // A march is told a place at a time: the way follows the telling.
      pacing.tell(session, next)
      this.saved = { ...this.saved, session: next }
    } catch (error) {
      // A broken pack shouldn't silently stop play: say what failed.
      showToast(error instanceof Error ? error.message : String(error), 'error', 8000)
    }
    this.save()
  }

  /**
   * What a step (or the reactions a change by hand brought) did in the campaign's world, its
   * clocks and its factions, kept in it; the trip, with what came due in its journal.
   */
  private toWorld(
    { state, entries }: { state: SessionState; entries: JournalEntry[] },
    oracle: SessionState['oracle'],
    campaign: Campaign,
    host: WorldHost,
  ): SessionState {
    const done = tripStepped({ campaign }, { oracle, entries, time: state.travel.time }, host)
    this.keeper!.set(done.campaign)
    for (const { clock, text } of done.filled)
      showToast(clockFilledText(this.options.locale(), clock, text), 'info', 8000)
    return done.lines.reduce(
      (s, line) => addEntry(s, { source: 'travel', code: line.code, text: line.text }),
      state,
    )
  }

  /** The trip after a change by hand, its reactions' part in the world done. */
  private settled(done: { state: SessionState; entries: JournalEntry[] }): SessionState {
    const campaign = this.campaign
    const host = campaign && this.worldHost(done.state)
    if (!campaign || !host || !done.entries.length) return done.state
    return this.toWorld(done, campaign.oracle?.state ?? done.state.oracle, campaign, host)
  }

  edit(update: (session: SessionState) => SessionState): void {
    this.record(() => this.editNow(update))
  }

  private editNow(update: (session: SessionState) => SessionState): void {
    const session = this.saved.session
    if (!session) return
    const campaign = this.campaign
    const world = campaign && this.worldHost(session)
    // What holds by itself in the trip's world follows the change at once.
    const next = this.settled(
      settleTrip(
        {
          system: this.system,
          world: wayWorld(this.saved.way, this.cellKm),
          locale: this.options.locale(),
          ...(campaign && world && { facts: worldFactsOf({ campaign }, world) }),
        },
        update(structuredClone(session)),
      ),
    )
    this.saved = { ...this.saved, session: next }
    this.save()
  }

  /**
   * Answers the first share waiting (**Ask who gives**): what each member gives or takes,
   * or nothing to keep the system's rule's share.
   */
  share(moved?: Record<string, number>): void {
    this.record(() => this.shareNow(moved))
  }

  private shareNow(moved?: Record<string, number>): void {
    const session = this.saved.session
    if (!session) return
    const campaign = this.campaign
    const world = campaign && this.worldHost(session)
    const next = this.settled(
      shareTrip(
        {
          system: this.system,
          world: wayWorld(this.saved.way, this.cellKm),
          locale: this.options.locale(),
          ...(campaign && world && { facts: worldFactsOf({ campaign }, world) }),
        },
        session,
        moved,
      ),
    )
    this.saved = { ...this.saved, session: next }
    this.save()
  }

  /** The scale trips are played at: the system's, if it sets one; else the way's own. */
  get cellKm(): number {
    return this.system.rules.travel.cellKm ?? this.saved.cellKm
  }

  setCellKm(km: number): void {
    this.saved = { ...this.saved, cellKm: Math.max(0.1, km) }
    this.save()
  }

  // The way ahead: hexes can be added, changed and removed ahead of the party.

  addHex(
    hex: WayHex = {
      terrain: this.saved.way.at(-1)?.terrain ?? 'plains',
      tags: [],
      connections: [],
    },
  ): void {
    const { way } = this.saved
    this.saved = { ...this.saved, way: [...way, hex] }
    this.aim(way)
  }

  updateHex(index: number, change: (hex: WayHex) => WayHex): void {
    const { way } = this.saved
    this.saved = {
      ...this.saved,
      way: this.saved.way.map((h, i) => (i === index ? change({ ...h }) : h)),
    }
    // The route is re-planned so new terrain or roads count.
    if (this.saved.session)
      this.step({ type: 'setDestination', place: String(this.saved.way.length - 1) }, way)
    else this.save()
  }

  /** Removes a hex the party hasn't reached yet. */
  removeHex(index: number): void {
    if (index <= this.location || this.saved.way.length <= 1) return
    const { way } = this.saved
    this.saved = { ...this.saved, way: this.saved.way.filter((_, i) => i !== index) }
    if (this.saved.session)
      this.step({ type: 'setDestination', place: String(this.saved.way.length - 1) }, way)
    else this.save()
  }

  /** Index of the hex the party is on. */
  get location(): number {
    return Number(this.saved.session?.travel.location ?? 0)
  }
}
