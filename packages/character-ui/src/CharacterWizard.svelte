<script lang="ts">
  import type { Snippet } from 'svelte'
  import {
    buildProblems,
    buildRange,
    buildsOf,
    choiceCount,
    choiceDefault,
    creationSteps,
    defaultBuild,
    entryPrice,
    lateBuilds,
    paidWith,
    randomBuild,
    randomChoice,
    randomPurchase,
    rolledAsMade,
    type BuildArranged,
    type Catalogue,
    type CharacterState,
    type CreationStep,
    type ItemChoice,
    type ItemLookup,
    type MadeStep,
    type Sheet,
  } from '@open-tabletop/character-engine'
  import { mathRandom, shuffled } from '@open-tabletop/random'
  import { InfoTip, Markdown, screen } from '@open-tabletop/ui-kit'
  import BuildPoints from './BuildPoints.svelte'
  import CharacterCard from './CharacterCard.svelte'
  import StartChoices from './StartChoices.svelte'
  import StartPurchase from './StartPurchase.svelte'
  import StartRows from './StartRows.svelte'
  import { translator } from './i18n'
  import { sheetText } from './texts'
  import type { Made, WizardState } from './wizard'

  /**
   * A character made step by step (docs/BACKLOG.md, _A character made step by step_): the
   * steps at the left, each with what was decided (any to go back to), the step at hand in
   * the middle with the sheet's words, and the sheet at the right taking shape (folded under
   * the step when narrow). **Roll this step** decides it at random, **Roll the rest** this one
   * and every one after, **Create now** makes it with what's decided and the defaults for the
   * rest. The host says what it's made as (`preview`) and makes it (`oncreate`).
   */
  let {
    title,
    sheet,
    steps: given,
    choices = [],
    catalogues = [],
    locale,
    create,
    start,
    more,
    initial,
    onstate,
    oncancel,
    whole = true,
    preview,
    suggest,
    oncreate,
  }: {
    title: string
    sheet: Sheet
    /** The steps (absent: those the sheet asks, `creationSteps`). */
    steps?: CreationStep[]
    /** The sheet's choices among the catalogues, with the entries each offers. */
    choices?: { id: string; choice: ItemChoice; entries: string[] }[]
    /** The system's catalogues, for the entries' names. */
    catalogues?: readonly { id: string; def: Catalogue }[]
    locale: string
    /** The button that makes it. */
    create: string
    /** What the host asks with the name (its system, the campaign it goes into…). */
    start?: Snippet
    /** What the host offers under **Roll the rest** and **Create now** (its draft's own). */
    more?: Snippet
    /** Where it starts (a draft taken up again): the step and what was decided. */
    initial?: Partial<WizardState>
    /** Told each time something is decided, with where it stands (to keep it as a draft). */
    onstate?: (state: WizardState) => void
    /** Offers **Cancel** (a dialog). */
    oncancel?: () => void
    /** Offers **Create now** (off for one getting better, whose steps all must be decided). */
    whole?: boolean
    /**
     * What a table suggests for something it writes (a sheet's `texts.<id>.suggest`), seeing
     * the character as made so far; absent, nothing is suggested.
     */
    suggest?: (ref: string, self: CharacterState | undefined) => string | undefined
    /**
     * The character as it would be made now, for the sheet beside the steps, with each step's
     * making (whether it's asked, what its table rolled).
     */
    preview: (made: Made) => { character: CharacterState; steps?: MadeStep[] } | undefined
    oncreate: (made: Made) => void
  } = $props()

  const t = $derived(translator(() => locale))
  const steps = $derived(given ?? creationSteps(sheet))
  const newSeed = () => Math.random().toString(36).slice(2)

  // svelte-ignore state_referenced_locally
  const from = initial ?? {}
  let at = $state(from.at ?? 0)
  let name = $state(from.name ?? '')
  let values = $state<Record<string, number>>(from.values ?? {})
  let arranged = $state<BuildArranged>(from.arranged ?? {})
  let chosen = $state<Record<string, string[]>>(from.chosen ?? {})
  let seed = $state(from.seed ?? newSeed())
  let seeds = $state<Record<string, string>>(from.seeds ?? {})
  /** The row taken of each table, instead of the one rolled. */
  let rows = $state<Record<string, string>>(from.rows ?? {})
  let texts = $state<Record<string, string>>(from.texts ?? {})
  /** Steps rolled or looked at, so a step not reached yet isn't marked as wrong. */
  let seen = $state<Set<number>>(new Set(Array.from({ length: (from.at ?? 0) + 1 }, (_, i) => i)))

  // Another sheet (another system) starts afresh.
  // svelte-ignore state_referenced_locally
  let was = sheet
  $effect.pre(() => {
    if (sheet === was) return
    was = sheet
    at = 0
    values = {}
    arranged = {}
    chosen = {}
    seeds = {}
    rows = {}
    texts = {}
    seen = new Set([0])
  })

  // Where it stands, told to the host as it changes.
  $effect(() => {
    const state: WizardState = {
      at,
      name,
      values: { ...values },
      arranged: $state.snapshot(arranged) as BuildArranged,
      chosen: $state.snapshot(chosen),
      seed,
      ...(Object.keys(seeds).length && { seeds: { ...seeds } }),
      ...(Object.keys(rows).length && { rows: { ...rows } }),
      ...(Object.keys(written).length && { texts: written }),
    }
    onstate?.(state)
  })

  const step = $derived(steps[Math.min(at, steps.length - 1)]!)
  const choiceOf = (id: string) => choices.find((c) => c.id === id)
  const builds = $derived(buildsOf(sheet))
  const late = $derived(new Set(lateBuilds(sheet)))
  /** Only those of the values (or numbers given) that are some builds'. */
  const of = (all: Record<string, number>, ids: readonly string[]) =>
    Object.fromEntries(Object.entries(all).filter(([id]) => ids.includes(id)))
  /**
   * Where each build asked late starts (the sheet's `order`): its values as the steps before it
   * make them, seen on the character made without it.
   */
  const startsAt = $derived.by((): Record<number, Record<string, number>> => {
    if (!late.size) return {}
    const early = builds.flatMap((b, at) =>
      !late.has(at) && buildProblems(sheet, values, arranged, [b]).length === 0 ? b.values : [],
    )
    const base = preview({
      name: name.trim() || t('wizard.unnamed'),
      ...(early.length && { values: of(values, early), arranged: of(arranged, early) }),
      chosen,
      seed,
      ...(Object.keys(seeds).length && { seeds }),
      ...(Object.keys(rows).length && { rows }),
      ...(Object.keys(written).length && { texts: written }),
    })
    return Object.fromEntries(
      (base?.steps ?? []).flatMap((m) =>
        m.step.kind === 'build' && m.starts ? [[m.step.at, m.starts]] : [],
      ),
    )
  })
  /** Where the late builds start, all of them. */
  const lateStarts = $derived(Object.assign({}, ...Object.values(startsAt)))
  const buildRight = (at: number) =>
    !!builds[at] && buildProblems(sheet, values, arranged, [builds[at]], startsAt[at]).length === 0
  /** The values of the builds that are right, with what each was given. */
  const built = $derived.by(() => {
    const ids = builds.flatMap((b, at) => (buildRight(at) ? b.values : []))
    return { any: ids.length > 0, values: of(values, ids), arranged: of(arranged, ids) }
  })

  /** What it wrote, without what's left blank. */
  const written = $derived(
    Object.fromEntries(
      Object.entries(texts).flatMap(([id, v]) => (v.trim() ? [[id, v.trim()]] : [])),
    ),
  )

  /** How a step went as the character is made now (whether it's asked, what it rolled). */
  const makingOf = (s: CreationStep): MadeStep | undefined =>
    making?.find(
      (m) =>
        m.step.kind === s.kind && ('id' in m.step ? m.step.id : '') === ('id' in s ? s.id : ''),
    )
  /** A choice with the entries it offers the character now (its `where` and their `needs`). */
  const choiceNow = (id: string) => {
    const c = choiceOf(id)
    return c && { ...c, entries: makingOf({ kind: 'choose', id })?.entries ?? c.entries }
  }
  /** An entry of the catalogues by id, for what it costs. */
  const lookup: ItemLookup = (id) => {
    const c = catalogues.find((k) => id in k.def.items)
    return c ? { catalogue: c.id, item: c.def.items[id]! } : undefined
  }
  const priceOf = (choice: ItemChoice, entry: string) => entryPrice(choice, entry, lookup)
  /** What a choice that buys pays with, by name. */
  const paidName = (choice: ItemChoice) => {
    const id = paidWith(choice) ?? ''
    return sheetText(sheet.values[id]?.name, locale) ?? id
  }

  /** Whether a step is asked: a table's or a choice's `when` on the steps before. */
  const asked = (s: CreationStep): boolean => makingOf(s)?.open ?? true

  /**
   * Whether a step is asked but offers nothing to choose (yet): a choice whose entries depend on
   * the steps before (a culture's features before the culture), or that the character can't
   * take. Shown like one not asked, not as decided.
   */
  const empty = (s: CreationStep): boolean =>
    s.kind === 'choose' && asked(s) && choiceNow(s.id)?.entries.length === 0

  /** Whether a step is decided as it must be to make the character. */
  function done(s: CreationStep): boolean {
    if (!asked(s)) return true
    if (s.kind === 'name') return !!name.trim()
    if (s.kind === 'build') return buildRight(s.at)
    if (s.kind === 'choose') {
      const c = choiceNow(s.id)
      if (!c) return true
      // Bought: right while what's chosen is paid for (nothing bought is fine too).
      if (c.choice.buy) return !makingOf(s)?.buy?.over
      const now = chosen[s.id] ?? []
      return (
        now.length === Math.min(choiceCount(c.choice), c.entries.length) &&
        now.every((e) => c.entries.includes(e))
      )
    }
    // Only chosen: once one of its rows is taken.
    if (s.kind === 'table' && sheet.tables?.[s.id]?.chosenOnly) {
      const rolled = makingOf(s)?.rolled
      return !rolled?.rows?.length || rolled.row !== undefined
    }
    return true
  }

  /** What's made now: each build's values only once they're right. */
  const made = $derived<Made>({
    name: name.trim(),
    ...(built.any && { values: built.values, arranged: built.arranged }),
    chosen,
    seed,
    ...(Object.keys(seeds).length && { seeds }),
    ...(Object.keys(rows).length && { rows }),
    ...(Object.keys(written).length && { texts: written }),
  })
  const previewed = $derived(preview({ ...made, name: made.name || t('wizard.unnamed') }))
  const shown = $derived(previewed?.character)
  const making = $derived(previewed?.steps)
  // As rolled, even once a step after spends it (a purse at the market).
  const rolls = $derived(shown ? rolledAsMade(sheet, shown) : [])
  const allDone = $derived(steps.every(done))

  function go(to: number) {
    at = Math.max(0, Math.min(steps.length - 1, to))
    seen = new Set([...seen, at])
  }

  /** Decides a step at random (a name is never rolled). */
  function roll(s: CreationStep) {
    const random = mathRandom()
    if (s.kind === 'build') {
      const some = randomBuild(sheet, random, s.at, startsAt[s.at])
      if (!some) return
      const others = Object.fromEntries(
        Object.entries(arranged).filter(([id]) => !builds[s.at]!.values.includes(id)),
      )
      values = { ...values, ...some.values }
      arranged = { ...others, ...some.arranged }
    } else if (s.kind === 'rolls') seed = newSeed()
    else if (s.kind === 'table') {
      const some = sheet.tables?.[s.id]?.chosenOnly && makingOf(s)?.rolled?.rows
      if (some) {
        if (some.length) rows = { ...rows, [s.id]: shuffled(random, some)[0]!.id }
        return
      }
      seeds = { ...seeds, [s.id]: newSeed() }
      // And the rows chosen in the tables its row led to (`<step>>table`).
      rows = Object.fromEntries(
        Object.entries(rows).filter(([id]) => id !== s.id && !id.startsWith(`${s.id}>`)),
      )
    } else if (s.kind === 'write') {
      const ref = sheet.texts?.[s.id]?.suggest
      const said = ref && suggest?.(ref, shown)
      if (said) texts = { ...texts, [s.id]: said }
    } else if (s.kind === 'choose') {
      const c = choiceNow(s.id)
      if (c?.choice.buy)
        chosen = {
          ...chosen,
          [s.id]: randomPurchase(
            c.choice,
            c.entries,
            makingOf(s)?.buy?.budget ?? 0,
            (e) => priceOf(c.choice, e),
            random,
          ),
        }
      else if (c) chosen = { ...chosen, [s.id]: randomChoice(c.choice, c.entries, random) }
    }
  }

  /** This step and every one after it, at random. */
  function rollRest() {
    for (const s of steps.slice(at)) if (asked(s)) roll(s)
    seen = new Set(steps.map((_, i) => i))
  }

  /** Made with what's decided, the rest as the sheet gives it by default. */
  function createNow() {
    if (!name.trim()) {
      go(steps.findIndex((s) => s.kind === 'name'))
      return
    }
    const rest = Object.fromEntries(
      choices
        .filter((c) => !done({ kind: 'choose', id: c.id }))
        .map((c) => [c.id, choiceDefault(c.choice).filter((e) => c.entries.includes(e))]),
    )
    oncreate({
      ...made,
      ...(builds.length && {
        values: { ...defaultBuild(sheet, late.size ? lateStarts : undefined), ...built.values },
      }),
      chosen: { ...chosen, ...rest },
    })
  }

  const label = (s: CreationStep): string => {
    if (s.kind === 'name') return t('wizard.name')
    if (s.kind === 'build') return sheetText(builds[s.at]?.name, locale) ?? t('wizard.build')
    if (s.kind === 'rolls') return t('wizard.rolls')
    if (s.kind === 'table') return sheetText(sheet.tables?.[s.id]?.name, locale) ?? s.id
    if (s.kind === 'write') return sheetText(sheet.texts?.[s.id]?.name, locale) ?? s.id
    const c = choiceOf(s.id)
    return sheetText(c?.choice.name, locale) ?? s.id
  }

  /** What a step decided, said under it in the list. */
  function decided(s: CreationStep): string {
    if (!asked(s)) return t('wizard.notAsked')
    if (empty(s)) return t('wizard.nothingToChoose')
    if (s.kind === 'name') return name.trim()
    if (s.kind === 'build') {
      const b = builds[s.at]
      if (!b || !buildRight(s.at)) return ''
      // Those it decided: all of them, or (fewer numbers than values) those given one, the
      // highest first.
      const some = !!b.array && b.array.length < b.values.length
      const starts = startsAt[s.at]
      const now = (id: string) => values[id] ?? buildRange(sheet, id, arranged, starts).start
      const ids = some
        ? b.values
            .filter((id) => now(id) !== buildRange(sheet, id, {}, starts).start)
            .sort((x, y) => now(y) - now(x))
        : b.values
      return ids
        .map((id) => `${sheetText(sheet.values[id]?.name, locale) ?? id} ${now(id)}`)
        .join(', ')
    }
    if (s.kind === 'rolls')
      return rolls
        .map((r) => `${sheetText(sheet.values[r.id]?.name, locale) ?? r.id} ${r.value}`)
        .join(', ')
    if (s.kind === 'table') return makingOf(s)?.rolled?.text ?? ''
    if (s.kind === 'write') return written[s.id] ?? ''
    const c = choiceOf(s.id)
    const now = chosen[s.id] ?? []
    // Bought: each once with how many (rope ×2).
    const shownOnce = c?.choice.buy ? [...new Set(now)] : now
    return shownOnce
      .map((e) => {
        const name =
          sheetText(catalogues.find((k) => e in k.def.items)?.def.items[e]?.name, locale) ?? e
        const n = now.filter((x) => x === e).length
        return c?.choice.buy && n > 1 ? `${name} ×${n}` : name
      })
      .join(', ')
      .concat(c && !c.entries.length ? '—' : '')
  }

  /** The sheet's own words for a step. */
  const words = (s: CreationStep): string | undefined =>
    s.kind === 'build'
      ? sheetText(builds[s.at]?.description, locale)
      : s.kind === 'choose'
        ? sheetText(choiceOf(s.id)?.choice.description, locale)
        : s.kind === 'table'
          ? sheetText(sheet.tables?.[s.id]?.description, locale)
          : s.kind === 'write'
            ? sheetText(sheet.texts?.[s.id]?.description, locale)
            : undefined

  const last = $derived(at >= steps.length - 1)
</script>

<h1>{title}</h1>
<form
  class="wizard"
  onsubmit={(e) => {
    e.preventDefault()
    if (last && allDone) oncreate(made)
    else go(at + 1)
  }}
>
  <nav class="steps" aria-label={t('wizard.steps')}>
    <p class="overline">{t('wizard.steps')}</p>
    <ol>
      {#each steps as s, i (i)}
        {@const ok = done(s)}
        <li class:closed={!asked(s) || empty(s)}>
          <button
            type="button"
            class:current={i === at}
            aria-current={i === at ? 'step' : undefined}
            onclick={() => go(i)}
          >
            <span
              class="mark"
              class:ok={ok && asked(s) && !empty(s)}
              class:wrong={!ok && seen.has(i) && i !== at}
              >{!asked(s) || empty(s) ? '–' : ok ? '✓' : i + 1}</span
            >
            <span class="what">
              <span class="label">{label(s)}</span>
              {#if decided(s)}<span class="hint">{decided(s)}</span>{/if}
            </span>
          </button>
        </li>
      {/each}
    </ol>
    <div class="whole">
      <p class="overline">
        {t('wizard.whole')}<InfoTip
          markdown={[
            `**${t('wizard.rollRest')}**: ${t('wizard.rollRestHelp')}`,
            ...(whole ? [`**${t('wizard.createNow')}**: ${t('wizard.createNowHelp')}`] : []),
          ].join('\n')}
        />
      </p>
      <button type="button" class="button" onclick={rollRest}>{t('wizard.rollRest')}</button>
      {#if whole}
        <button type="button" class="button" onclick={createNow}>{t('wizard.createNow')}</button>
      {/if}
      {@render more?.()}
    </div>
  </nav>

  <section class="step">
    <h2>{t('wizard.stepOf', { n: at + 1, of: steps.length, name: label(step) })}</h2>
    {#if words(step)}
      <div class="words"><Markdown text={words(step)!} /></div>
    {/if}
    {#if !asked(step)}
      <p class="hint">{t('wizard.notAskedHelp')}</p>
    {:else if empty(step)}
      <p class="hint">{t('wizard.nothingToChooseHelp')}</p>
    {:else if step.kind === 'name'}
      <label class="field">
        <span>{t('name')}</span>
        <!-- svelte-ignore a11y_autofocus -->
        <input type="text" bind:value={name} placeholder={t('wizard.namePlaceholder')} autofocus />
      </label>
      {@render start?.()}
    {:else if step.kind === 'build'}
      <BuildPoints
        {sheet}
        build={builds[step.at]!}
        starts={startsAt[step.at]}
        {locale}
        bind:values
        bind:arranged
      />
    {:else if step.kind === 'rolls'}
      <div class="hint"><Markdown text={t('wizard.rollsHelp')} /></div>
      <ul class="rolled">
        {#each rolls as r (r.id)}
          <li>
            {t('startRolls.roll', {
              name: sheetText(sheet.values[r.id]?.name, locale) ?? r.id,
              dice: r.dice,
            })}
            <strong>{r.value}</strong>
          </li>
        {/each}
      </ul>
    {:else if step.kind === 'table'}
      {@const rolled = makingOf(step)?.rolled}
      {#if rolled?.error}
        <p class="error">{rolled.error}</p>
      {:else if rolled?.row !== undefined || (rolled && !rolled.rows)}
        <div class="came"><Markdown text={rolled.text ?? ''} /></div>
      {:else if rolled}
        {#if !rolled.rows?.length}<p class="hint">{t('wizard.noRows')}</p>{/if}
      {:else}
        <p class="hint">{t('wizard.tableNotRolled')}</p>
      {/if}
      {#if rolled?.rows?.length}
        <StartRows
          only={!!sheet.tables?.[step.id]?.chosenOnly}
          id={step.id}
          rows={rolled.rows}
          row={rolled.row}
          {locale}
          onpick={(row) => (rows = { ...rows, [step.id]: row })}
        />
      {/if}
      <!-- The chosen tables its row led to: the player's to choose here (at random until then). -->
      {#each rolled?.choices ?? [] as c (c.key)}
        <StartRows
          id={c.key}
          rows={c.rows}
          row={c.row}
          legend={t('wizard.chooseIn', { table: c.name ?? c.table })}
          {locale}
          onpick={(row) => (rows = { ...rows, [c.key]: row })}
        />
      {/each}
    {:else if step.kind === 'write'}
      {@const def = sheet.texts?.[step.id]}
      <label class="field written">
        <span>{label(step)}</span>
        {#if (def?.lines ?? 1) > 1}
          <textarea
            rows={def?.lines}
            value={texts[step.id] ?? ''}
            oninput={(e) => (texts = { ...texts, [step.id]: e.currentTarget.value })}></textarea>
        {:else}
          <input
            type="text"
            value={texts[step.id] ?? ''}
            oninput={(e) => (texts = { ...texts, [step.id]: e.currentTarget.value })}
          />
        {/if}
      </label>
      <div class="hint">
        <Markdown text={t(def?.suggest && suggest ? 'wizard.writeSuggest' : 'wizard.writeHelp')} />
      </div>
    {:else if step.kind === 'choose' && choiceOf(step.id)?.choice.buy}
      {@const c = choiceNow(step.id)!}
      <StartPurchase
        id={c.id}
        choice={c.choice}
        entries={c.entries}
        {catalogues}
        {locale}
        budget={makingOf(step)?.buy?.budget ?? 0}
        paid={paidName(c.choice)}
        price={(e) => priceOf(c.choice, e)}
        bind:chosen
      />
    {:else if step.kind === 'choose' && choiceOf(step.id)}
      <StartChoices choices={[choiceNow(step.id)!]} {catalogues} {locale} bind:chosen />
    {/if}
    <div class="buttons">
      {#if oncancel}
        <button type="button" class="button" onclick={oncancel}>{t('wizard.cancel')}</button>
      {/if}
      {#if step.kind === 'write'}
        {#if sheet.texts?.[step.id]?.suggest && suggest && asked(step)}
          <button type="button" class="button" onclick={() => roll(step)}
            >{t('wizard.suggest')}</button
          >
        {/if}
      {:else if step.kind !== 'name' && asked(step) && !empty(step)}
        <button type="button" class="button" onclick={() => roll(step)}
          >{t('wizard.rollStep')}</button
        >
      {/if}
      <span class="push"></span>
      <button type="button" class="button" disabled={at === 0} onclick={() => go(at - 1)}
        >{t('wizard.back')}</button
      >
      {#if last}
        <button class="button primary" type="submit" disabled={!allDone}>{create}</button>
      {:else}
        <button class="button primary" type="submit">{t('wizard.next')}</button>
      {/if}
    </div>
  </section>

  <aside class="sheet" aria-label={t('wizard.sheet')}>
    <details open={!screen.phone && !screen.tablet}>
      <summary class="overline">{t('wizard.sheet')}</summary>
      {#if shown}
        <p class="who">{shown.name}</p>
        <CharacterCard
          {sheet}
          character={shown}
          {catalogues}
          {locale}
          named={false}
          disabled
          onchange={() => {}}
        />
      {/if}
    </details>
  </aside>
</form>

<style>
  h1 {
    margin: 0 0 16px;
  }

  .wizard {
    display: grid;
    grid-template-columns: minmax(160px, 220px) minmax(280px, 1fr) minmax(260px, 380px);
    gap: 20px;
    align-items: start;
  }

  .steps ol {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 4px 0 12px;
    padding: 0;
    list-style: none;
  }

  .steps li button {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    width: 100%;
    padding: 6px 8px;
    border: 1px solid transparent;
    border-radius: 6px;
    background: none;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }

  .steps li button:hover {
    background: var(--panel);
  }

  .steps li button.current {
    border-color: var(--accent);
  }

  .mark {
    flex: none;
    width: 1.5em;
    height: 1.5em;
    border: 1px solid var(--panel-border);
    border-radius: 50%;
    font-size: 0.85em;
    line-height: 1.4em;
    text-align: center;
  }

  /* A step done in green, as one gone wrong is in red. */
  .mark.ok {
    border-color: var(--good);
    color: var(--good);
    background: color-mix(in srgb, var(--good) 18%, transparent);
  }

  .mark.wrong {
    border-color: var(--danger);
    color: var(--danger-text);
  }

  .what {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .what .hint {
    overflow-wrap: anywhere;
  }

  .whole {
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: stretch;
  }

  .whole .overline {
    margin: 0;
  }

  .step {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }

  .step h2 {
    margin: 0;
  }

  .words {
    color: var(--text-muted);
  }

  .step :global(.field) {
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-width: 420px;
  }

  .step :global(.field.written) {
    max-width: none;
  }

  .came {
    padding: 8px 12px;
    border-left: 3px solid var(--accent);
    background: var(--panel);
  }

  .error {
    color: var(--danger-text);
  }

  .closed .label {
    color: var(--text-muted);
  }

  .rolled {
    margin: 0;
    padding-left: 1.2em;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .push {
    flex: 1;
  }

  .sheet summary {
    cursor: pointer;
  }

  .who {
    margin: 8px 0;
    font-weight: 600;
  }

  /* Narrow (a tablet or a phone): the steps above, the sheet folded under the step. */
  @media (max-width: 1000px) {
    .wizard {
      grid-template-columns: 1fr;
    }

    .steps ol {
      flex-flow: row wrap;
    }

    .steps li button .hint {
      display: none;
    }

    .whole {
      flex-flow: row wrap;
      align-items: center;
    }
  }
</style>
