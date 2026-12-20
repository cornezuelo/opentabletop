<script lang="ts">
  import { tick, type Snippet } from 'svelte'
  import type { Catalogue, CharacterState, Sheet } from '@open-tabletop/character-engine'
  import type { Fighter } from '@open-tabletop/session'
  import {
    CharacterCard,
    CharacterGlance,
    characterPicture,
    Face,
    ItemGlance,
  } from '@open-tabletop/character-ui'
  import { DiceTray, InfoTip, Markdown, Picture, StyledText, tooltip } from '@open-tabletop/ui-kit'
  import { translator } from './i18n'
  import {
    besideEnd,
    type CardAction,
    type FightEnd,
    type FightSeat,
    type FightTurn,
    type TrackCard,
    type TurnRoll,
  } from './turns'

  /**
   * A fight in turns as a stage (docs/fight-stage.md, docs/fight-look.md), as any host shows it
   * (session's `encounterView`), filling whatever holds it: on top the round and whose turn,
   * and the round's order as a strip of faces; the foes' band across the table, the party's
   * near the player, the turn between them; the whole fight's log in a column at the right.
   *
   * A side is a colour (the party's the accent, the foes' the danger tone) and a place.
   * Everyone is a card that keeps its place and size to the fight's end (`roster`: one who
   * went stays where they were, dimmed, with how they went). Three marks and no more: who
   * acts (lifted, ringed in their side's colour), who is aimed at (a dashed ring) and who was
   * just changed (the card shakes, the change large on it); who has acted is a check, never a
   * faded card.
   *
   * On a turn of the party's, its choices are one bar under the turn: what's done to a foe
   * (`cardActions`) is armed there and aimed at a foe's card, which is the button (armed
   * already when there's only one, so a blow is one click), the rest are the host's buttons
   * (`turnBar`); when a step still asks whom (`asking`), the cards that can be chosen are
   * what's clicked (`targets`, `ontarget`).
   *
   * Each turn is told in one piece (`turns`, docs/fight-turn.md): in the centre the one being
   * played or just played, who did what to whom, its dice with what they're for (and what a
   * short table could give, the row it fell on lit), then what it left, large, the rest
   * folded; while it waits for a roll of the player's, that roll in its place (`roll`), never
   * a word of what it hasn't done yet. Once over (`ended`), its closing card takes the centre
   * until **Continue**, the cards still on the table as the fight left them.
   *
   * Anyone's whole sheet is a click away and never in the way: a small button in a card's
   * corner shows it in the log's column (what they are, `kindOf`, over their values and
   * conditions, to read, not to change), until it's put away.
   */
  let {
    round,
    fighters,
    choosing,
    locale,
    held = '',
    sheetOf = () => undefined,
    changes = {},
    targets = [],
    turns = [],
    roster = [],
    characterOf = () => undefined,
    iconOf = () => undefined,
    kindOf = () => undefined,
    catalogues = [],
    partyName = '',
    partyBanner,
    opening = [],
    ended,
    onclose,
    next,
    onnext,
    onend,
    ontarget,
    chosen,
    howMany = '',
    onchosen,
    cardActions = [],
    onact,
    turnBar,
    tools,
    roll,
    asking = '',
    asks,
    after,
    onhide,
    turnless = false,
    scene,
    positionOf = () => undefined,
    positions = [],
    gearOf = () => [],
    tracks = [],
    trackMain = '',
    trackGlance = [],
    ontrack,
  }: {
    round: number
    fighters: Fighter[]
    /** Whether it's a turn of the party's: the player chooses what that one does. */
    choosing: boolean
    locale: string
    /** Why it can't be ended now (the trip waits for the player), in words; '' if it can. */
    held?: string
    /** The sheet a character is of (its values drawn as it says). */
    sheetOf?: (c: CharacterState) => Sheet | undefined
    /** What the last step did to each one's main value, by id (`-2`). */
    changes?: Record<string, number>
    /** Those that can be chosen now (whom to strike), by id: their cards are buttons. */
    targets?: readonly string[]
    /** The fight's turns, oldest first, each told in one piece (`tellFight`). */
    turns?: readonly FightTurn[]
    /** Everyone the fight has told of (`tellFight`): who went keeps their card. */
    roster?: readonly FightSeat[]
    /** One still here by id, once the fight is over and `fighters` is empty: their card stays. */
    characterOf?: (id: string) => CharacterState | undefined
    /** One's token icon by id (a template's `token.icon`), drawn as their face; none: an initial. */
    iconOf?: (id: string) => string | undefined
    /** What one is, by id (a copy's template: its name and what it's like), shown over their sheet. */
    kindOf?: (id: string) => { name: string; description: string } | undefined
    /** The system's item catalogues: the items on a sheet shown by their names. */
    catalogues?: readonly { id: string; def: Catalogue }[]
    /** The party's name, over its band (_The Company_); '' for _The party_. */
    partyName?: string
    /** The party's banner (a library picture's id), above its side's name. */
    partyBanner?: string
    /** What started it, in words, before its first round. */
    opening?: readonly string[]
    /** How it ended, once it has: its closing card shows in place of the turn. */
    ended?: FightEnd
    /** The closing card put away. */
    onclose?: () => void
    /** A foe's turn done, the fight waiting for Next: who acts next (its id). */
    next?: string
    /** Goes on to the next turn. */
    onnext?: () => void
    /** One of `targets` chosen. */
    ontarget?: (id: string) => void
    /** Several of `targets` to choose: those chosen so far; absent, just one. */
    chosen?: readonly string[]
    /** How many to choose and how many are, in words (_Choose up to 3: 1 chosen_). */
    howMany?: string
    /** Goes on with those chosen (absent: not enough yet). */
    onchosen?: () => void
    /** Ends the fight by hand (absent: it can't be). */
    onend?: () => void
    /** What's done to a foe on a turn of the party's: armed in the turn's bar, aimed at a card. */
    cardActions?: readonly CardAction[]
    /** One of `cardActions` taken on a foe. */
    onact?: (action: string, foe: string) => void
    /** The turn's other choices (actions on no foe), the host's buttons. */
    turnBar?: Snippet
    /** Beside the title: the host's settings of the fight (who rolls). */
    tools?: Snippet
    /** A roll of the player's waiting, shown where the turn is (the host's card). */
    roll?: Snippet
    /** What a step asks while it waits for one of `targets` (_Strike: whom?_); '' for none. */
    asking?: string
    /** Whatever else the trip waits for meanwhile (a question, a share), in the centre. */
    asks?: Snippet
    /**
     * What may follow the action just taken (the host's buttons: actions that follow another),
     * offered beside the turn while the fight goes on, until the player does something else.
     */
    after?: Snippet
    /** Puts the stage away for a while, the trip (or map) behind it in sight. */
    onhide?: () => void
    /**
     * It goes in no turns (session's `turnless`): no round or order; whoever acts chooses
     * whenever nothing waits, what's done to a foe on the foe's own card.
     */
    turnless?: boolean
    /**
     * The name of the kind of scene it is when it isn't the system's fight (`scenes.<id>`: a
     * chase, a contest), said where a fight would be.
     */
    scene?: string
    /** Where one of the party stands (the system's `position`), by id: its name and tone. */
    positionOf?: (id: string) => { name: string; tone?: string } | undefined
    /** The conditions that are positions: said as one, never again among one's conditions. */
    positions?: readonly string[]
    /** What one carries, by name (a foe's weapon and armour), said on its card. */
    gearOf?: (id: string) => readonly string[]
    /**
     * The fight's tracks (an objective): each on the card of whom it's about, else a card of
     * its own among the foes', with what can be done on it.
     */
    tracks?: readonly TrackCard[]
    /** The field of a track's card drawn as its track (`progress`). */
    trackMain?: string
    /** Its fields said beside it (a rank). */
    trackGlance?: readonly string[]
    /** One of a track's actions taken on it. */
    ontrack?: (action: string, key: string) => void
  } = $props()
  /** The tracks about nobody here: cards of their own. */
  const loose = $derived(tracks.filter((tr) => tr.on === undefined))

  const t = translator(() => locale)
  const acting = $derived(fighters.find((f) => f.acting))
  /** One's name; the party played as a whole, nameless, is _the party_ (its side said already). */
  const nameOf = (f: { name: string }) => f.name || t('fight.theParty')
  /** Its end said on top: the fight's, or the scene's by its name. */
  const overText = $derived(scene ? t('fight.sceneOver', { name: scene }) : t('fight.over'))
  const wholeParty = (f: Fighter) => !f.name && f.side === 'party'
  /** The turn in the centre: the newest one with something done (taken, rolled or told). */
  const shown = $derived(turns.findLast((turn) => turn.stage !== 'choosing'))
  /** Whether the turn shown is still the one going on: read before Next, or waiting for a roll. */
  const reading = $derived(!!shown && (next !== undefined || shown.stage === 'rolling'))
  /**
   * Whose turn the header says: the one choosing; else the one shown while it's read or
   * waits for a roll (a foe's turn waiting for Next is still that foe's).
   */
  const whose = $derived(
    choosing && acting
      ? wholeParty(acting)
        ? t('fight.partyWhose')
        : t('fight.whose', { name: nameOf(acting) })
      : shown && reading
        ? shown.who
          ? t('fight.whose', { name: shown.who })
          : t('fight.partyWhose')
        : acting
          ? wholeParty(acting)
            ? t('fight.partyWhose')
            : t('fight.whose', { name: nameOf(acting) })
          : '',
  )
  /** Who acts, marked on the table: as the header says it. */
  const actorId = $derived(
    ended
      ? ''
      : choosing && acting
        ? acting.id
        : shown && reading
          ? shown.whoId
          : (acting?.id ?? ''),
  )
  /**
   * The last turn beside the closing card, without what the card says (_The pack leader
   * falls_ in both): the card tells the whole fight, the turn only what's its alone.
   */
  const lastTurn = $derived(ended && shown ? besideEnd(shown, ended) : shown)
  /** Who the turn going on is aimed at: marked until the next turn. */
  const aimedId = $derived(!ended && !choosing && shown && reading ? shown.onId : '')

  /** Someone at the table: a card that keeps its place to the fight's end. */
  interface Seat {
    id: string
    name: string
    side: 'party' | 'foes'
    done: boolean
    gone: boolean
    /** How they went, in few words. */
    went: string
    character?: CharacterState
  }
  /** The places at the table, in the order each was first seen: nobody moves up as one goes. */
  let places: string[] = []
  const seats = $derived.by<Seat[]>(() => {
    const known = new Set([...fighters.map((f) => f.id), ...roster.map((r) => r.id)])
    places = [
      ...places.filter((id) => known.has(id)),
      ...[...known].filter((id) => !places.includes(id)),
    ]
    return places.map((id) => {
      const live = fighters.find((f) => f.id === id)
      const told = roster.find((r) => r.id === id)
      // Out of the order while the fight goes on: gone. Once it's over, whoever was said to go.
      const gone = live ? live.gone : ended ? told?.went !== undefined : true
      const character = live?.character ?? (gone ? undefined : characterOf(id))
      return {
        id,
        name: nameOf({ name: live?.name ?? told?.name ?? '' }),
        side: live?.side ?? told?.side ?? 'foes',
        done: !!live?.done && !gone,
        gone,
        went: gone ? told?.went || t('fight.went') : '',
        ...(character && { character }),
      }
    })
  })

  /** The action on a foe chosen in the turn's bar. */
  let armedId = $state<string | undefined>()
  /** The one armed now: the one chosen, or the only one that can be taken. */
  const armed = $derived.by(() => {
    if (!choosing || asking || !onact) return undefined
    const open = cardActions.filter((a) => !a.disabled)
    // The only blow there is stands armed by itself; a free action is always asked for.
    const ending = open.filter((a) => !a.free)
    return open.find((a) => a.id === armedId) ?? (ending.length === 1 ? ending[0] : undefined)
  })
  /** Each one's icon, kept once seen: one who went keeps their face to the fight's end. */
  const icons: Record<string, string> = {}
  const faceOf = (id: string) => (icons[id] ??= iconOf(id) ?? '') || undefined
  /** Each one's portrait (theirs, else their template's), kept once seen as their icon is. */
  const pictures: Record<string, string> = {}
  const pictureOf = (id: string) =>
    (pictures[id] ??= characterPicture(characterOf(id)) ?? '') || undefined
  /** The one pointed at in the order: their card is marked. */
  let pointed = $state('')
  /** The one whose whole sheet is shown in the log's column, by id; '' for the log. */
  let looking = $state('')
  const lookedAt = $derived(seats.find((seat) => seat.id === looking && seat.character))

  /**
   * A click that missed: what can be clicked beckons for a moment, the cards that can be
   * aimed at (an action armed, or a question asked) or, with none armed among several, the
   * turn's choices.
   */
  let nudged = $state<'' | 'cards' | 'bar'>('')
  let nudging: ReturnType<typeof setTimeout> | undefined
  function nudge(what: 'cards' | 'bar') {
    clearTimeout(nudging)
    nudged = ''
    void tick().then(() => {
      nudged = what
      nudging = setTimeout(() => (nudged = ''), 1200)
    })
  }
  /** Whether a card can be clicked now: aimed at by the action armed, or chosen as asked. */
  const aiming = $derived(!!armed || (targets.length > 0 && !!ontarget))
  /** A click on the stage that hit no button: show what's to be clicked. */
  function missed(event: MouseEvent) {
    if (ended || (event.target as Element | null)?.closest('button, a, input, select, summary'))
      return
    if (aiming) nudge('cards')
    else if (choosing && onact && cardActions.some((a) => !a.disabled)) nudge('bar')
  }

  /** The log, kept scrolled to its newest moment as moments come. */
  let logEl = $state<HTMLOListElement | undefined>()
  $effect(() => {
    void turns.length
    void turns.at(-1)?.stage
    void tick().then(() => logEl?.scrollTo({ top: logEl.scrollHeight }))
  })
</script>

<!-- A turn with something done: who did what to whom, then its dice and what it left. -->
{#snippet told(turn: FightTurn, closing = false)}
  {#key turn.id}
    <div class="last" class:foes={turn.side === 'foes'} aria-live="polite">
      <p class="said">
        <!-- Said once: the system's own words often name who already. -->
        {#if turn.who && !turn.what.includes(turn.who)}<strong>{turn.who}</strong>{/if}
        <span>{turn.what}</span>{#if turn.on}<span class="on">→ {turn.on}</span>{/if}
      </p>
      {#if turn.stage === 'told'}
        {#each turn.rolls as r, i (i)}{@render rolled(r)}{/each}
        {#if turn.outcome.length}
          <ul class="outcome">
            {#each turn.outcome as line, i (i)}<li><StyledText text={line} /></li>{/each}
          </ul>
        {:else if !closing}
          <!-- Beside the closing card, what it left is said there. -->
          <p class="hint">{t('fight.noChange')}</p>
        {/if}
        {#if turn.more.length}
          <details class="more">
            <summary>{t('fight.more', { n: turn.more.length })}</summary>
            <ul>
              {#each turn.more as line, i (i)}<li>{line}</li>{/each}
            </ul>
          </details>
        {/if}
      {/if}
    </div>
  {/key}
{/snippet}

<!-- A roll of the turn: what it's for, its dice, and what a short table could give. -->
{#snippet rolled(r: TurnRoll)}
  <div class="rolled">
    <span class="overline">{r.label}</span>
    <DiceTray rolls={r.dice} {locale} large animate />
    {#if r.rows}
      <ol class="ladder" aria-label={t('yourRoll.ladder')}>
        {#each r.rows as row (row.key)}
          <li class:hit={row.key === r.hit}>
            <span class="range">{row.range}</span>
            <StyledText text={row.text} />
          </li>
        {/each}
      </ol>
    {/if}
  </div>
{/snippet}

<!-- One of the fight's tracks (an objective): its card at a glance, and what can be done on it. -->
{#snippet track(tr: TrackCard)}
  {@const open = choosing && !asking && ontrack ? tr.actions.filter((a) => !a.disabled) : []}
  <div class="track">
    <ItemGlance
      sheet={sheetOf(tr.holder)}
      character={tr.holder}
      item={tr.item}
      main={trackMain}
      glance={trackGlance}
      {catalogues}
      {locale}
      holder={tr.holderName}
    />
    {#if open.length}
      <div class="on-card">
        {#each open as a, i (a.id)}
          <button
            class:main={i === 0}
            use:tooltip={a.tip || ''}
            aria-label={t('fight.actOn', { action: a.name, name: tr.item.name ?? tr.key })}
            onclick={() => ontrack?.(a.id, tr.key)}>{a.name}</button
          >
        {/each}
      </div>
    {/if}
  </div>
{/snippet}

<!-- A side's band: its name, then everyone on it, each in the place they've had all along. -->
{#snippet band(side: 'party' | 'foes')}
  {#if seats.some((seat) => seat.side === side) || (side === 'foes' && loose.length)}
    <div class={`band ${side}`}>
      {#if side === 'party' && partyBanner}
        <span class="banner"
          ><Picture id={partyBanner} alt={partyName || t('fight.theParty')} /></span
        >
      {/if}
      <p class="overline">
        {side === 'foes' ? t('fight.foesBand') : partyName || t('fight.theParty')}
      </p>
      <ol class="order" aria-label={t(`fight.${side}Side`)}>
        {#each seats as seat (seat.id)}
          {#if seat.side === side}
            {@const target = !seat.gone && targets.includes(seat.id) && !!ontarget}
            {@const aim = !target && !seat.gone && !!armed?.foes.includes(seat.id)}
            <li
              class="fighter"
              class:acting={seat.id === actorId}
              class:aimed={seat.id === aimedId}
              class:hit={!!changes[seat.id]}
              class:gone={seat.gone}
              class:pointed={seat.id === pointed}
              class:can={target || aim}
              class:chosen={target && chosen?.includes(seat.id)}
              aria-current={seat.id === actorId ? 'step' : undefined}
            >
              {#snippet card()}
                <Face name={seat.name} icon={faceOf(seat.id)} picture={pictureOf(seat.id)} />
                <span class="who">
                  {#if seat.character}
                    <CharacterGlance
                      sheet={sheetOf(seat.character)}
                      character={seat.character}
                      {locale}
                      name={seat.name}
                      change={changes[seat.id] ?? 0}
                      gear={gearOf(seat.id)}
                      hide={turnless ? positions : []}
                    />
                  {:else}
                    <span class="name">{seat.name}</span>
                  {/if}
                  {#if seat.went}<span class="went">{seat.went}</span>{/if}
                  {#if turnless && seat.side === 'party' && !seat.gone}
                    {@const where = positionOf(seat.id)}
                    {#if where}<span class={`position small ${where.tone ?? ''}`}>{where.name}</span
                      >{/if}
                  {/if}
                </span>
                {#if seat.done}
                  <span class="check" use:tooltip={t('fight.acted')} aria-label={t('fight.acted')}
                    >✓</span
                  >
                {/if}
                {#if turnless && seat.side === 'foes' && !seat.gone && !target}
                  {@const kind = kindOf(seat.id)}
                  {@const mine =
                    choosing && !asking && onact
                      ? cardActions.filter((a) => a.foes.includes(seat.id) && !a.disabled)
                      : []}
                  {#if kind?.description}
                    <details class="notes span">
                      <summary>{kind.name !== seat.name ? kind.name : t('fight.notes')}</summary>
                      <Markdown text={kind.description} />
                    </details>
                  {/if}
                  {#each tracks.filter((tr) => tr.on === seat.id) as tr (tr.key)}
                    <!-- What the party fights for against this one: its track, on its card. -->
                    <div class="span">{@render track(tr)}</div>
                  {/each}
                  {#if mine.length}
                    <!-- No turns: what can be done to this foe now, on its card. -->
                    <div class="on-card span">
                      {#each mine as a, i (a.id)}
                        <button
                          class:main={i === 0}
                          use:tooltip={a.tip || ''}
                          aria-label={t('fight.actOn', { action: a.name, name: seat.name })}
                          onclick={() => onact?.(a.id, seat.id)}>{a.name}</button
                        >
                      {/each}
                    </div>
                  {/if}
                {/if}
              {/snippet}
              {#if seat.character}
                <!-- Beside the card, never inside it: the card may be the button that strikes. -->
                <button
                  class="look"
                  class:on={looking === seat.id}
                  aria-pressed={looking === seat.id}
                  aria-label={t('fight.sheet', { name: seat.name })}
                  use:tooltip={t('fight.sheet', { name: seat.name })}
                  onclick={() => (looking = looking === seat.id ? '' : seat.id)}>☰</button
                >
              {/if}
              {#if target}
                <button
                  class="pick"
                  aria-pressed={chosen?.includes(seat.id)}
                  aria-label={t('fight.choose', { name: seat.name })}
                  onclick={() => ontarget?.(seat.id)}>{@render card()}</button
                >
              {:else if aim && armed}
                <!-- The armed action, aimed: the card is the button. -->
                <button
                  class="pick"
                  aria-label={t('fight.actOn', { action: armed.name, name: seat.name })}
                  onclick={() => onact?.(armed.id, seat.id)}>{@render card()}</button
                >
              {:else}
                <div class="pick">{@render card()}</div>
              {/if}
            </li>
          {/if}
        {/each}
        {#if side === 'foes'}
          {#each loose as tr (tr.key)}
            <!-- A track about nobody here (escape, protect someone): a card of its own. -->
            <li class="fighter loose-track">
              <div class="pick">{@render track(tr)}</div>
            </li>
          {/each}
        {/if}
      </ol>
    </div>
  {/if}
{/snippet}

<!-- A click on the stage that missed only shows what's to be clicked; every choice is a button. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<section
  class="fight"
  class:turnless
  class:nudge-cards={nudged === 'cards'}
  class:nudge-bar={nudged === 'bar'}
  aria-label={turnless
    ? (scene ?? t('fight.titleNoTurns'))
    : scene
      ? t('fight.sceneRound', { name: scene, round })
      : t('fight.title', { round })}
  onclick={missed}
>
  <!-- One line on top: the round and whose turn; the fight's settings small at its end. -->
  <header>
    {#if turnless}
      {@const where = actorId ? positionOf(actorId) : undefined}
      {@const actor = fighters.find((f) => f.id === actorId)}
      <h3>
        {ended ? overText : (scene ?? t('fight.titleNoTurns'))}{#if !ended && actor && where}<span
            class={`position ${where.tone ?? ''}`}>{nameOf(actor)} · {where.name}</span
          >{/if}<InfoTip markdown={t('fight.helpNoTurns')} />
      </h3>
    {:else}
      <h3>
        {ended
          ? overText
          : scene
            ? t('fight.sceneRound', { name: scene, round })
            : t('fight.round', { round })}{#if whose && !ended}<span class="whose">· {whose}</span
          >{/if}<InfoTip markdown={t('fight.help')} />
      </h3>
    {/if}
    <div class="tools">
      {@render tools?.()}
      {#if onend && !ended}
        <button use:tooltip={held || t('fight.endTip')} disabled={!!held} onclick={onend}
          >{t('fight.end')}</button
        >
      {/if}
      {#if onhide}
        <button use:tooltip={t('fight.hideTip')} onclick={onhide}>{t('fight.hide')}</button>
      {/if}
    </div>
  </header>
  {#if fighters.length && !ended && !turnless}
    <!-- The round's order: who acts ringed, who has acted checked, who went struck. -->
    <ol class="strip" aria-label={t('fight.order')}>
      {#each fighters as f, i (`${f.id}|${i}`)}
        <li
          class={f.side}
          class:acting={f.id === actorId}
          class:done={f.done && !f.gone}
          class:gone={f.gone}
          use:tooltip={nameOf(f)}
          onpointerenter={() => (pointed = f.id)}
          onpointerleave={() => (pointed = '')}
        >
          <Face name={nameOf(f)} icon={faceOf(f.id)} picture={pictureOf(f.id)} />
          <span class="sr">{nameOf(f)}</span>
        </li>
      {/each}
    </ol>
  {/if}
  <div class="body">
    <div class="table">
      {@render band('foes')}
      <!-- The centre of the table: the turn, what's rolled and why, what it did. -->
      <div class="centre" class:ending={!!ended} class:alone={!shown}>
        {#if ended}
          <!-- Over: its last turn first (the blow that ended it is read here, not skipped),
               then how it ended, who went, what its end did. -->
          {#if lastTurn}{@render told(lastTurn, true)}{/if}
          <div class="closing" aria-live="polite">
            <h4>
              {ended.rounds
                ? scene
                  ? t('fight.sceneOverIn', { name: scene, rounds: ended.rounds })
                  : t('fight.overIn', { rounds: ended.rounds })
                : scene
                  ? t('fight.sceneOver', { name: scene })
                  : t('fight.overNoTurns')}
            </h4>
            {#if ended.gone.length}
              <ul class="outcome">
                {#each ended.gone as line, i (i)}<li><StyledText text={line} /></li>{/each}
              </ul>
            {/if}
            {#if ended.left.length}
              <p class="overline">{t('fight.leftTitle')}</p>
              <ul>
                {#each ended.left as line, i (i)}<li>{line}</li>{/each}
              </ul>
            {/if}
            {#if ended.lines.length}
              <p class="overline">{t('fight.endTitle')}</p>
              <ul>
                {#each ended.lines as line, i (i)}<li>{line}</li>{/each}
              </ul>
            {/if}
            {#if onclose}
              <button class="button primary" onclick={onclose}>{t('fight.close')}</button>
            {/if}
          </div>
        {:else}
          {#if shown}{@render told(shown)}{/if}
          {@render roll?.()}
          {@render asks?.()}
          {@render after?.()}
          {#if next !== undefined && onnext}
            {@const up = fighters.find((f) => f.id === next)}
            <div class="next">
              <button class="button primary" onclick={onnext}
                >{up ? t('fight.nextIs', { next: nameOf(up) }) : t('fight.next')}</button
              >
            </div>
          {:else if asking}
            <p class="turn asking"><StyledText text={asking} /></p>
            {#if chosen}
              <div class="next">
                <p class="hint aim">{howMany}</p>
                <button class="button primary" disabled={!onchosen} onclick={onchosen}
                  >{t('continue')}</button
                >
              </div>
            {/if}
          {:else if choosing && turnless}
            <!-- No turns: what to do now, the foes' own on their cards, the rest here. -->
            {@const actor = fighters.find((f) => f.id === actorId)}
            {#if !shown}
              <p class="turn">
                {actor && !wholeParty(actor)
                  ? t('fight.whatNow', { name: nameOf(actor) })
                  : t('fight.whatNowParty')}
              </p>
            {/if}
            {#if turnBar}
              <div class="bar">{@render turnBar()}</div>
            {/if}
          {:else if choosing}
            <!-- The turn's choices, each once: what's done to a foe is armed here and aimed
                 at a card; the rest are taken here. -->
            {#if cardActions.length || turnBar}
              <div class="bar">
                {#each onact ? cardActions : [] as a (a.id)}
                  <button
                    class="arm"
                    aria-pressed={armed?.id === a.id}
                    disabled={!!a.disabled}
                    use:tooltip={a.disabled || a.tip || ''}
                    onclick={() => (armedId = a.id)}
                    >{a.name}{#if a.free}&nbsp;<small use:tooltip={t('fight.freeTip')}
                        >· {t('fight.free')}</small
                      >{/if}</button
                  >
                {/each}
                {@render turnBar?.()}
              </div>
              {#if armed}
                <p class="hint aim">{t('fight.aimAt', { action: armed.name })}</p>
              {:else if onact && cardActions.filter((a) => !a.disabled).length > 1}
                <p class="hint aim">{t('fight.armFirst')}</p>
              {/if}
            {/if}
          {:else if acting && shown?.stage !== 'rolling'}
            <p class="turn">
              {wholeParty(acting)
                ? t('fight.partyTurnNow')
                : t('fight.theirTurn', { name: nameOf(acting) })}
            </p>
          {/if}
        {/if}
      </div>
      {@render band('party')}
    </div>
    <!-- The whole fight, every moment from its start, newest at the bottom, scrolling. -->
    <aside class="log-column">
      {#if lookedAt?.character}
        {@const kind = kindOf(lookedAt.id)}
        {@const sheet = sheetOf(lookedAt.character)}
        <!-- Someone's whole sheet, in the log's place until it's put away. -->
        <div class="sheet-head">
          <h4>{lookedAt.name}</h4>
          <button
            class="icon"
            aria-label={t('fight.sheetBack')}
            use:tooltip={t('fight.sheetBack')}
            onclick={() => (looking = '')}>×</button
          >
        </div>
        <div class="sheet">
          {#if kind && kind.name !== lookedAt.name}<p class="overline">{kind.name}</p>{/if}
          {#if kind?.description}<div class="hint"><Markdown text={kind.description} /></div>{/if}
          {#if sheet}
            <CharacterCard
              {sheet}
              character={lookedAt.character}
              {catalogues}
              {locale}
              disabled
              onchange={() => {}}
            />
          {/if}
        </div>
      {/if}
      <h4 class="overline" hidden={!!lookedAt}>{t('fight.log')}</h4>
      <ol class="log" aria-label={t('fight.log')} bind:this={logEl} hidden={!!lookedAt}>
        {#if opening.length}
          <li class="told">
            {#each opening as line, i (i)}<p class="rest">{line}</p>{/each}
          </li>
        {/if}
        {#each turns as turn, i (turn.id)}
          {#if !turnless && turn.round !== turns[i - 1]?.round}
            <li class="overline round">{t('fight.round', { round: turn.round })}</li>
          {/if}
          {#each turn.before as line, j (j)}<li class="told"><p class="rest">{line}</p></li>{/each}
          {#if turn.stage !== 'choosing'}
            <li class="told" class:foes={turn.side === 'foes'} class:now={turn.id === shown?.id}>
              <p class="line">
                {#if turn.who && !turn.what.includes(turn.who)}<strong>{turn.who}</strong>{/if}
                {turn.what}{#if turn.on}<span>&nbsp;→ {turn.on}</span>{/if}
              </p>
              {#each turn.rolls as r, j (j)}
                <!-- Its dice small, what they were for in their tooltip. -->
                <p class="dice" use:tooltip={r.label}><DiceTray rolls={r.dice} {locale} /></p>
              {/each}
              {#each turn.outcome as line, j (j)}<p class="left">
                  <StyledText text={line} />
                </p>{/each}
              {#if turn.more.length}
                <details class="more">
                  <summary>{t('fight.more', { n: turn.more.length })}</summary>
                  {#each turn.more as line, j (j)}<p class="rest">{line}</p>{/each}
                </details>
              {/if}
            </li>
          {/if}
        {/each}
        {#if ended}
          <li class="overline round">
            {ended.rounds ? t('fight.overIn', { rounds: ended.rounds }) : t('fight.overNoTurns')}
          </li>
          {#each ended.lines as line, i (i)}<li class="told"><p class="rest">{line}</p></li>{/each}
        {/if}
      </ol>
    </aside>
  </div>
</section>

<style>
  /* The stage fills what holds it: the line on top, the order, the table and the log. */
  .fight {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
    min-height: 0;
    padding: 12px 16px;
    container-type: inline-size;
  }

  /* A side is a colour: the party's the accent, the foes' the danger tone. */
  .party {
    --side: var(--accent);
  }

  .foes {
    --side: var(--danger);
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--panel-border);
  }

  h3 {
    margin: 0;
  }

  .whose {
    margin-left: 6px;
    color: var(--accent);
  }

  /* Where one stands (no turns): a pill in its tone, on top for whoever acts and on each card. */
  .position {
    display: inline-block;
    margin-left: 10px;
    padding: 2px 10px;
    font-size: 13px;
    font-weight: 600;
    vertical-align: middle;
    color: var(--text);
    border: 1px solid var(--panel-border);
    border-radius: 999px;
  }

  .position.small {
    align-self: flex-start;
    margin: 2px 0 0;
    padding: 0 8px;
    font-size: 11px;
  }

  .position.good {
    color: var(--good);
    border-color: var(--good);
  }

  .position.warning {
    color: var(--warning-text);
    border-color: var(--warning);
  }

  .position.danger {
    color: var(--danger-text);
    border-color: var(--danger);
  }

  .position.accent {
    color: var(--accent);
    border-color: var(--accent);
  }

  /* A fight's track (an objective), on a foe's card or a card of its own. */
  .track {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  /* Dashed: what's fought for, not someone. */
  .fighter.loose-track .pick {
    display: block;
    border-style: dashed;
    border-top-style: dashed;
  }

  /* No turns: what's under a foe's name, across its whole card. */
  .span {
    grid-column: 1 / -1;
  }

  .notes {
    font-size: 12px;
    color: var(--text-muted);
  }

  .notes :global(p) {
    margin: 4px 0;
  }

  .notes summary {
    cursor: pointer;
  }

  .on-card {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .on-card button {
    padding: 4px 10px;
    font-size: 13px;
    color: var(--text);
    background: var(--panel);
    border: 1px solid var(--accent);
    border-radius: 6px;
  }

  .on-card button.main {
    font-weight: 600;
    color: var(--bg);
    background: var(--accent);
  }

  .on-card button:disabled {
    opacity: 0.5;
  }

  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-size: 12px;
  }

  .tools button {
    padding: 4px 10px;
    font-size: 12px;
    color: var(--text);
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }

  .tools button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  /* The round's order, a face each: who acts larger and ringed, who went struck. */
  .strip {
    display: flex;
    flex: none;
    gap: 8px;
    align-items: center;
    min-height: 36px;
    margin: 0;
    padding: 2px 2px 6px;
    overflow: auto hidden;
    list-style: none;
  }

  .strip li {
    --face: var(--side);
    position: relative;
    display: flex;
    font-size: 11px;
    border-radius: 50%;
    transition: font-size 0.15s;
  }

  .strip li.acting {
    font-size: 14px;
    box-shadow: 0 0 0 2px var(--side);
  }

  .strip li.done::after {
    position: absolute;
    right: -4px;
    bottom: -3px;
    font-size: 10px;
    font-weight: 700;
    line-height: 1;
    color: var(--side);
    content: '✓';
  }

  .strip li.gone {
    opacity: 0.4;
  }

  .strip li.gone::before {
    position: absolute;
    top: 50%;
    right: -2px;
    left: -2px;
    z-index: 1;
    border-top: 2px solid var(--text-muted);
    content: '';
    transform: rotate(-35deg);
  }

  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .body {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(0, 1fr) minmax(240px, 320px);
    gap: 16px;
    min-height: 0;
  }

  /* The table: the foes' band, the turn, the party's band. The bands keep their place and
     the turn takes what's left, scrolling inside itself when it's long. */
  .table {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    gap: 12px;
    min-height: 0;
  }

  .band {
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: center;
    padding: 4px 0;
  }

  .banner {
    display: block;
    width: 96px;
    height: 32px;
    overflow: hidden;
    border-radius: 4px;
  }

  .band > .overline {
    margin: 0;
    color: var(--side);
  }

  .order {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .fighter {
    position: relative;
    flex: 0 1 260px;
    min-width: 200px;
    max-width: 300px;
  }

  /* No turns: room for a whole track and what's done on the card. */
  .turnless .fighter {
    flex-basis: 320px;
    max-width: 340px;
  }

  .centre {
    display: flex;
    flex-direction: column;
    gap: 10px;
    justify-content: safe center;
    width: 100%;
    max-width: 640px;
    min-height: 0;
    margin: 0 auto;
    overflow-y: auto;
  }

  .centre > :global(*) {
    flex: none;
  }

  /* Over: the blow that ended it and the closing card side by side, both in sight. */
  .centre.ending:not(.alone) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-content: safe center;
    align-items: start;
    max-width: 960px;
  }

  /* A card: always as tall, its side's colour on its top edge, a face, then who it is. */
  .pick {
    --face: var(--side);
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 10px;
    align-items: start;
    width: 100%;
    height: 100%;
    min-height: 92px;
    padding: 10px 12px;
    font: inherit;
    font-size: 14px;
    color: inherit;
    text-align: left;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-top: 3px solid var(--side);
    border-radius: 8px;
    transition:
      transform 0.15s,
      box-shadow 0.15s;
  }

  .who {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  /* A name on up to two lines, never cut short while there's room. */
  .who :global(.name),
  .who > .name {
    display: -webkit-box;
    overflow: hidden;
    font-weight: 600;
    white-space: normal;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  /* What just happened to them, large. */
  .who :global(.change) {
    font-size: 18px;
    font-weight: 700;
  }

  /* Who acts: lifted, ringed in their side's colour. */
  .fighter.acting .pick {
    box-shadow:
      0 0 0 2px var(--side),
      0 6px 16px color-mix(in srgb, var(--side) 30%, transparent);
    transform: translateY(-3px);
  }

  /* Who the turn is aimed at, and the one pointed at in the order. */
  .fighter.aimed .pick,
  button.pick:hover,
  button.pick:focus-visible {
    outline: 2px dashed var(--danger);
    outline-offset: 2px;
  }

  .fighter.pointed .pick {
    outline: 1px solid var(--side);
    outline-offset: 2px;
  }

  /* Who was just changed: the card shakes once. */
  .fighter.hit .pick {
    animation: hit 0.4s ease-out;
  }

  @keyframes hit {
    20% {
      transform: translateX(-5px);
    }
    45% {
      transform: translateX(4px);
    }
    70% {
      transform: translateX(-2px);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .fighter.hit .pick {
      animation: none;
    }

    .pick,
    .strip li {
      transition: none;
    }
  }

  /* One who went: dimmed and struck, still in their place. Nobody else is ever faded. */
  .fighter.gone .pick {
    opacity: 0.5;
  }

  .fighter.gone .name,
  .fighter.gone :global(.name) {
    text-decoration: line-through;
  }

  .went {
    align-self: start;
    padding: 1px 8px;
    font-size: 12px;
    color: var(--text-muted);
    border: 1px solid var(--panel-border);
    border-radius: 999px;
  }

  /* Has acted this round: a check, not a faded card. */
  .check {
    position: absolute;
    top: 6px;
    right: 8px;
    font-size: 12px;
    font-weight: 700;
    color: var(--side);
  }

  /* One to choose or to aim at: the whole card is the button. */
  button.pick {
    cursor: crosshair;
  }

  /* While an action is armed (or a question asks whom), the cards it can be aimed at say so. */
  .fighter.can .pick {
    outline: 2px dashed color-mix(in srgb, var(--danger) 55%, transparent);
    outline-offset: 2px;
  }

  /* One of several chosen so far. */
  .fighter.chosen .pick {
    background: color-mix(in srgb, var(--danger) 14%, var(--panel));
    outline: 2px solid var(--danger);
    outline-offset: 2px;
  }

  /* A click that missed: they beckon. */
  .nudge-cards .fighter.can .pick,
  .nudge-bar .bar .arm:not(:disabled) {
    animation: beckon 0.4s ease-in-out 3;
  }

  @keyframes beckon {
    50% {
      outline-color: var(--danger);
      box-shadow: 0 0 0 4px color-mix(in srgb, var(--danger) 25%, transparent);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .nudge-cards .fighter.can .pick,
    .nudge-bar .bar .arm:not(:disabled) {
      animation: none;
      outline: 2px solid var(--danger);
    }
  }

  .aim {
    margin: 0;
    text-align: center;
  }

  /* The turn just played, in the middle. */
  .last {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 12px 14px;
    text-align: center;
    background: var(--panel);
    border-top: 3px solid var(--accent);
    border-radius: 6px;
  }

  .last.foes {
    border-top-color: var(--danger);
  }

  .said {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    align-items: baseline;
    margin: 0;
    font-size: 15px;
  }

  .on {
    font-weight: 600;
  }

  /* What it left, large: the one thing to read. */
  .outcome {
    margin: 0;
    padding: 0;
    font-size: 17px;
    font-weight: 600;
    list-style: none;
  }

  /* A roll of the turn: what it's for over its dice, what it could give under them. */
  .rolled {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
  }

  .ladder {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px 6px;
    margin: 0;
    padding: 0;
    font-size: 12px;
    list-style: none;
  }

  .ladder li {
    padding: 2px 8px;
    color: var(--text-muted);
    border: 1px solid var(--panel-border);
    border-radius: 999px;
  }

  .ladder li.hit {
    font-weight: 600;
    color: var(--text);
    border-color: var(--accent);
  }

  .ladder .range {
    font-weight: 600;
  }

  /* Everything else the turn did, folded. */
  .more {
    font-size: 13px;
    color: var(--text-muted);
  }

  .more summary {
    cursor: pointer;
  }

  .more ul {
    margin: 4px 0 0;
    padding: 0;
    list-style: none;
  }

  /* The fight over: its closing card, where the turn was. */
  .closing {
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: center;
    padding: 16px;
    text-align: center;
    background: var(--panel);
    border-top: 3px solid var(--accent);
    border-radius: 6px;
  }

  .closing h4,
  .closing p {
    margin: 0;
  }

  .closing ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .closing ul:not(.outcome) {
    font-size: 14px;
  }

  .closing button {
    margin-top: 8px;
    padding: 6px 22px;
    font-size: 15px;
    font-weight: 600;
    color: var(--bg);
    background: var(--accent);
    border-color: var(--accent);
  }

  .last .hint {
    margin: 0;
  }

  .turn {
    margin: 0;
    font-size: 14px;
    text-align: center;
  }

  .turn.asking {
    font-weight: 600;
    color: var(--accent);
  }

  .bar {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    align-items: center;
  }

  /* The turn's choices: buttons that read as such, never greyed when they can be taken. */
  .bar :global(button:not(:disabled)) {
    padding: 5px 14px;
    font-size: 14px;
    color: var(--accent);
    background: var(--panel);
    border: 1px solid var(--accent);
    border-radius: 6px;
    cursor: pointer;
  }

  .bar .arm:disabled {
    padding: 5px 14px;
    font-size: 14px;
    border-radius: 6px;
  }

  /* The one armed: pressed in. Its foes' cards are what's clicked. */
  .bar .arm[aria-pressed='true'] {
    font-weight: 600;
    color: var(--bg);
    background: var(--accent);
  }

  .next button {
    padding: 6px 22px;
    font-size: 15px;
    font-weight: 600;
    color: var(--bg);
    background: var(--accent);
    border-color: var(--accent);
  }

  .next {
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: center;
  }

  /* The fight's whole log, a column of its own. */
  .log-column {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
    padding-left: 16px;
    border-left: 1px solid var(--panel-border);
  }

  .log-column h4 {
    margin: 0;
  }

  /* Someone's whole sheet, in the log's place: their name, what they are, then the sheet. */
  .sheet-head {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
  }

  .sheet {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
    overflow-y: auto;
  }

  .sheet p,
  .sheet .hint {
    margin: 0;
  }

  /* The button that shows it: small, in the card's lower corner, out of the card's way. */
  .look {
    position: absolute;
    z-index: 1;
    right: 6px;
    bottom: 6px;
    padding: 0 6px;
    font-size: 12px;
    line-height: 20px;
    color: var(--text-muted);
    background: transparent;
    border: 1px solid transparent;
    border-radius: 4px;
  }

  .fighter:hover .look,
  .look:focus-visible,
  .look.on {
    color: var(--side);
    border-color: var(--panel-border);
  }

  .log {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
    overflow-y: auto;
    margin: 0;
    padding: 0;
    font-size: 13px;
    list-style: none;
  }

  /* A round's title stays on top while its turns scroll. */
  .log .round {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: 4px 0 2px;
    background: var(--bg);
  }

  /* A turn: a line of who did what, then what it left; the party's and the foes' told apart. */
  .log .told {
    padding-left: 8px;
    border-left: 3px solid var(--accent);
  }

  .log .told.foes {
    border-left-color: var(--danger);
  }

  .log .told.now {
    background: var(--panel);
  }

  .log p {
    margin: 0;
  }

  .log .left {
    font-weight: 600;
  }

  .log .rest {
    color: var(--text-muted);
  }

  .log .dice {
    width: fit-content;
  }

  /* Narrow: the log under the table, two cards to a row. */
  @container (max-width: 700px) {
    .body {
      grid-template-columns: 1fr;
      grid-template-rows: auto auto;
      overflow-y: auto;
    }

    .table {
      grid-template-rows: auto auto auto;
    }

    .centre,
    .centre.ending:not(.alone) {
      display: flex;
      overflow: visible;
    }

    .fighter {
      flex-basis: calc(50% - 5px);
      min-width: 0;
    }

    .log-column {
      max-height: 40vh;
      padding: 8px 0 0;
      border-top: 1px solid var(--panel-border);
      border-left: none;
    }
  }
</style>
