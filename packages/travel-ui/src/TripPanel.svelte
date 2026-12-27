<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte'
  import { diceGiven, hasOwnDice, type AgainstTarget, type DiceResult } from '@open-tabletop/dice'
  import {
    encounterView,
    sceneRules,
    sceneTracks,
    fightStarters,
    fightWaits,
    participant,
    participantName,
    fromCatalogue,
    fightersHere,
    presentHere,
    keepPlaceSheet,
    placeSheetOf,
    tripFacts,
    usesOf,
    PARTY_ID,
    systemSheets,
    faceIcon,
    type Declared,
    type EncounterUnavailable,
    type FollowsUnavailable,
    type YourRoll as YourRollState,
    type TripAction,
    type Use,
  } from '@open-tabletop/session'
  import { usesHelp } from './uses'
  import {
    localize,
    editPartySheet,
    entryTopic,
    JOURNAL_LEVELS,
    JOURNAL_TOPICS,
    partyOf,
    shownAt,
    picksWho,
    tripAvailability,
    itemActions,
    useUnavailable,
    type RosterPlace,
    type SessionState,
    type StatDefinition,
    type TravelSystem,
  } from '@open-tabletop/session'
  import { formatClock } from '@open-tabletop/time'
  import {
    changesText,
    entryClock,
    entryText,
    eventName,
    filterJournal,
    journalMarkdown,
    tripDay,
    whyText,
  } from './journal'
  import {
    actionMinutes,
    actionSteps,
    askedParams,
    chooseOne,
    enoughChosen,
    availableActions,
    isClock,
    isPartRef,
    refId,
    movingActions,
    noTotals,
    rerollOf,
    paramDefault,
    checkInfo,
    type ActionParam,
    type ParamChoice,
    type TravelWorld,
    type Unavailable,
  } from '@open-tabletop/travel-engine'
  import {
    calendarOf,
    placeIdOf,
    pendingLine,
    rollsAgain,
    type RollOffer,
    type DicePicked,
    type StepRoll,
    sharingRoom,
    waitingForRoom,
  } from '@open-tabletop/session'
  import {
    confirmAction,
    DiceThrow,
    downloadText,
    durationText,
    fileNameOf,
    portal,
    DICE_ROLLS,
    dicePreferences,
    InfoTip,
    markdownText,
    Select,
    StyledText,
    Tabs,
    tooltip,
    type DiceRolls,
    type TooltipText,
  } from '@open-tabletop/ui-kit'
  import { translator } from './i18n'
  import {
    clockNamed,
    heldNamed,
    listsClocks,
    listsHeld,
    memberLabel,
    statSource,
    whoNamed,
  } from './members'
  import Section from './Section.svelte'
  import TripStatus from './TripStatus.svelte'
  import { journalContext, sceneNameOf } from './journalContext'
  import { tripTab, type TripTab } from './tripTab.svelte'
  import { journalFilter } from './journalFilter.svelte'
  import PartyMembers from './PartyMembers.svelte'
  import PartyRoster from './PartyRoster.svelte'
  import PresentHere from './PresentHere.svelte'
  import MeetDialog from './MeetDialog.svelte'
  import FightPanel from './FightPanel.svelte'
  import { lookupTemplates, mainValue } from '@open-tabletop/character-engine'
  import type { OracleEngine } from '@open-tabletop/oracle-engine'
  import { ladderOf, tellFight, type CardAction, type TableRow, type TrackCard } from './turns'
  import YourRoll from './YourRoll.svelte'
  import YourDraw from './YourDraw.svelte'
  import YourChoice from './YourChoice.svelte'
  import { setChoosesForMe, setRollWay } from './rollWay'
  import BeatView from './BeatView.svelte'
  import UndoStep from './UndoStep.svelte'
  import RollAgain from './RollAgain.svelte'
  import NotableBeat from './NotableBeat.svelte'
  import StepEnd from './StepEnd.svelte'
  import { momentSlot } from './momentSlot.svelte'
  import { stepEndOf } from './stepEnd'
  import { journalBeats, lastStepBeats, tellBeat, type BeatTold } from './beats'
  import { beatsSeen, STOPS, type Stops } from './beatsSeen.svelte'
  import { templateChoices } from './present'
  import { pacing } from './pacing.svelte'
  import { buttonGroups } from './actionGroups'
  import { mainChanges } from './glance'
  import PartyGlance from './PartyGlance.svelte'
  import { revealed } from './revealed.svelte'
  import { PACES } from './pace'
  import { CharacterCard, itemName, SheetOrigin, sheetText } from '@open-tabletop/character-ui'
  import type { WaitingSaid } from '@open-tabletop/campaign'
  import { WorldWaiting } from '@open-tabletop/campaign-ui'

  /**
   * A trip in progress: day and time, where the party is and where it's heading, travel
   * mode, the party's sheet and stats, the system's actions, pending checks and journal.
   * The host decides what a hex is called and how a destination is chosen.
   */
  let {
    system,
    session,
    startDay,
    locale,
    hexLabel = (hex) => hex,
    terrainName = (id) => id.replaceAll('-', ' '),
    nameOf = (id) => id,
    rowsOf,
    oracle,
    destinationHint = '',
    arrivedHint = '',
    title = '',
    relationTargets = [],
    world,
    facts,
    place,
    systemWhere = '',
    uses = [],
    onstep,
    onedit,
    onshare,
    worldWaiting,
    onworld,
    canUndo = false,
    onundo,
    rolls = [],
    onreroll,
    undoKeys = false,
    status = true,
    scene = false,
    here,
    options,
  }: {
    system: TravelSystem
    session: SessionState
    /** The map, for actions whose conditions read it (terrain, tags…). */
    world?: TravelWorld
    /** The host's facts for actions' conditions (the world clock's clocks and events). */
    facts?: Record<string, unknown>
    /** Calendar day the trip started (shown as day 1). */
    startDay: number
    locale: string
    hexLabel?: (hex: string) => string
    /** Name of a terrain id, in the UI language (journal: "nothing to forage on hills"). */
    terrainName?: (id: string) => string
    /** Display name of an Oracle definition (journal entries of hand rolls). */
    nameOf?: (id: string) => string
    /** A table's rows (full id), for what a roll can give (oracle-ui's `packTexts`). */
    rowsOf?: (id: string) => readonly TableRow[] | undefined
    /** The Oracle the trip plays with: a new character's sheet rolls its tables on it. */
    oracle?: OracleEngine
    /** Shown when there is no destination yet, e.g. "Click a hex to set the destination." */
    destinationHint?: string
    arrivedHint?: string
    /** Title of the exported journal (and its file name), e.g. the map's or system's name. */
    title?: string
    onstep: (action: TripAction) => void
    /** What the characters' relations may point at, besides each other (places, regions…). */
    relationTargets?: { ref: string; label: string }[]
    /** The trip as a place of the roster: its characters can come from it and be kept in it. */
    place?: RosterPlace
    /** Where the host's system is chosen (basic Markdown), for the help of whose sheet it is. */
    systemWhere?: string
    /**
     * Where the system's names are used (session's `systemUses`): the help of a stat, a
     * supply or a role says what reads and changes it.
     */
    uses?: Use[]
    /** Changes the session directly (stats, mode, the party) without a travel step. */
    onedit: (update: (session: SessionState) => SessionState) => void
    /**
     * Answers the first share waiting (**Ask who gives**): what each member gives (negative)
     * or takes, or nothing to keep the rule's (session's `shareTrip`).
     */
    onshare?: (moved?: Record<string, number>) => void
    /**
     * What the campaign's world waits for the player to answer (a reaction's pause or
     * question), if anything: the trip doesn't move until it's answered (`onworld`).
     */
    worldWaiting?: WaitingSaid
    onworld?: (choice?: string) => void
    /** Takes the trip's last step back, while there's one kept (`canUndo`); Ctrl+Z with `undoKeys`. */
    canUndo?: boolean
    onundo?: () => void
    /**
     * The last step's rolls the host can roll again (it keeps its steps: `campaign`'s
     * `lastRolls`), offered by the system's `reroll:` actions; `onreroll` plays one.
     */
    rolls?: StepRoll[]
    onreroll?: (offer: RollOffer, picked?: DicePicked[]) => void
    undoKeys?: boolean
    /** Whether it shows where the trip stands; false when the host draws `TripStatus` itself. */
    status?: boolean
    /**
     * A scene (Campaign's fights without a trip): a trip standing at one place, with no way
     * of travelling, march or destination; what moves the party is left out.
     */
    scene?: boolean
    /** The host's actions for where the party stands, above the system's. */
    here?: Snippet
    /** The host's options for the trip, first in the Options tab. */
    options?: Snippet
  } = $props()

  const t = translator(() => locale)
  const travel = $derived(session.travel)

  const calendar = $derived(calendarOf(system))
  /** The journal's lines in words, by the system's names; its helpers serve the rest too. */
  const context = $derived(
    journalContext({ system, session, locale, t, startDay, hexLabel, terrainName, nameOf, facts }),
  )
  /** A way of travelling's speed: its km a day, or its minutes a step. */
  const speedOf = (mode: string): string => {
    const { kmPerDay, minutes } = system.rules.modes[mode]
    return minutes !== undefined ? t('stepSpeed', { minutes }) : `${kmPerDay} km/${t('dayUnit')}`
  }

  /** What the trip has done so far (`trip.*` for conditions and tables). */
  const totals = $derived.by(() => {
    const all = travel.totals ?? noTotals()
    const km = Math.round(all.km * 10) / 10
    const list = (counts: Record<string, number>, name: (id: string) => string) =>
      Object.entries(counts)
        .filter(([, n]) => n)
        .map(([id, n]) => `${name(id)} ${Math.round(n * 100) / 100}`)
        .join(' · ')
    return {
      line: t('totals.line', {
        places: all.places,
        km: t('totals.km', { km }),
        hours: `${Math.floor(all.marched / 60)} h ${String(Math.round(all.marched % 60)).padStart(2, '0')}`,
      }),
      checks: all.checks,
      taken: list(all.taken, actionName),
      spent: list(all.spent, numberName),
      gained: list(all.gained, numberName),
    }
  })

  /** The system's declared stats only: nothing it doesn't declare is shown. */
  // A stat made of the party sheet's value is edited there, on the party's card.
  const stats = $derived<[string, StatDefinition][]>(
    Object.entries(system.bindings?.stats ?? {}).filter(
      ([, stat]) => !(stat.from?.party && system.partySheet && session.party),
    ),
  )
  /** Whether the player chooses who rolls (stats made of one character, and characters). */
  const choosesWho = $derived(picksWho(partyOf(system)) && (session.members?.length ?? 0) > 0)
  const setRolls = (who: string) =>
    onedit((s) => {
      const next = { ...s, stats: { ...s.stats } }
      if (who) next.rolls = who
      else delete next.rolls
      return next
    })

  /** The party's own sheet changed by hand: the stats made of it follow. */
  function editParty(next: NonNullable<SessionState['party']>) {
    onedit((s) => {
      const copy = {
        ...s,
        stats: { ...s.stats },
        travel: { ...s.travel },
      }
      editPartySheet(copy, partyOf(system), next)
      return copy
    })
  }
  /** The map's own sheet changed by hand. */
  function editMap(next: NonNullable<SessionState['map']>) {
    onedit((s) => ({ ...s, map: next }))
  }
  /** The sheet of the place the party is on (its system's `placeSheet`), kept or as it starts. */
  const placeSheet = $derived(placeSheetOf(session, partyOf(system), session.travel.location))
  function editPlace(next: NonNullable<SessionState['map']>) {
    onedit((s) => {
      const out = { ...s }
      keepPlaceSheet(out, next)
      return out
    })
  }
  const actions = $derived(availableActions(system.rules))
  /** The actions that move the party (a `travel.move` step): they need a route. */
  const movers = $derived(new Set(movingActions(system.rules)))
  /** Whether there's somewhere to go: a route, and not already at its end. */
  const heading = $derived(!!travel.route && travel.destination !== travel.location)
  /** How the trip goes on by itself (`travel.onward`), if the system says. */
  const onward = $derived(system.rules.travel.onward)
  /** The action it takes, by its id (`actions.march` is `march`). */
  const onwardAction = $derived(onward && refId('actions', onward.do))
  /** The actions items' **Use** takes: taken from an item, never a button. */
  const usedByItems = $derived(itemActions(system))
  /**
   * The player's actions: every action but those the system takes by itself (`on:`) and
   * those an item's **Use** takes, the ones that move first; one that hides while it can't
   * be taken only shows when it can.
   */
  /** A fight that waits for characters to fight it: nothing else goes on. */
  const fightless = $derived(fightWaits(session))
  const buttons = $derived(
    Object.keys(actions.all)
      .filter((id) => {
        const because = blocked[id]
        const hidden =
          (actions.all[id].hideWhenUnavailable &&
            because &&
            !('condition' in because && because.condition === 'needs')) ||
          // One that follows another shows only right after it.
          (!!because && 'follows' in because) ||
          // In a fight, only its own actions show (and those that follow the turn just played,
          // beside it).
          // (In a fight with no turns, the rest stay open: under **All moves** on its stage.)
          (!!session.encounter &&
            (fightless ||
              (!session.encounter.turnless && !stageRules?.actions.includes(id)) ||
              followers.includes(id))) ||
          // A scene goes nowhere.
          (scene && movers.has(id))
        // Rolling again is offered under the roll (`RollAgain`), never as a button.
        return !actions.all[id].on && !usedByItems.has(id) && !rerollOf(actions.all[id]) && !hidden
      })
      .sort((a, b) => Number(movers.has(b)) - Number(movers.has(a))),
  )
  /** The buttons by the groups the system declares (none: those that move first). */
  const groups = $derived(buttonGroups(buttons, system.rules, movers))
  /** A fight in turns going on (round, who acts in order), if any. */
  const fight = $derived(encounterView(session))
  /**
   * The kind of scene on the stage, when it isn't the fight: going on, or the one just over
   * (its closing card), by the journal's line that started it.
   */
  const stageScene = $derived.by(() => {
    if (session.encounter) return session.encounter.scene
    const started = session.journal.findLast((e) => e.code === 'ENCOUNTER_STARTED')
    return typeof started?.data?.scene === 'string' ? started.data.scene : undefined
  })
  /**
   * The rules of the scene going on: the system's fight's, or another kind of scene's it
   * declares (`scenes.<id>`: a chase); with none, the fight's (a standoff's).
   */
  const stageRules = $derived(
    sceneRules(
      system,
      session.encounter ?? (stageScene !== undefined ? { scene: stageScene } : undefined),
    ),
  )
  /**
   * Whether a fight in turns can start by hand: the system's fights go in turns, someone
   * who fights is here, someone of the party fights it (characters, or the party as a whole where the
   * system says so) and none of its own actions starts one (that one is the button).
   */
  const canFight = $derived(
    !!system.encounter &&
      !session.encounter &&
      (!!session.members?.length || !!system.encounter.whole) &&
      fightersHere(session).length > 0 &&
      !fightStarters(system.rules).length,
  )
  /** The Party tab, at its **+ Character** (a fight waits for somebody to fight it). */
  async function toAddCharacter() {
    tripTab.choose('party')
    await tick()
    const add = tripEl?.querySelector<HTMLElement>('.add-member')
    add?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    add?.focus({ preventScroll: true })
  }
  /** The fight's stage put aside for a while (**See behind**); a new fight shows it again. */
  let stageAway = $state(false)
  /** Someone being brought here (**＋ Someone new**): the dialog open. */
  let meeting = $state(false)
  /** Whether someone may be brought now: as the answer to whom a step asks, or into a fight. */
  const meets = $derived(
    !!system.bestiary?.length && (!!travel.waiting?.meet || (!!fight && !travel.waiting)),
  )
  $effect(() => {
    if (!fight) stageAway = false
  })
  async function endFight() {
    if (await confirmAction(t('fight.confirmEnd'))) onstep({ type: 'encounter', what: 'end' })
  }
  /** The action whose move is under way (stopped by a check): **Go on** goes on with it. */
  const goingOn = $derived(travel.moving?.frames.at(-1)?.action)
  /** The button that stands out: going on, else the way the trip goes on by itself. */
  const main = $derived(
    goingOn || scene ? undefined : (onwardAction ?? buttons.find((id) => movers.has(id))),
  )

  /** The choices made in each action's parameters, by action and parameter (none: its default). */
  let chosen = $state<Record<string, Record<string, string>>>({})
  const choiceId = (c: ParamChoice) => (typeof c === 'object' ? c.id : c)
  /** A choice in words: its name, or what a move's target says ("to the destination", "3 hexes"). */
  const choiceName = (c: ParamChoice) => {
    const named = typeof c === 'object' ? localize(c.name, locale, 'en') : undefined
    if (named) return named
    const id = String(choiceId(c))
    if (id === 'destination' || id === 'place') return t(`choices.${id}`)
    return /^\d+$/.test(id) ? t('choices.hexes', { n: id }) : id.replaceAll('-', ' ')
  }
  const paramName = (key: string, param: ActionParam) => localize(param.name, locale, 'en') ?? key
  /** A choice the player is asked for (`ask:`): its name, or its value made readable. */
  const askedName = (c: ParamChoice) =>
    (typeof c === 'object' ? localize(c.name, locale, 'en') : undefined) ??
    String(choiceId(c)).replaceAll('-', ' ')
  const choiceTip = (c: ParamChoice) =>
    typeof c === 'object' ? (localize(c.description, locale, 'en') ?? '') : ''
  /** Someone the trip lists, by id: a character of the party or a copy present, by name. */
  const whoName = (id: string) =>
    whoNamed(session, id) ?? connectionName(id) ?? id.replaceAll('-', ' ')
  /**
   * A connection leaving the party's place, by its id (`from: place.connections.door.ids`):
   * its name, else its kind's and the side it leaves by (_Door (north)_).
   */
  const connectionName = (id: string): string | undefined => {
    const place = tripFacts({ system, world, facts }, session).place as
      { connections?: Record<string, Record<string, unknown>> } | undefined
    const c = place?.connections?.[id]
    if (!c || c.id !== id) return undefined
    if (typeof c.name === 'string') return c.name
    const kind = String(c.kind)
    const named = localize(system.rules.connections?.[kind]?.name, locale, 'en') ?? kind
    const side = typeof c.side === 'string' ? t(`directions.${c.side}` as never) : undefined
    return side ? `${named} (${side})` : named
  }
  /** The step waiting for the player (`pause:`, `ask:`), and what it asks. */
  const waiting = $derived(travel.waiting)
  const asked = $derived(
    waiting?.ask ? actions.all[waiting.action]?.params?.[waiting.ask] : undefined,
  )
  /** Whether several are to be chosen (`most:`), and how many so far, in words. */
  const several = $derived((waiting?.most ?? 1) > 1)
  const howMany = $derived.by(() => {
    if (!waiting?.most || !several) return ''
    const { most, least = 1, chosen } = waiting
    const which = least >= most ? 'exactly' : least > 1 ? 'between' : 'upTo'
    return t(`chooseSeveral.${which}`, { most, least, chosen: chosen?.length ?? 0 })
  })
  /** Whether what's asked lists a catalogue's entries (`from: items.knacks`): named as items. */
  const listsItems = $derived(fromCatalogue(asked?.from))

  /** The sheets of the system's characters, by id: a fighter's card draws its values. */
  const sheets = $derived(systemSheets(system))
  /** The system's templates: how each copy is drawn small (its token's icon, in a fight). */
  const templates = $derived(system.bestiary && lookupTemplates(system.bestiary))
  /** The templates in words: what one of those here is, over their sheet in a fight. */
  const kinds = $derived(templateChoices(system, locale))
  /** Whom a choice asked for in a fight is among (whom to strike): chosen by their cards. */
  const targets = $derived(
    fight &&
      waiting?.choices?.length &&
      waiting.choices.every((id) => fight.fighters.some((f) => f.id === id))
      ? waiting.choices
      : [],
  )
  /** The parameter of an action whose choices are those here (`from: present.ids`): a foe. */
  const foeParam = (id: string) => {
    const def = actions.all[id]
    // One only rolled over (`each:`, everyone here) is aimed at nobody; one that chooses
    // several (`most:`) asks for them once it's taken.
    const asks = askedParams(def)
    const everyone = new Set(
      (def?.do ?? [])
        .flatMap((s) => refId('params', s.each) ?? [])
        .filter((p) => !asks.includes(p)),
    )
    return Object.entries(def?.params ?? {}).find(
      ([key, p]) =>
        String(p.from ?? '').startsWith('present.') && !everyone.has(key) && p.most === undefined,
    )?.[0]
  }
  /**
   * Those open now that follow the action just taken (`follows`): in a fight, offered on its
   * stage while it goes on, until the player does something else.
   */
  const followers = $derived(
    Object.keys(actions.all).filter((id) => actions.all[id].follows !== undefined && !blocked[id]),
  )
  /** The fight's actions open on a turn of the party's (the system's `encounter.actions`). */
  const turnActions = $derived(
    fight?.choosing && !waiting
      ? (stageRules?.actions ?? []).filter((id) => buttons.includes(id))
      : [],
  )
  /**
   * A roll of the player's thrown on screen, kept open after **Use** to tell what came of it:
   * the lines the step wrote from `from` on (the journal's number it was used at).
   */
  let thrown = $state<
    | {
        id: string
        rolled: DiceResult
        title: string
        why: string[]
        against?: AgainstTarget
        from?: number
      }
    | undefined
  >()
  /** Lines that say nothing of the outcome: the roll itself, a roll asked next. */
  const QUIET_OUTCOME = new Set(['ROLLED', 'CHECK_YOURS', 'ACTION_YOURS'])
  const outcome = $derived.by(() => {
    const from = thrown?.from
    if (from === undefined || session.nextEntry <= from) return undefined
    return session.journal
      .filter((e) => Number(e.id.slice(1)) >= from && !QUIET_OUTCOME.has(e.code))
      .map((e) => entryText(e, context))
      .filter(Boolean)
      .slice(0, 8)
  })
  /** Dice of an action's own steps waiting for the player (**I roll everything**). */
  const stepRolls = $derived(session.yours?.filter((y) => y.action) ?? [])
  /** Those done to a foe: on the foes' cards (docs/fight-ux.md, A). */
  const cardActions = $derived<CardAction[]>(
    turnActions
      .filter((id) => foeParam(id) !== undefined)
      .map((id) => ({
        id,
        name: actionName(id),
        tip: actionTip(id),
        disabled: why(blocked[id]),
        free: isFree(id),
        foes: (fight?.fighters ?? []).filter((f) => f.side === 'foes' && !f.gone).map((f) => f.id),
      })),
  )
  /** Whether one of the fight's actions is a free one: it doesn't end the turn. */
  const isFree = (id: string) => !!stageRules?.free?.actions.includes(id)
  /**
   * An action's parameter that asks for one of the acting one's cards (`from:
   * acting.places.objectives.keys`): taken on a fight's track, from its card.
   */
  const trackParam = (id: string) =>
    Object.entries(actions.all[id]?.params ?? {}).find(
      ([, p]) =>
        /^acting\.(places\.[\w-]+|carried)\.keys$/.test(String(p.from ?? '')) &&
        p.most === undefined,
    )?.[0]
  /** The fight's tracks (`encounter.tracks`), each with what can be done on it now. */
  const fightTracks = $derived.by<TrackCard[]>(() => {
    if (!fight) return []
    const found = sceneTracks(session, stageRules, (c) => sheets[c.sheet])
    const holders = new Set(found.map((tr) => tr.holder))
    const actor = fight.fighters.find((f) => f.acting)?.id
    return found.flatMap((tr) => {
      const holder = participant(session, tr.holder)
      const item = holder?.items?.find((i) => i.key === tr.key)
      if (!holder || !item) return []
      return [
        {
          key: tr.key,
          holder,
          holderName: holders.size > 1 ? participantName(session, tr.holder) : '',
          item,
          ...(tr.on !== undefined && { on: tr.on }),
          actions:
            tr.holder === actor
              ? turnActions
                  .filter((id) => trackParam(id) !== undefined)
                  .map((id) => ({
                    id,
                    name: actionName(id),
                    tip: actionTip(id),
                    disabled: why(blocked[id]),
                    foes: [],
                  }))
              : [],
        },
      ]
    })
  })
  /** The rest: in the turn's bar (those taken on a track, on its card while there's one). */
  const barActions = $derived(
    turnActions.filter(
      (id) => foeParam(id) === undefined && !(fightTracks.length && trackParam(id) !== undefined),
    ),
  )
  /**
   * In a fight with no turns, everything else that can be done now (**All moves**): not the
   * fight's own, nor what moves the trip on.
   */
  const otherMoves = $derived(
    fight?.turnless && fight.choosing && !waiting
      ? buttons.filter((id) => !stageRules?.actions.includes(id) && !movers.has(id))
      : [],
  )
  /** Where one of the party stands in a fight (the system's `position`): the first one held. */
  function positionOf(id: string): { name: string; tone?: string } | undefined {
    const who = participant(session, id)
    if (!who) return undefined
    const p = stageRules?.position?.find((p) => who.conditions[p.condition])
    if (!p) return undefined
    const def = sheets[who.sheet]?.conditions[p.condition]
    return {
      name: sheetText(def?.name, locale) ?? p.condition.replaceAll('-', ' '),
      ...(p.tone && { tone: p.tone }),
    }
  }
  /** What one of those present carries, by name: said on its card in a fight. */
  const gearOf = (id: string): string[] =>
    (session.present?.find((p) => p.character.id === id)?.character.items ?? [])
      .filter((i) => i.count > 0)
      .map((i) => itemName(i, system.items ?? [], locale))
  /**
   * The fight just over, kept on its stage for its closing card: the journal's lines it's told
   * from (its first, and where the journal stood as it ended). Anything played after it puts
   * it away.
   */
  let over = $state<{ upto: number } | undefined>()
  let fought = false
  // Before the page is drawn, so the stage is never put away and drawn anew between the fight
  // and its closing card (it would forget the faces of those gone).
  $effect.pre(() => {
    if (fight) {
      fought = true
      over = undefined
    } else if (fought) {
      fought = false
      over = { upto: untrack(() => session.nextEntry) }
    }
  })
  $effect(() => {
    if (over && session.nextEntry > over.upto) over = undefined
  })
  /** Each fighter's main value, as a path (its sheet's `main`): what a turn's outcome tells. */
  const mainPaths = $derived(
    new Set(
      [
        ...(session.members ?? []),
        ...[...(session.present ?? []), ...(session.leaving ?? [])].map((p) => p.character),
      ].flatMap((c) => {
        const sheet = sheets[c.sheet]
        const main = sheet && mainValue(sheet)
        return main ? [`characters.${c.id}.values.${main}`] : []
      }),
    ),
  )
  /** The fight told a turn at a time (docs/fight-turn.md): the one going on, or the one just over. */
  const told = $derived.by(() => {
    if (!fight && !over) return undefined
    const journal = session.journal
    // The whole moment that started it (the ambush, Fight), from its first line.
    const started = journal.findLast((e) => e.code === 'ENCOUNTER_STARTED')
    if (!started) return undefined
    const first = started.beat !== undefined ? `j${started.beat}` : started.id
    const start = journal.findIndex((e) => e.id === first)
    return tellFight(journal.slice(Math.max(0, start)), context, {
      // Only someone: a choice that names nobody (a stat) is never whom a turn went for.
      whoName: (id) => whoNamed(session, id),
      isFree: (id) => isFree(id),
      isMain: (path) => mainPaths.has(path),
      rowsOf: (id) => ladderOf(rowsOf?.(id)),
      waiting:
        !!session.yours?.length ||
        !!waiting ||
        travel.pendingChecks.length > 0 ||
        !!session.asking?.length ||
        !!session.sharing?.length,
    })
  })
  /** What the last step did to each fighter's main value (a blow's −2), by id. */
  const fightChanges = $derived(
    fight
      ? mainChanges(
          session,
          fight.fighters.map((f) => ({
            id: f.id,
            sheet: f.character && sheets[f.character.sheet],
          })),
        )
      : {},
  )
  const choiceOf = (id: string, key: string, param: ActionParam) =>
    chosen[id]?.[key] ?? String(paramDefault(param))
  /** What an action is taken with: each parameter's choice, as the pack wrote it (`3`, not `'3'`). */
  const withOf = (id: string): Record<string, unknown> | undefined => {
    const params = Object.entries(actions.all[id]?.params ?? {})
    if (!params.length) return undefined
    return Object.fromEntries(
      params.map(([key, param]) => {
        const value = choiceOf(id, key, param)
        return [key, param.choices?.map(choiceId).find((c) => String(c) === value) ?? value]
      }),
    )
  }
  function take(id: string) {
    const given = withOf(id)
    onstep({ type: 'action', id, ...(given && { with: given }) })
  }
  /** An action's button: its name, and how long it lasts when that's fixed ("Rest (2 h)"). */
  const buttonText = (id: string) => {
    const minutes = actionMinutes(actions.all[id])
    return minutes ? `${actionName(id)} (${durationText(minutes)})` : actionName(id)
  }
  /** What can't be done now (travel, actions) and why. */
  const blocked = $derived(tripAvailability({ system, world, facts }, session))
  /** The values of the day the system declares, by their names (lost: Lost). */
  const dayValues = $derived(context.dayValues)
  /** The party's characters' values and conditions in words ("Kael: Health"). */
  const memberName = $derived(context.memberName)
  /** Why a button is disabled, in words ('' when it isn't). */
  const why = (
    because: Unavailable | EncounterUnavailable | FollowsUnavailable | undefined,
  ): string => whyText(because, { t, dayValues, memberName, valueName, terrainName })
  /** With characters, the stats made of theirs follow them. */
  const hasMembers = $derived(!!system.sheet && !!session.members?.length)
  const fromMembers = (stat: StatDefinition) => hasMembers && !!stat.from
  /** One of the party's values or items by its full name, in words ("Rations", "Fodder"). */
  const numberName = (path: string) => memberName(path) ?? path

  /** What the party spent or gained, shared out by the rule, waiting for who gives it. */
  const sharing = $derived(session.sharing?.[0])
  /** What each member could give of it (or, for a gain, any number). */
  const shareRoom = $derived(sharingRoom(session, partyOf(system)) ?? {})
  /** The player's answer, for the share it was given for: how many each one gives or takes. */
  let shareAnswer = $state<{ for: string; amounts: Record<string, number> }>()
  const shareKey = $derived(JSON.stringify(session.sharing?.[0] ?? null))
  const shareAmounts = $derived(
    shareAnswer?.for === shareKey
      ? shareAnswer.amounts
      : Object.fromEntries(
          Object.entries(sharing?.moved ?? {}).map(([id, n]) => [id, Math.abs(n)]),
        ),
  )
  const shareDone = $derived(Object.values(shareAmounts).reduce((n, m) => n + m, 0))
  function setShare(id: string, value: number) {
    shareAnswer = { for: shareKey, amounts: { ...shareAmounts, [id]: Math.max(0, value || 0) } }
  }
  function answerShare() {
    if (!sharing) return
    const sign = sharing.delta < 0 ? -1 : 1
    const moved = Object.fromEntries(
      Object.entries(shareAmounts).flatMap(([id, n]) => (n ? [[id, sign * n]] : [])),
    )
    shareAnswer = undefined
    onshare?.(moved)
  }
  /** Who has items waiting for room to be made for them (`full: ask`): the trip waits. */
  const roomless = $derived(waitingForRoom(session))
  /** Why the button that stands out can't be pressed: said under it, not only in its tooltip. */
  const stuck = $derived.by(() => {
    // In a fight, its panel says what goes on.
    if (session.encounter || scene) return ''
    if (goingOn) return why(blocked.travel)
    if (!main) return ''
    // With the status here, it says where to head itself.
    return why(blocked[main]) || (movers.has(main) && !heading && !status ? destinationHint : '')
  })
  /**
   * Where that's said: right under the button it's about (going on, or the group holding the
   * main button), not after every group, where a system with many is out of sight.
   */
  const stuckAt = $derived.by(() => {
    if (goingOn) return -1
    const at = main ? groups.findIndex((row) => row.ids.includes(main)) : -1
    return at < 0 ? groups.length : at
  })
  /**
   * Nothing goes on while a share waits for who gives it, an item for room, or a die of an
   * action's own steps for the player.
   */
  const held = $derived(
    stepRolls.length > 0 ||
      (!!sharing && !!onshare) ||
      roomless.length > 0 ||
      (!!worldWaiting && !!onworld) ||
      beatsSeen.holds(session) ||
      pacing.tells(session),
  )
  /** What a condition blocks, in words: moving on, an action or a way of travelling. */
  const blockName = (what: string) => {
    const mode = refId('modes', what)
    const action = refId('actions', what)
    return what === 'travel.move'
      ? t('travel')
      : mode
        ? modeName(mode)
        : action
          ? actionName(action)
          : what
  }
  /** A button's tooltip: what it does, then why it's disabled. */
  const tipWith = (tip: TooltipText, id: string): TooltipText => {
    const reason = why(blocked[id])
    if (!reason) return tip
    if (!tip) return reason
    if (typeof tip === 'string') return `${tip} ${reason}`.trim()
    return 'markdown' in tip
      ? { markdown: `${tip.markdown}\n\n${reason}` }
      : { ...tip, text: `${tip.text} ${reason}`.trim() }
  }
  const statText = (text: Parameters<typeof localize>[0], key: string) =>
    localize(text, locale, 'en') ?? key

  const actionName = (id: string) => context.actionName(id)
  /** How much stops for the player now (Options' **How much stops**). */
  const stopsOf = (s: SessionState): Stops =>
    s.skipPauses ? 'needs' : beatsSeen.stop ? 'every' : 'pauses'
  /** What the player may roll again of the last step, and who'd pay (`reroll:` actions). */
  const offers = $derived(onreroll ? rollsAgain({ system, world, facts }, session, rolls) : [])

  /**
   * What happens now goes in the moment card the host keeps over its view (`momentSlot`, Map's
   * map), when it keeps one: what's told, the important moment, a roll or question waiting, the
   * step's end; else in this panel, where it was.
   */
  const card = $derived(!!momentSlot.el)
  $effect(() => {
    if (!momentSlot.el) return
    momentSlot.used = true
    return () => {
      momentSlot.used = false
    }
  })
  /** The newest line told of a step being told (where the party came in, what happened). */
  const toldLine = $derived.by(() => {
    const from = pacing.telling?.from
    if (!pacing.tells(session) || from === undefined) return ''
    const line = session.journal
      .slice(from)
      .findLast(
        (e) =>
          e.code === 'PLACE_ENTERED' || e.code === 'ACTION_TAKEN' || shownAt(e, { level: 'story' }),
      )
    return line ? entryText(line, context) : ''
  })
  /** The last step summed up, in the card, once nothing else is going on in it. */
  const stepEnd = $derived.by(() => {
    const end = card ? stepEndOf(session, context) : undefined
    return end && !beatsSeen.isEndSeen(session, end.first) ? end : undefined
  })
  /** Whether anything happens now: the card shows only then. */
  const happening = $derived(
    !!beatsSeen.showing(session) ||
      offers.length > 0 ||
      pacing.tells(session) ||
      stepRolls.length > 0 ||
      travel.pendingChecks.length > 0 ||
      !!(sharing && onshare) ||
      roomless.length > 0 ||
      !!(worldWaiting && onworld) ||
      !!(waiting && !targets.length) ||
      fightless ||
      !!stepEnd,
  )
  const checkName = (event: string) => context.checkName(event)
  /** A check's description from its pack (basic Markdown). */
  const checkTip = (event: string) =>
    localize(checkInfo(system.rules, event).description, locale, 'en') ?? ''
  /**
   * Names the system gives its ways of travelling (the app's dictionary only names the
   * Generic rules' ones, then the id made readable).
   */
  const modeName = (id: string) => context.modeName(id)

  /** What an action or a rest changes, as words: "Morale +1" (from its effects). */
  function changes(own: unknown): string {
    if (typeof own !== 'object' || own === null) return ''
    const effects = (own as { effects?: Record<string, number | string> }).effects ?? {}
    return Object.keys(effects).length ? changesText({ effects }, context) : ''
  }

  /** How tables read a value, for its tooltip: "Tables read it as `{{survival}}`…". */
  /** What reads and changes one of the system's names, by the names players know. */
  const usedHelp = (declared: Declared) =>
    usesHelp(usesOf(uses, declared, system), system, locale, nameOf, t)
  const readAs = (...keys: string[]) =>
    t('tips.readAs', { keys: keys.map((k) => '`{{' + k + '}}`').join(' · ') })

  /** Name of a value results change: a stat of the system, as it names it. */
  const valueName = (key: string) => context.valueName(key)
  /** A clock (`06:00`) or a part of the calendar's day by its name ("Meals: supper"). */
  const untilText = (moment: string) => context.partName(moment)
  /** What an action does, for its tooltip: its description, or what its steps do. */
  function actionTip(id: string, fallback = ''): TooltipText {
    const own = actions.all[id]
    // The pack's description, in basic Markdown.
    const described = localize(own?.description, locale, 'en')
    if (described) return { markdown: described }
    if (!own) return fallback
    const steps = actionSteps(own)
    const always = steps.filter((st) => !st.when && !st.unless)
    const minutes = always.reduce((n, st) => n + (typeof st.time === 'number' ? st.time : 0), 0)
    const until = always.find((st) => isPartRef(st.time) || isClock(st.time))?.time as
      string | undefined
    const speed = always.find((st) => st['travel.speed'] !== undefined)?.['travel.speed']
    const moves = steps.some((st) => st['travel.move'] !== undefined)
    const effects = Object.assign({}, ...always.map((st) => st.effects ?? {}))
    const rolls = [
      ...new Set(
        (system.rules.checks ?? [])
          .filter((c) => c.at === id)
          .map((c) => eventName(t, c.event, checkName)),
      ),
    ]
    const parts = [
      fallback,
      !fallback && minutes ? t('tips.actionTime', { minutes }) : '',
      !fallback && until ? t('tips.actionUntil', { moment: untilText(until) }) : '',
      moves ? t('tips.actionMove') : '',
      speed !== undefined ? t('tips.actionSpeed', { speed }) : '',
      changes({ effects }) ? t('tips.actionEffects', { changes: changes({ effects }) }) : '',
      own.oncePerDay ? t('tips.actionOnce') : '',
      rolls.length ? t('tips.actionChecks', { checks: rolls.join(', ') }) : '',
    ]
    return parts.filter(Boolean).join(' ')
  }
  const pendingName = (event: unknown) => eventName(t, event, checkName)

  /**
   * When a waiting check came up, if on another day than now: an action that goes on past
   * it (a camp till dawn) leaves its line in the day before, which the box then names.
   */
  function cameUp(id: string): string {
    const line = pendingLine(session.journal, id)
    if (!line) return ''
    const day = tripDay(line, startDay, calendar)
    return day === calendar.describe(travel.time).day - startDay + 1
      ? ''
      : t('cameUp', { day, clock: formatClock(calendar.describe(line.time)) })
  }

  /** The lines the Journal tab's filter lets through, oldest first (what Export writes). */
  const filtered = $derived(filterJournal(session.journal, journalFilter.current, context))
  /** The moments the filter lets through, newest first, by day (the latest 200). */
  const journalDays = $derived.by(() => {
    const groups: { day: number; beats: BeatTold[] }[] = []
    for (const beat of journalBeats(session.journal, journalFilter.current, context).slice(
      0,
      200,
    )) {
      const told = tellBeat(beat, context, journalFilter.level)
      const day = tripDay(told.first, startDay, calendar)
      if (groups.at(-1)?.day !== day) groups.push({ day, beats: [] })
      groups.at(-1)!.beats.push(told)
    }
    return groups
  })
  /** The newest moment shown: unfolded, as the last step's are; the older ones fold to their title. */
  const newest = $derived(journalDays[0]?.beats[0]?.id)
  /** Moments folded or unfolded by hand, by id. */
  let unfolded = $state<Record<string, boolean>>({})
  /** The topics this journal has lines of: those the filter offers. */
  const topics = $derived(
    JOURNAL_TOPICS.filter((topic) => session.journal.some((e) => entryTopic(e) === topic)),
  )
  /**
   * What the last step did, as moments (the story and the rules: one that only did things
   * behind doesn't count as news), marked in the journal and counted on its tab.
   */
  const latest = $derived(
    new Set(
      lastStepBeats(session)
        .filter((b) => b.entries.some((e) => shownAt(e, { level: 'mechanics' })))
        .map((b) => b.id),
    ),
  )

  /** The tabs under the buttons: the party's only when the system has one. */
  const tabs = $derived<TripTab[]>([
    'journal',
    ...(stats.length || (system.partySheet && session.party) || system.sheet
      ? (['party'] as const)
      : []),
    ...(system.bestiary?.length ||
    session.present?.length ||
    (system.mapSheet && session.map && !scene) ||
    (system.placeSheet && !scene)
      ? (['here'] as const)
      : []),
    'totals',
    'options',
  ])
  /** Those present where the party is: counted on the Here tab. */
  const hereCount = $derived(presentHere(session).length)
  /** The panel, to scroll to what the trip waits for when asked (`showWaiting`). */
  let tripEl = $state<HTMLDivElement | undefined>()
  /** The fight's stage, moved to the page's end (`portal`). */
  const stageEl = () => document.querySelector<HTMLElement>('body > .stage')
  $effect(() => {
    if (!tripTab.attention) return
    // In a fight, what it waits for is on its stage.
    const fighting = untrack(() => !!fight)
    if (fighting) stageAway = false
    void tick().then(() => {
      const el = (fighting ? stageEl() : tripEl)?.querySelector<HTMLElement>(
        '.your-roll, .pending, .centre',
      )
      if (!el) return
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      el.classList.remove('attention')
      void el.offsetWidth
      el.classList.add('attention')
    })
  })
  const tab = $derived(tripTab.chosen && tabs.includes(tripTab.chosen) ? tripTab.chosen : tabs[0])
  const tabName = (id: TripTab) =>
    id === 'party'
      ? t('tabs.party')
      : id === 'here'
        ? t('tabs.here')
        : id === 'journal'
          ? t('journalTitle')
          : id === 'options'
            ? t('tabs.options')
            : t('tabs.totals')

  function exportJournal() {
    const markdown = journalMarkdown(filtered, context, title || t('journalTitle'))
    downloadText(fileNameOf(title || 'journal', 'md'), markdown)
  }
</script>

{#snippet rollAgain()}
  {#if onreroll && offers.length}
    <RollAgain
      {offers}
      {locale}
      {actionName}
      rollName={(o) => o.roll.result.label ?? nameOf(o.roll.source)}
      whoName={(id) => participantName(session, id)}
      {onreroll}
    />
  {/if}
{/snippet}
{#snippet undo(compact = false)}
  {#if onundo}<UndoStep {locale} can={canUndo} keys={undoKeys} {compact} {onundo} />{/if}
{/snippet}
{#snippet rollsChoice()}
  <div class="rolls">
    <span>{t('rolls.label')}<InfoTip text={t('rolls.help')} /></span>
    {@render whoRolls()}
    <label class="check"
      ><input
        type="checkbox"
        checked={!!session.askRolls}
        onchange={(e) => {
          const on = e.currentTarget.checked
          onedit((s) => {
            const next = { ...s }
            if (on) next.askRolls = true
            else delete next.askRolls
            return next
          })
        }}
      />{t('rolls.ask')}</label
    >
  </div>
{/snippet}
{#snippet actionButton(id: string)}
  <!-- Parameters it asks for as it goes (`ask:`) aren't chosen on its button. -->
  {@const params = Object.entries(actions.all[id].params ?? {}).filter(
    ([key, param]) => !param.from && !askedParams(actions.all[id]).includes(key),
  )}
  <span class="take" class:joined={params.length > 0}>
    <button
      class:primary={id === main}
      use:tooltip={tipWith(actionTip(id), id)}
      disabled={!!blocked[id] || (movers.has(id) && !heading)}
      onclick={() => take(id)}
      >{buttonText(id)}{#if fight && isFree(id)}&nbsp;<small use:tooltip={t('fight.freeTip')}
          >· {t('fight.free')}</small
        >{/if}</button
    >
    {#each params as [key, param] (key)}
      <Select
        label={paramName(key, param)}
        value={String(choiceOf(id, key, param))}
        options={(param.choices ?? []).map((c) => ({
          value: String(choiceId(c)),
          label: choiceName(c),
        }))}
        onchange={(v) => (chosen = { ...chosen, [id]: { ...chosen[id], [key]: v } })}
      />
    {/each}
  </span>
{/snippet}
{#snippet yourRoll(id: string, event: string, yours: YourRollState)}
  {#if yours.choice}
    <!-- A choice in the middle of a roll (a defence as a foe attacks), the player's. -->
    <YourChoice
      choice={yours.choice}
      what={nameOf(yours.choice.table)}
      who={yours.choice.by !== undefined && yours.choice.by !== PARTY_ID
        ? participantName(session, yours.choice.by)
        : ''}
      said={[
        yours.who !== undefined && yours.who !== PARTY_ID
          ? participantName(session, yours.who)
          : '',
        yours.choice.within ?? '',
      ]
        .filter(Boolean)
        .join(': ')}
      staged={!!fight}
      {locale}
      onchoose={(choice) => onstep({ type: 'chosen', id, choice })}
      oncomputer={() => {
        onedit((s) => setChoosesForMe(s, true))
        onstep({ type: 'chosen', id, choice: yours.choice!.best })
      }}
    />
  {:else if yours.draw}
    <!-- A draw from a deck, waiting for the player's hand. -->
    <YourDraw
      draw={yours.draw}
      what={event && checkName(event) !== undefined ? pendingName(event) : nameOf(yours.table)}
      who={yours.who !== undefined && yours.who !== PARTY_ID
        ? participantName(session, yours.who)
        : ''}
      {locale}
      ondraw={(card) => onstep({ type: 'drawn', id, ...card })}
      onforme={() => onstep({ type: 'resolveCheck', id: id })}
      oncomputer={() => {
        onedit((s) => setRollWay(s, 'computer'))
        onstep({ type: 'resolveCheck', id: id })
      }}
    />
  {:else}
    <YourRoll
      dice={yours.dice}
      what={yours.action
        ? actionName(yours.table.replace(/^actions\./, ''))
        : // What this roll is for, when its generator says (_Damage_).
          yours.label
          ? yours.label
          : yours.of
            ? nameOf(yours.of)
            : // A check the system declares by its name; a foe's turn by its table's.
              event && checkName(event) === undefined
              ? nameOf(yours.table)
              : pendingName(event)}
      who={yours.who !== undefined && yours.who !== PARTY_ID
        ? participantName(session, yours.who)
        : ''}
      on={yours.target !== undefined ? participantName(session, yours.target) : ''}
      said={yours.said ?? ''}
      mode={yours.mode ? nameOf(yours.mode) : ''}
      how={yours.how}
      against={yours.against}
      rows={// The table's own roll (not one inside its result): what each total gives; one
      // rolled against a number says what it needs instead.
      !yours.of && !yours.action && !yours.said && !yours.given?.length && !yours.against
        ? ladderOf(rowsOf?.(yours.table))
        : undefined}
      staged={!!fight}
      {locale}
      faces={yours.faces}
      ongive={(given) =>
        onstep(
          typeof given === 'number'
            ? { type: 'rolled', id: id, total: given }
            : { type: 'rolled', id: id, dice: given.dice },
        )}
      onthrow={(rolled, title, why, against) => (thrown = { id, rolled, title, why, against })}
      onforme={() => onstep({ type: 'resolveCheck', id: id })}
      oncomputer={() => {
        onedit((s) => setRollWay(s, 'computer'))
        onstep({ type: 'resolveCheck', id: id })
      }}
    />
  {/if}
{/snippet}
{#snippet rollWayChoice()}
  <!-- Never chosen yet: it asks, marked, until the player says (their preference from then on). -->
  <div class="way" class:unset={!dicePreferences.rolls}>
    <span
      >{t(dicePreferences.rolls ? 'rollWay.label' : 'rollWay.ask')}<InfoTip
        markdown={t('rollWay.help')}
      /></span
    >
    <Select
      label={t('rollWay.label')}
      value={dicePreferences.rolls ?? 'computer'}
      options={DICE_ROLLS.map((way) => ({ value: way, label: t(`rollWay.${way}`) }))}
      onchange={(way) => onedit((s) => setRollWay(s, way as DiceRolls))}
    />
  </div>
{/snippet}
{#snippet whoRolls()}
  <span class="who">
    <Select
      label={t('rolls.label')}
      value={session.rolls ?? ''}
      options={[
        { value: '', label: t('rolls.best') },
        ...(session.members ?? []).map((m) => ({ value: m.id, label: m.name ?? m.id })),
      ]}
      onchange={setRolls}
    />
  </span>
{/snippet}

{#snippet now()}
  <!-- The important moment the last step ended on, up front (over a map without a card, the
       strip has it). -->
  {#if status || card}<NotableBeat
      {session}
      {context}
      {locale}
      asked={!!(waiting && !targets.length)}
    />{/if}
  <!-- Rolling again one of the rolls just made (a system's `reroll:`), under them. -->
  {@render rollAgain()}
  <!-- A step told a place (or an hour) at a time: the newest of it; the rest told at once. -->
  {#if pacing.tells(session) && !pacing.holds(session)}
    <div class="telling">
      <span class:hint={!toldLine}><StyledText text={toldLine || t('pace.telling')} /></span>
      <button onclick={() => pacing.finish()}>{t('pace.finish')}</button>
    </div>
  {/if}
  <!-- What needs you first: a roll, a check, a question. -->
  {#each stepRolls as yours (yours.id)}{@render yourRoll(yours.id, '', yours)}{/each}
  {@render tripAsks()}
  {#if fightless}
    <!-- Foes, and nobody to fight them: someone joins, or the player lets it be. -->
    <div class="pending asks">
      <span>⚔ {t(session.members?.length ? 'fight.ready' : 'fight.nobody')}</span>
      {#if session.members?.length}
        <button class="primary" onclick={() => onstep({ type: 'encounter', what: 'start' })}
          >{t('fight.fight')}</button
        >
      {:else}
        <button class="primary" onclick={toAddCharacter}>{t('fight.addCharacter')}</button>
      {/if}
      <button
        use:tooltip={t('fight.putAsideTip')}
        onclick={() => onstep({ type: 'encounter', what: 'end' })}>{t('fight.putAside')}</button
      >
    </div>
  {/if}
  <!-- The step's end, summed up, when nothing else goes on (in the card only). -->
  {#if stepEnd && !beatsSeen.showing(session) && !pacing.tells(session) && !travel.pendingChecks.length && !waiting && !stepRolls.length}
    <StepEnd
      {session}
      {context}
      {locale}
      stuck={stuck && main
        ? t('stepEnd.stuck', { action: actionName(main), why: markdownText(stuck) })
        : ''}
    />
  {/if}
{/snippet}

{#snippet tripAsks()}
  <!-- What else the trip waits for: a check, a share, room, the world, a step's question. -->
  {#each travel.pendingChecks as check (check.id)}
    {@const yours = session.yours?.find((y) => y.id === check.id)}
    {#if yours}
      {#if !fight}{@render yourRoll(check.id, check.event, yours)}{/if}
    {:else}
      <div class="pending" class:asks={session.asking?.includes(check.id)}>
        <span
          >{t(
            session.asking?.includes(check.id)
              ? 'journal.asks'
              : check.rolled
                ? 'journal.paused'
                : 'journal.pending',
            {
              event: placeIdOf(check.context)
                ? t('journal.eventAt', {
                    event: pendingName(check.event),
                    hex: hexLabel(placeIdOf(check.context)!),
                  })
                : pendingName(check.event),
            },
          )}{cameUp(check.id)}{#if checkTip(check.event)}<InfoTip
              markdown={checkTip(check.event)}
            />{/if}</span
        >
        {#if session.asking?.includes(check.id)}{@render whoRolls()}{/if}
        <button onclick={() => onstep({ type: 'resolveCheck', id: check.id })}
          >{t('continue')}</button
        >
      </div>
    {/if}
  {/each}

  <!-- What the party spent or gained, shared out by the rule: who gives it (Ask who gives). -->
  {#if sharing && onshare}
    {@const count = Math.abs(sharing.delta)}
    <div class="pending asks share">
      <span
        >{t(sharing.delta < 0 ? 'share.gives' : 'share.takes', {
          count,
          name: memberName(`party.items.${sharing.item}`) ?? sharing.item,
        })}<InfoTip text={t('share.help')} /></span
      >
      <div class="givers">
        {#each (session.members ?? []).filter((m) => m.id in shareRoom) as m (m.id)}
          <label
            >{memberLabel(m)}
            <input
              type="number"
              min="0"
              max={sharing.delta < 0 ? shareRoom[m.id] : count}
              value={shareAmounts[m.id] ?? 0}
              onchange={(e) => setShare(m.id, Number(e.currentTarget.value))}
            />{#if sharing.delta < 0}<span class="help"
                >{t('share.of', { room: shareRoom[m.id] })}</span
              >{/if}</label
          >
        {/each}
      </div>
      <span class:help={shareDone === count} class:wrong={shareDone !== count}
        >{t('share.total', { done: shareDone, count })}</span
      >
      <button
        disabled={shareDone !== count ||
          (sharing.delta < 0 &&
            Object.entries(shareAmounts).some(([id, n]) => n > (shareRoom[id] ?? 0)))}
        onclick={answerShare}>{t('share.keep')}</button
      >
    </div>
  {/if}

  <!-- Items given with no room left, waiting for the player to make room on the cards. -->
  {#if roomless.length}
    <div class="pending asks">
      <span
        >{t('room.waits', {
          names: roomless
            .map((id) => {
              const m = [session.party, ...(session.members ?? [])].find((c) => c?.id === id)
              return m ? memberLabel(m) : id
            })
            .join(', '),
        })}<InfoTip text={t('room.help')} /></span
      >
    </div>
  {/if}

  <!-- The campaign's world waits for the player: the trip goes on once it's answered. -->
  {#if worldWaiting && onworld}
    <WorldWaiting {locale} waiting={worldWaiting} onanswer={onworld} />
  {/if}

  <!-- What the parameter's `detail:` says beside a choice (what it costs). -->
  {#snippet detail(id: string)}
    {@const said = waiting?.details?.[id]}
    {#if said !== undefined}<span class="detail"
        ><StyledText text={localize(said, locale, 'en') ?? ''} /></span
      >{/if}
  {/snippet}
  <!-- A step that stops the trip for the player: Continue, or the choices it asks among. -->
  {#if waiting && !targets.length}
    <div class="pending" class:asks={!!asked}>
      <span
        ><StyledText
          text={entryText(
            {
              id: '',
              at: '',
              time: waiting.time,
              source: 'travel',
              code: 'HELD',
              data: { waiting },
            },
            context,
          )}
        />{#if asked && localize(asked.description, locale, 'en')}<InfoTip
            markdown={localize(asked.description, locale, 'en')}
          />{/if}</span
      >
      {#if asked && waiting.choices && asked.from}
        <!-- Choices the trip listed (`from: present.ids`): whoever they are, by name. -->
        {#each waiting.choices as id (id)}
          <button
            class:primary={waiting.chosen?.includes(id)}
            aria-pressed={several ? !!waiting.chosen?.includes(id) : undefined}
            onclick={() => onstep(chooseOne(waiting, id))}
            >{listsItems
              ? itemName({ id }, system.items ?? [], locale)
              : (listsHeld(asked.from) && heldNamed(session, id, system.items ?? [], locale)) ||
                (listsClocks(asked.from) && clockNamed(facts, id)) ||
                whoName(id)}{@render detail(id)}</button
          >
        {/each}
      {:else if asked}
        <!-- Its own choices, those its `where:` kept when it has one. -->
        {#each (asked.choices ?? []).filter((c) => !waiting.choices || waiting.choices.includes(String(choiceId(c)))) as c (String(choiceId(c)))}
          <button
            class:primary={waiting.chosen?.includes(String(choiceId(c)))}
            aria-pressed={several ? !!waiting.chosen?.includes(String(choiceId(c))) : undefined}
            use:tooltip={choiceTip(c)}
            onclick={() => onstep(chooseOne(waiting, choiceId(c)))}
            >{askedName(c)}{@render detail(String(choiceId(c)))}</button
          >
        {/each}
      {:else}
        <button onclick={() => onstep({ type: 'resume' })}>{t('continue')}</button>
      {/if}
      {#if waiting.meet && meets}
        <!-- Someone new may be the answer (`meet:`): made now, or one of the roster. -->
        <button
          class:primary={!waiting.choices?.length}
          use:tooltip={t('meet.someoneNewTip')}
          onclick={() => (meeting = true)}>{t('meet.someoneNew')}</button
        >
      {/if}
      {#if asked?.optional && !several}
        <!-- One that may be left: none of them, and the action ends there. -->
        <button onclick={() => onstep({ type: 'resume', none: true })}>{t('chooseNone')}</button>
      {/if}
      {#if several}
        <!-- Several to choose: how many so far, and going on with them. -->
        <span class="several"
          ><span class="hint">{howMany}</span><button
            disabled={!enoughChosen(waiting)}
            onclick={() => onstep({ type: 'resume' })}>{t('continue')}</button
          ></span
        >
      {/if}
    </div>
  {/if}
{/snippet}

{#if meeting}
  <MeetDialog
    {system}
    {session}
    {locale}
    {oracle}
    {place}
    question={waiting?.meet && asked ? (localize(asked.name, locale, 'en') ?? '') : ''}
    onmeet={(character) => onstep({ type: 'met', character })}
    onclose={() => (meeting = false)}
  />
{/if}

{#if thrown}
  {@const now = thrown}
  <DiceThrow
    rolls={[now.rolled]}
    title={now.title}
    why={now.why}
    against={now.against}
    {locale}
    tells
    {outcome}
    onuse={(total) => {
      thrown = { ...now, from: session.nextEntry }
      // Dice of a pack's own are given one by one: their faces' marks count.
      onstep(
        hasOwnDice(now.rolled)
          ? { type: 'rolled', id: now.id, dice: diceGiven(now.rolled).dice }
          : { type: 'rolled', id: now.id, total },
      )
    }}
    onclose={() => (thrown = undefined)}
  />
{/if}
<div class="trip" bind:this={tripEl}>
  {#if status}
    <TripStatus
      {system}
      {session}
      {startDay}
      {locale}
      {hexLabel}
      {destinationHint}
      {arrivedHint}
      {scene}
    />
  {/if}

  <!-- The party at a glance and what it can do stay in sight while the tabs below scroll. -->
  <div class="do">
    <!-- The party at a glance (a fight's panel has everyone as a card already). -->
    {#if !fight}<PartyGlance {system} {session} {locale} />{/if}
    <!-- What happens now: in the host's moment card over its view, or here. In a fight, the
         stage tells it. -->
    {#if !fight && card && happening}
      {#key momentSlot.el}
        <div class="moment-card" use:portal={momentSlot.el!}>{@render now()}</div>
      {/key}
    {:else if !fight && !card}
      {@render now()}
    {/if}
    {@render here?.()}
    <!-- A fight in turns: a stage over everything while it lasts (docs/fight-stage.md). -->
    {#if fight && stageAway}
      <div class="fight-away">
        <span>{t('fight.away', { round: fight.round })}</span>
        <button class="primary" onclick={() => (stageAway = false)}>{t('fight.back')}</button>
      </div>
    {/if}
    {#if fight || (over && told?.ended)}
      <div class="stage" use:portal hidden={stageAway} role="dialog" aria-modal="true">
        <FightPanel
          round={fight?.round ?? told?.ended?.rounds ?? 0}
          fighters={fight?.fighters ?? []}
          choosing={fight?.choosing ?? false}
          next={fight?.next}
          {locale}
          held={travel.pendingChecks.length
            ? t('blocked.pending')
            : waiting || session.asking?.length
              ? t('blocked.held')
              : ''}
          onend={endFight}
          sheetOf={(c) => sheets[c.sheet]}
          changes={fightChanges}
          {targets}
          turns={told?.turns}
          roster={told?.roster}
          characterOf={(id) => participant(session, id)}
          iconOf={(id) => faceIcon(templates, participant(session, id))}
          catalogues={system.items}
          kindOf={(id) => {
            const of = participant(session, id)?.template?.id
            return of ? kinds.find((k) => k.id === of) : undefined
          }}
          partyName={session.party?.name ||
            (system.partySheet && sheetText(system.partySheet.def.name, locale))}
          partyBanner={session.party?.picture}
          opening={told?.opening}
          ended={fight ? undefined : told?.ended}
          onclose={() => {
            over = undefined
            // The closing card told the step that ended it: it isn't told again up front.
            const beat = beatsSeen.showing(session)
            if (beat) beatsSeen.putAway(session, beat.entries[0]!)
          }}
          ontarget={(id) => waiting && onstep(chooseOne(waiting, id))}
          chosen={several && targets.length ? (waiting?.chosen ?? []) : undefined}
          {howMany}
          onchosen={waiting && enoughChosen(waiting) ? () => onstep({ type: 'resume' }) : undefined}
          onnext={() => onstep({ type: 'encounter', what: 'next' })}
          {cardActions}
          onact={(id, foe) => {
            const given = withOf(id)
            onstep({ type: 'action', id, with: { ...given, [foeParam(id)!]: foe } })
          }}
          asking={targets.length && waiting
            ? t(several ? 'fight.askingSeveral' : 'fight.asking', {
                question: entryText(
                  {
                    id: '',
                    at: '',
                    time: waiting.time,
                    source: 'travel',
                    code: 'HELD',
                    data: { waiting },
                  },
                  context,
                ),
              })
            : ''}
          asks={tripAsks}
          onhide={() => (stageAway = true)}
          turnless={!!fight?.turnless}
          scene={stageScene !== undefined ? sceneNameOf(system, stageScene, locale) : undefined}
          {positionOf}
          positions={stageRules?.position?.map((p) => p.condition) ?? []}
          {gearOf}
          tracks={fightTracks}
          trackMain={stageRules?.tracks?.main ?? ''}
          trackGlance={stageRules?.tracks?.glance ?? []}
          ontrack={(id, key) => {
            const given = withOf(id)
            onstep({ type: 'action', id, with: { ...given, [trackParam(id)!]: key } })
          }}
        >
          {#snippet roll()}
            <!-- A roll of the player's waits here, in the fight, not apart. -->
            {#each travel.pendingChecks as check (check.id)}
              {@const yours = session.yours?.find((y) => y.id === check.id)}
              {#if yours}{@render yourRoll(check.id, check.event, yours)}{/if}
            {/each}
            {#each stepRolls as yours (yours.id)}{@render yourRoll(yours.id, '', yours)}{/each}
          {/snippet}
          {#snippet turnBar()}
            {#each barActions as id (id)}{@render actionButton(id)}{/each}
            {#if otherMoves.length}
              <!-- No turns: anything else a move of yours is, folded. -->
              <details class="all-moves">
                <summary use:tooltip={t('fight.allMovesTip')}>⋯ {t('fight.allMoves')}</summary>
                <div class="all-moves-list">
                  {#each otherMoves as id (id)}{@render actionButton(id)}{/each}
                </div>
              </details>
            {/if}
          {/snippet}
          {#snippet after()}
            {#if followers.length}
              <div class="followers">
                {#each followers as id (id)}{@render actionButton(id)}{/each}
              </div>
            {/if}
            {@render rollAgain()}
          {/snippet}
          {#snippet tools()}
            {#if meets}
              <!-- Someone joins the fight, or is whom it asks for (`meet:`). -->
              <button
                class="meet"
                use:tooltip={t('meet.someoneNewTip')}
                onclick={() => (meeting = true)}>{t('meet.someoneNew')}</button
              >
            {/if}
            <span class="fight-rolls">{@render rollWayChoice()}</span>
            {@render undo()}
          {/snippet}
        </FightPanel>
      </div>
    {/if}

    <!-- What you can do: its head has the way of moving and Undo, small. -->
    <div class="act-head" hidden={!!fight}>
      <p class="overline">{t('actionsHead')}</p>
      <div class="tools">
        <div class="mode" hidden={scene}>
          <span
            >{t(
              'travelMode',
            )}{#if localize(system.rules.modes[travel.mode]?.description, locale, 'en')}<InfoTip
                markdown={localize(system.rules.modes[travel.mode]?.description, locale, 'en')}
              />{/if}</span
          >
          <!-- A way that can't be chosen now stays in the list, greyed, saying why. -->
          <Select
            label={t('travelMode')}
            value={travel.mode}
            options={Object.keys(system.rules.modes).map((mode) => {
              const because = mode === travel.mode ? '' : why(blocked[`mode.${mode}`])
              return {
                value: mode,
                label: `${modeName(mode)} (${speedOf(mode)})`,
                ...(because && { unavailable: markdownText(because) }),
              }
            })}
            onchange={(mode) => onedit((s) => ({ ...s, travel: { ...s.travel, mode } }))}
          />
        </div>
        {#if !fight}{@render undo(true)}{/if}
      </div>
    </div>
    <!-- Nothing goes on while a share waits for who gives it, or an item for room. -->
    <!-- In a fight what's done is in its panel (on the foes' cards and its turn's bar). -->
    <div class="actions" class:held inert={held} hidden={!!fight}>
      {#if goingOn && !waiting && !session.encounter && !scene}
        <button
          class="primary"
          use:tooltip={tipWith(t('tips.goOn', { action: actionName(goingOn) }), 'travel')}
          disabled={!!blocked.travel}
          onclick={() => onstep({ type: 'travel' })}>{t('goOn')}</button
        >
      {/if}
      {#if stuck && !held && stuckAt === -1}<p class="stuck">{stuck}</p>{/if}
      {#each groups as row, i (row.group ?? `loose-${i}`)}
        <!-- A group the system declares, under its name; the rest on lines of their own. -->
        {#if row.group}
          {@const def = system.rules.groups?.[row.group]}
          <p class="overline group">
            {localize(def?.name, locale, 'en') ??
              row.group.replaceAll('-', ' ')}{#if localize(def?.description, locale, 'en')}<InfoTip
                markdown={localize(def?.description, locale, 'en')}
              />{/if}
          </p>
        {:else if i > 0}
          <span class="break"></span>
        {/if}
        {#each row.ids as id (id)}{@render actionButton(id)}{/each}
        {#if stuck && !held && stuckAt === i}<p class="stuck">{stuck}</p>{/if}
      {/each}
      <!-- What the host adds goes on a line of its own after a group. -->
      {#if groups.at(-1)?.group}<span class="break"></span>{/if}
      {#if canFight}
        <button
          use:tooltip={t('fight.startTip')}
          onclick={() => onstep({ type: 'encounter', what: 'start' })}>{t('fight.start')}</button
        >
      {/if}
      {#if onward && !session.encounter && !scene}
        <button
          use:tooltip={travel.pendingChecks.length || waiting
            ? tipWith(
                t('tips.waitOnward', { action: actionName(onwardAction ?? onward.do) }),
                'travel',
              )
            : t('tips.waitOnward', { action: actionName(onwardAction ?? onward.do) })}
          disabled={travel.pendingChecks.length > 0 || !!waiting}
          onclick={() => onstep({ type: 'waitForMarch' })}>{t('waitOnward')}</button
        >
      {/if}
    </div>
    {#if stuck && !held && stuckAt === groups.length}<p class="stuck">
        {stuck}
      </p>{/if}
  </div>

  {#snippet moments(days: { day: number; beats: BeatTold[] }[], empty: string)}
    <ol class="journal" aria-live="polite">
      {#each days as group (group.day)}
        <li class="day">{t('journalDay', { day: group.day })}</li>
        {#each group.beats as told (told.id)}
          <li class="moment">
            <BeatView
              {told}
              {locale}
              clock={entryClock(told.first, calendar)}
              foldable
              latest={latest.has(told.id)}
              bind:folded={
                () => !(unfolded[told.id] ?? (told.id === newest || latest.has(told.id))),
                (folded) => (unfolded = { ...unfolded, [told.id]: !folded })
              }
            />
          </li>
        {/each}
      {:else}
        <li class="help">{empty}</li>
      {/each}
    </ol>
  {/snippet}

  <!-- The rest, a tab at a time (the one chosen is remembered per viewer); what waits for
       Continue and the buttons above are always there. -->
  <Tabs
    {locale}
    tabs={tabs.map((id) => ({
      id,
      label: tabName(id),
      // What the last step wrote, counted while another tab is shown.
      ...(id === 'journal' && { count: tab !== 'journal' ? latest.size : 0 }),
      ...(id === 'here' && { count: hereCount }),
    }))}
    value={tab}
    label={t('tabs.label')}
    prefix="trip"
    onchange={(id) => tripTab.choose(id)}
  />
  <div class="tabpanel" id="trip-panel" role="tabpanel" aria-labelledby="trip-tab-{tab}">
    {#if tab === 'party'}
      <!-- One place for the party: its sheet and its stats, each saying where it comes
           from; then its characters, each under a plain heading. -->
      {#if stats.length || (system.partySheet && session.party)}
        <Section
          title={t('partySheet.title')}
          help={system.partySheet && session.party
            ? t('partySheet.help')
            : t('partySheet.plainHelp')}
        >
          {#if system.partySheet && session.party}
            <SheetOrigin sheet={system.partySheet} {system} {locale} where={systemWhere} />
            {#if place}
              <PartyRoster
                system={{ ...system, partySheet: system.partySheet }}
                {session}
                {locale}
                {place}
                {onedit}
              />
            {/if}
            <!-- Asked for from the party at a glance: scrolled to. -->
            <div use:revealed={PARTY_ID}></div>
            <CharacterCard
              sheet={system.partySheet.def}
              character={session.party}
              catalogues={system.items}
              {locale}
              names={blockName}
              path="party"
              time={session.travel.time}
              named={false}
              banner={session.party.name
                ? t('partySheet.namedBanner', { name: session.party.name })
                : t('partySheet.banner')}
              onchange={editParty}
            />
          {/if}
          {#if stats.length}
            <!-- Folded to a line: read now and then, not while playing. -->
            <details class="stats">
              <summary class="subhead">
                {t('section.statsWhere')}<InfoTip markdown={t('partySheet.statsHelp')} />
              </summary>
              {#each stats as [key, stat] (key)}
                {@const source = statSource(
                  stat.from,
                  system,
                  session.members,
                  session.rolls,
                  locale,
                  t,
                )}
                <label class="field stat">
                  <span
                    >{statText(stat.name, key)}<InfoTip
                      markdown={[
                        statText(stat.description, ''),
                        fromMembers(stat) && t('members.fromMembers'),
                        readAs(key, `party.stats.${key}`),
                        usedHelp({ kind: 'stat', id: key }),
                      ]
                        .filter(Boolean)
                        .join('\n\n')}
                    /></span
                  >
                  <input
                    type="number"
                    value={session.stats[key] ?? stat.default ?? 0}
                    disabled={fromMembers(stat)}
                    onchange={(e) => {
                      const value = Number(e.currentTarget.value) || 0
                      onedit((s) => ({ ...s, stats: { ...s.stats, [key]: value } }))
                    }}
                  />
                  {#if source}<span class="source">{source}</span>{/if}
                </label>
              {/each}
            </details>
          {/if}
        </Section>
      {/if}

      {#if system.sheet}
        <PartyMembers
          {oracle}
          rolls={choosesWho ? rollsChoice : undefined}
          system={{ ...system, sheet: system.sheet }}
          {session}
          {locale}
          names={blockName}
          targets={relationTargets}
          {place}
          {systemWhere}
          {uses}
          {nameOf}
          usable={(who, item) => {
            const because = useUnavailable({ system, world, facts }, session, who, item.key)
            return because === undefined ? undefined : because ? why(because) || ' ' : ''
          }}
          onuse={(who, item) => onstep({ type: 'use', who, item: item.key })}
          {onedit}
        />
      {/if}
    {:else if tab === 'here'}
      <!-- Who is here and this place's sheet: setting a scene is one click away. -->
      {#if system.bestiary?.length || session.present?.length}
        <PresentHere
          {system}
          {session}
          {locale}
          names={blockName}
          placeName={hexLabel}
          {place}
          {onedit}
        />
      {/if}
      <!-- A scene stands on no map. -->
      {#if system.mapSheet && session.map && !scene}
        <Section
          title={sheetText(system.mapSheet.def.name, locale) || t('mapSheet.title')}
          help={t('mapSheet.help')}
        >
          <SheetOrigin sheet={system.mapSheet} {system} {locale} where={systemWhere} />
          <CharacterCard
            sheet={system.mapSheet.def}
            character={session.map}
            catalogues={system.items}
            {locale}
            names={blockName}
            path="map"
            time={session.travel.time}
            named={false}
            onchange={editMap}
          />
        </Section>
      {/if}
      {#if system.placeSheet && placeSheet && !scene}
        <Section
          title={sheetText(system.placeSheet.def.name, locale) || t('placeSheet.title')}
          help={t('placeSheet.help')}
        >
          <SheetOrigin sheet={system.placeSheet} {system} {locale} where={systemWhere} />
          <CharacterCard
            sheet={system.placeSheet.def}
            character={placeSheet}
            catalogues={system.items}
            {locale}
            names={blockName}
            path="place"
            time={session.travel.time}
            named={false}
            onchange={editPlace}
          />
        </Section>
      {/if}
    {:else if tab === 'journal'}
      <!-- Its tools in one line (search, how much, export), what it's about under them. -->
      <div class="filter">
        <input
          class="search"
          type="search"
          placeholder={t('filter.search')}
          aria-label={t('filter.search')}
          bind:value={journalFilter.search}
        />
        <div class="level">
          <span>{t('filter.level')}<InfoTip markdown={t('filter.levelHelp')} /></span>
          <Select
            label={t('filter.level')}
            value={journalFilter.level}
            options={JOURNAL_LEVELS.map((level) => ({
              value: level,
              label: t(`filter.levels.${level}`),
            }))}
            onchange={(v) => journalFilter.setLevel(v as (typeof JOURNAL_LEVELS)[number])}
          />
        </div>
        <button
          class="export"
          aria-label={t('exportJournal')}
          use:tooltip={`${t('exportJournal')}: ${t('tips.exportJournal')}`}
          disabled={!filtered.length}
          onclick={exportJournal}>⤓</button
        >
        {#if topics.length > 1}
          <div class="topics" role="group" aria-label={t('filter.topicsLabel')}>
            {#each topics as topic (topic)}
              <label>
                <input
                  type="checkbox"
                  checked={!journalFilter.hidden.includes(topic)}
                  onchange={() => journalFilter.toggle(topic)}
                />
                {t(`filter.topics.${topic}`)}
              </label>
            {/each}
          </div>
        {/if}
      </div>
      {#if session.lastStep !== undefined && !latest.size}
        <p class="help">{t('lastStep.nothing')}</p>
      {/if}
      {@render moments(journalDays, session.journal.length ? t('filter.none') : t('emptyJournal'))}
    {:else if tab === 'options'}
      {@render options?.()}
      {#if !scene}
        <div class="way">
          <span>{t('pace.label')}<InfoTip markdown={t('pace.help')} /></span>
          <Select
            label={t('pace.label')}
            value={pacing.pace}
            options={PACES.map((pace) => ({ value: pace, label: t(`pace.${pace}`) }))}
            onchange={(v) => pacing.setPace(v as (typeof PACES)[number])}
          />
        </div>
      {/if}
      {@render rollWayChoice()}
      <!-- How much stops for the player: the trip's skipping pauses and this browser's
           stopping at every important moment, as one choice. -->
      <div class="way">
        <span>{t('stops.label')}<InfoTip markdown={t('stops.help')} /></span>
        <Select
          label={t('stops.label')}
          value={stopsOf(session)}
          options={STOPS.map((stops) => ({ value: stops, label: t(`stops.${stops}`) }))}
          onchange={(v) => {
            const stops = v as Stops
            beatsSeen.setStop(stops === 'every')
            onedit((s) => {
              const next = { ...s }
              if (stops === 'needs') next.skipPauses = true
              else delete next.skipPauses
              return next
            })
          }}
        />
      </div>
      {#if system.encounter || system.scenes}
        <label class="check skip"
          ><input
            type="checkbox"
            checked={!!session.foesAtOnce}
            onchange={(e) => {
              const on = e.currentTarget.checked
              onedit((s) => {
                const next = { ...s }
                if (on) next.foesAtOnce = true
                else delete next.foesAtOnce
                return next
              })
            }}
          /><span>{t('foesAtOnce')}<InfoTip text={t('foesAtOnceHelp')} /></span></label
        >
      {/if}
      {#if onshare && system.sheet?.def.items && (session.members?.length ?? 0) > 1}
        <label class="check skip"
          ><input
            type="checkbox"
            checked={!!session.askShare}
            onchange={(e) => {
              const on = e.currentTarget.checked
              onedit((s) => {
                const next = { ...s }
                if (on) next.askShare = true
                else delete next.askShare
                return next
              })
            }}
          /><span>{t('share.ask')}<InfoTip text={t('share.help')} /></span></label
        >
      {/if}
    {:else}
      <div class="lines totals">
        <span>{totals.line}<InfoTip markdown={t('tips.totals')} /></span>
        <span>{t('totals.checks', { count: totals.checks })}</span>
        {#if totals.taken}<span>{t('totals.taken', { list: totals.taken })}</span>{/if}
        {#if totals.spent}<span>{t('totals.spent', { list: totals.spent })}</span>{/if}
        {#if totals.gained}<span>{t('totals.gained', { list: totals.gained })}</span>{/if}
      </div>
    {/if}
  </div>
</div>

<style>
  /* What the trip waits for, just asked to be shown: it flashes once. */
  .trip :global(.attention),
  .stage :global(.attention) {
    animation: attention 1.2s ease-out;
  }

  @keyframes attention {
    0%,
    40% {
      box-shadow: 0 0 0 4px var(--accent);
    }

    100% {
      box-shadow: 0 0 0 0 transparent;
    }
  }

  /* The fight's stage: over everything (the dice table above it), what's behind dimmed. */
  .stage {
    position: fixed;
    inset: 0;
    z-index: 40;
    display: flex;
    padding: 24px;
    background: color-mix(in srgb, var(--bg) 55%, transparent);
    backdrop-filter: blur(2px);
  }

  .stage > :global(.fight) {
    flex: 1;
    max-width: 1400px;
    margin: 0 auto;
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 10px;
    box-shadow: 0 8px 40px rgb(0 0 0 / 35%);
  }

  @media (max-width: 700px) {
    .stage {
      padding: 0;
    }

    .stage > :global(.fight) {
      border-radius: 0;
    }
  }

  /* The stage put aside: the way back to it, where the fight was. */
  .fight-away {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    padding: 8px 10px;
    font-size: 13px;
    border: 2px solid var(--accent);
    border-radius: 6px;
  }

  .fight-away button {
    padding: 4px 10px;
    color: var(--bg);
    background: var(--accent);
    border: 1px solid var(--accent);
    border-radius: 6px;
    cursor: pointer;
  }

  .rolls {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 10px;
    align-items: center;
    font-size: 13px;
  }

  /* Waiting for who rolls: the line above, the choice and Continue under it. */
  .pending.asks > span {
    flex: 1 1 100%;
  }

  .pending .who {
    flex: 1;
  }

  /* What a choice costs, beside its name: quieter. */
  .pending button .detail {
    margin-left: 6px;
    color: var(--text-muted);
    font-size: 12px;
  }

  .pending button.primary .detail {
    color: inherit;
    opacity: 0.8;
  }

  .pending .several {
    display: flex;
    flex: 1 1 100%;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
  }

  .rolls .who {
    width: auto;
    flex: 1;
  }

  /* Ask at every roll: a line of its own, under who rolls. */
  .rolls .check {
    flex: 1 1 100%;
    display: flex;
    gap: 4px;
    align-items: center;
  }

  /* Who gives: a line of its own, under the buttons. */
  .givers {
    display: flex;
    flex: 1 1 100%;
    flex-wrap: wrap;
    gap: 4px 12px;
  }

  .givers label {
    display: flex;
    gap: 4px;
    align-items: center;
    color: var(--text);
  }

  .givers input {
    width: 4em;
  }

  .wrong {
    color: var(--danger);
  }

  .actions.held {
    opacity: 0.5;
  }

  .skip {
    display: flex;
    gap: 4px;
    align-items: center;
    font-size: 0.9em;
  }

  /* A march being told: what's left of it, at once. */
  .telling {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
  }

  .telling .hint {
    margin: 0;
  }

  /* What happens now, as a card over the host's view (its place is the host's). */
  .moment-card {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: min(640px, 100%);
    max-height: 55vh;
    padding: 14px 18px;
    overflow-y: auto;
    pointer-events: auto;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 12px;
    box-shadow: 0 12px 30px rgb(0 0 0 / 55%);
  }

  .moment-card .telling {
    font-size: 15px;
  }

  /* Who rolls the trip's dice: its name, then its choice. */
  /* Not chosen yet: it stands out until it is. */
  .way.unset {
    font-weight: 600;
    color: var(--accent);
  }

  .way {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 8px;
    align-items: center;
    font-size: 0.9em;
  }

  /* The way of travelling: its name and its choice, on one line. */
  /* The actions' head: their name, then the way of moving and Undo, small, at its right. */
  /* Narrow, the way of moving and Undo go under the heading, never cutting it. */
  .act-head {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 6px;
    align-items: center;
    min-width: 0;
  }

  .act-head[hidden],
  .act-head .mode[hidden] {
    display: none;
  }

  .act-head .overline {
    flex: 1 0 auto;
    margin: 0;
    white-space: nowrap;
  }

  /* The way of moving and Undo, together at the right (under the heading when narrow). */
  .act-head .tools {
    display: flex;
    gap: 6px;
    align-items: center;
    margin-left: auto;
  }

  .act-head .mode {
    display: flex;
    gap: 6px;
    align-items: center;
    min-width: 0;
    font-size: 12px;
    color: var(--text-muted);
  }

  .act-head .mode :global(.toggle) {
    font-size: 12px;
  }

  .tabpanel {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  /* The journal's filter, above its lines: what to show and Export on one line. */
  .filter {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 10px;
    align-items: center;
    font-size: 12px;
  }

  .filter .level {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  .export {
    padding: 2px 8px;
    font-size: 14px;
    color: var(--text-muted);
    cursor: pointer;
    background: none;
    border: 1px solid var(--panel-border);
    border-radius: 6px;
  }

  .export:hover:not(:disabled) {
    color: var(--accent);
  }

  .export:disabled {
    cursor: default;
    opacity: 0.4;
  }

  .topics {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 10px;
    width: 100%;
  }

  .topics label {
    display: flex;
    gap: 4px;
    align-items: center;
    color: var(--text-muted);
  }

  .filter .search {
    flex: 1 1 120px;
    min-width: 0;
  }

  .trip {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  /* Pinned to the top of what scrolls; a tall one (checks waiting) scrolls by itself. */
  .do {
    position: sticky;
    /* The host's padding above what scrolls, or what scrolls would show through it. */
    top: calc(-1 * var(--trip-pin-room, 0px));
    z-index: 1;
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-height: 60vh;
    padding: 8px 0;
    overflow-y: auto;
    background: var(--trip-pin-bg, var(--panel));
    border-bottom: 1px solid var(--panel-border);
  }

  /* A sheet under the map is too short to pin anything. */
  @media (max-width: 760px) {
    .do {
      position: static;
      max-height: none;
    }
  }

  .stuck {
    flex-basis: 100%;
    margin: 0;
    font-size: 12px;
    color: var(--text-muted);
  }

  /* The party’s stats under its sheet, each with where it comes from: folded to a line. */
  .stats {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 8px;
  }

  .stats > summary {
    cursor: pointer;
  }

  .stat .source {
    font-size: 12px;
    color: var(--text-muted);
  }

  /* A row each: its name, its number, where it comes from. */
  .stats .stat {
    display: grid;
    grid-template-columns: minmax(90px, 32%) 64px 1fr;
    align-items: center;
    gap: 8px;
  }

  input[type='number'] {
    width: 100%;
    min-width: 0;
  }

  /* Made of the characters' values: shown, not edited here. */
  input[type='number']:disabled {
    opacity: 0.6;
  }

  .totals {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 12px;
    color: var(--text-muted);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .actions button,
  .pending button {
    padding: 5px 8px;
    font-size: 12px;
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }

  /* A group of buttons starts a line of its own, under its name. */
  .actions .group {
    flex-basis: 100%;
    margin: 4px 0 0;
  }

  .actions .group:first-child {
    margin-top: 0;
  }

  .actions .break {
    flex-basis: 100%;
    height: 0;
  }

  .actions .primary:not(:disabled) {
    font-weight: 600;
    color: var(--panel);
    background: var(--accent);
    border-color: var(--accent);
  }

  .actions button:disabled {
    opacity: 0.4;
    cursor: default;
  }

  /* The theme's primary writes in the page's colour, for its filled look: unfilled while it
     can't be pressed, it keeps the text's, or its words vanish. */
  .actions .primary:disabled {
    color: var(--text);
  }

  /* What may follow the turn just played, beside it on the fight's stage. */
  .followers {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    justify-content: center;
  }

  /* A fight with no turns: everything else a move is, folded under the fight's own. */
  .all-moves {
    flex-basis: 100%;
    text-align: center;
  }

  .all-moves summary {
    display: inline-block;
    padding: 4px 12px;
    color: var(--text-muted);
    cursor: pointer;
    border: 1px solid var(--panel-border);
    border-radius: 6px;
  }

  .all-moves-list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    justify-content: center;
    max-height: 40vh;
    margin-top: 8px;
    overflow: auto;
  }

  /* An action and the choices of its parameters, as one control: March · to the destination. */
  .take {
    display: inline-flex;
  }

  .take.joined button {
    border-top-right-radius: 0;
    border-bottom-right-radius: 0;
  }

  /* An action's choices joined to its button, as one piece. */
  .take :global(.select) {
    display: flex;
  }

  .take :global(.select .toggle) {
    max-width: 10em;
    height: 100%;
    padding: 0 6px;
    font-size: 12px;
    border-left: none;
    border-radius: 0;
  }

  .take :global(.select:last-child .toggle) {
    border-top-right-radius: 6px;
    border-bottom-right-radius: 6px;
  }

  .pending {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 6px 8px;
    color: var(--accent);
    border: 1px dashed var(--accent);
    border-radius: 6px;
  }

  .journal {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .journal li {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 8px;
    color: var(--text);
    font-size: 12px;
  }

  .journal li.moment {
    display: block;
  }

  .journal li.day {
    display: block;
    margin-top: 4px;
    padding-bottom: 2px;
    font-weight: 600;
    color: var(--accent);
    border-bottom: 1px solid var(--panel-border);
  }

  .help {
    margin: 0;
    font-size: 12px;
    color: var(--text-muted);
  }

  /* Someone new, on the fight's stage: as the stage's other buttons at its top. */
  .meet {
    padding: 4px 10px;
    font-size: 12px;
    color: var(--text);
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }
</style>
