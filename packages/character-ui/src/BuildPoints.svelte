<script lang="ts">
  import {
    arrangeBuild,
    arrayLeft,
    buildPoints,
    buildProblems,
    buildRange,
    buildSpent,
    costOf,
    nextStepCost,
    spentValue,
    type BuildArranged,
    mayTake,
    type BuildProblem,
    type Sheet,
    type SheetBuild,
  } from '@open-tabletop/character-engine'
  import { InfoTip, tooltip } from '@open-tabletop/ui-kit'
  import { translator } from './i18n'
  import { sheetText } from './texts'

  /**
   * How a new character's values are made from one of its sheet's builds, before it's made: the
   * numbers of its array given to each value (one each, a number taken twice swapping them, the
   * one it has taken back by clicking it again; each value only those it may take),
   * then each value with one less and one more for its points; what's left to place or spend,
   * and what's still wrong. `values` holds what's chosen (only the build's values),
   * `arranged` the number of the array each value was given.
   */
  let {
    sheet,
    build,
    locale,
    starts,
    values = $bindable({}),
    arranged = $bindable({}),
  }: {
    sheet: Sheet
    /** The build spread here (one of `buildsOf(sheet)`). */
    build: SheetBuild
    /** Where its values start, made by the steps before it (a build asked late). */
    starts?: Record<string, number>
    locale: string
    values?: Record<string, number>
    arranged?: BuildArranged
  } = $props()

  const t = $derived(translator(() => locale))
  const spent = $derived(buildSpent(sheet, build, values, arranged, starts))
  const problems = $derived(buildProblems(sheet, values, arranged, [build], starts))
  const nameOf = (id: string) => sheetText(sheet.values[id]?.name, locale) ?? id
  /** The array's numbers, each once, highest first: the choices of every value. */
  const numbers = $derived([...new Set(build.array ?? [])].sort((a, b) => b - a))
  const unplaced = $derived(arrayLeft(build, arranged))
  /** A number as it's given: `+60` when it's added to what the value starts with. */
  const written = (n: number) => (build.adds && n >= 0 ? `+${n}` : String(n))
  const list = (ns: number[]) => ns.map(written).join(', ')

  /** Its points: a number, or those of a value it spends (`with`), what's not spent kept. */
  const points = $derived(buildPoints(sheet, build, starts))
  const paid = $derived(spentValue(build))
  const pointy = $derived(build.points !== undefined || paid !== undefined)
  const now = (id: string) => values[id] ?? buildRange(sheet, id, arranged, starts).start
  /** How many of its values are above where they start (what `higher` counts). */
  const raisedCount = $derived(
    build.values.filter((id) => now(id) > buildRange(sheet, id, arranged, starts).start).length,
  )
  /** Whether a value may go one higher: under its most, and room for one more raised (`higher`). */
  function mayRaise(n: number, start: number, max: number | undefined): boolean {
    if (max !== undefined && n >= max) return false
    return n !== start || build.higher === undefined || raisedCount < build.higher
  }
  /** How many of its values are under where they start (what `lower` counts). */
  const lowered = $derived(
    build.values.filter((id) => now(id) < buildRange(sheet, id, arranged, starts).start).length,
  )
  /**
   * Whether a value may go one lower: above its min, and either above where it starts, already
   * under it, or with room for one more under it (`lower`).
   */
  function mayLower(id: string, n: number, start: number, min: number | undefined): boolean {
    if (min !== undefined && n <= min) return false
    if (n !== start || build.lower === undefined) return true
    return lowered < build.lower
  }
  /**
   * Whether the points left pay for one more step of a value: a step they don't pay for can't
   * be taken (lower another first), so a build is never spent beyond its points by hand; it
   * may still be after an earlier step changes where values start or what they cost.
   */
  const affords = (id: string) =>
    nextStepCost(sheet, build, id, now(id), arranged, starts) <= points - spent
  /** What one more step of a value costs, said when steps have prices (`cost`); and why not. */
  const moreText = (id: string) => {
    const cost = nextStepCost(sheet, build, id, now(id), arranged, starts)
    const more =
      build.cost && Number.isFinite(cost) ? t('build.moreCost', { cost }) : t('build.more')
    return Number.isFinite(cost) && !affords(id)
      ? t('build.notEnough', { more, left: Math.max(0, points - spent) })
      : more
  }
  /** Each kind of price, with the values it's for: `1, 2, 3, 5` — Lore, Song. */
  const prices = $derived.by(() => {
    if (!build.cost) return ''
    const by: Record<string, string[]> = {}
    for (const id of build.values) {
      const list = costOf(sheet, build, id)?.join(', ') ?? '1'
      by[list] = [...(by[list] ?? []), nameOf(id)]
    }
    const kinds = Object.entries(by)
    return kinds
      .map(([list, names]) =>
        kinds.length === 1
          ? t('build.costAll', { list })
          : t('build.costOf', { list, names: names.join(', ') }),
      )
      .join('\n')
  })
  function step(id: string, by: number) {
    values = { ...values, [id]: now(id) + by }
  }
  function place(id: string, n: number) {
    ;({ arranged, values } = arrangeBuild(
      sheet,
      arranged,
      values,
      id,
      arranged[id] === n ? undefined : n,
    ))
  }

  const lowerText = $derived(
    build.lower === undefined
      ? t('build.lowerAny')
      : build.lower > 0
        ? t('build.lowerSome', { lower: build.lower })
        : t('build.lowerNone'),
  )

  function problemText(p: BuildProblem): string | undefined {
    if (p.code === 'ABOVE_MAX') return t('build.aboveMax', { name: nameOf(p.value), max: p.max })
    if (p.code === 'BELOW_MIN') return t('build.belowMin', { name: nameOf(p.value), min: p.min })
    if (p.code === 'TOO_MANY_LOWER') return t('build.tooManyLower', { lower: p.lower })
    if (p.code === 'TOO_MANY_HIGHER') return t('build.tooManyHigher', { higher: p.higher })
    return undefined
  }
  const said = $derived(problems.map(problemText).filter((s): s is string => !!s))
  const left = $derived(points - spent)
  const title = $derived(
    paid !== undefined
      ? t('build.titleWith', { points, name: nameOf(paid) })
      : build.array && build.points
        ? t('build.titleBoth', { numbers: list(build.array), points: build.points })
        : build.array
          ? t('build.titleArray', { numbers: list(build.array) })
          : t('build.title', { points: build.points ?? 0 }),
  )
  const help = $derived(
    [
      build.array ? t('build.helpArray') : '',
      build.array && build.array.length < build.values.length ? t('build.helpFewer') : '',
      build.adds ? t('build.helpAdds') : '',
      paid !== undefined
        ? t('build.helpWith', { name: nameOf(paid), lower: lowerText })
        : build.points
          ? t('build.help', { lower: lowerText })
          : '',
      pointy && build.cost ? t('build.helpCost') : '',
      build.rise !== undefined ? t('build.helpRise', { rise: build.rise }) : '',
      build.higher !== undefined ? t('build.helpHigher', { higher: build.higher }) : '',
      t('build.helpAfter'),
    ]
      .filter(Boolean)
      .join(' '),
  )
</script>

<fieldset class="build">
  <legend class="overline">
    {title}<InfoTip
      markdown={[help, prices, sheetText(build.description, locale) ?? '']
        .filter(Boolean)
        .join('\n')}
    />
    {#if unplaced.length}
      <span class="left">{t('build.toPlace', { numbers: list(unplaced) })}</span>
    {:else if pointy}
      <span
        class="left"
        class:done={left === 0 || (paid !== undefined && left > 0)}
        class:over={left < 0}
      >
        {left > 0
          ? t(paid !== undefined ? 'build.kept' : 'build.left', { left })
          : left < 0
            ? t('build.over', { over: -left })
            : t('build.done')}
      </span>
    {:else}
      <span class="left done">{t('build.placed')}</span>
    {/if}
  </legend>
  <ul
    style:--row="{150 + (build.array ? numbers.length * (build.adds ? 46 : 34) + 40 : 70)}px"
    class:arranged={!!build.array}
    class:points={pointy}
    class:totals={!!build.array &&
      !pointy &&
      (build.adds || build.array.length < build.values.length)}
  >
    {#each build.values as id (id)}
      {@const { start, min, max } = buildRange(sheet, id, arranged, starts)}
      {@const n = now(id)}
      <li>
        <span class="name">{nameOf(id)}</span>
        {#if build.array}
          <span
            class="numbers"
            role="group"
            aria-label={t('build.numbersOf', { name: nameOf(id) })}
          >
            {#each numbers.filter((n) => mayTake(build, id, n)) as number (number)}
              <button
                type="button"
                class="number"
                class:on={arranged[id] === number}
                class:taken={arranged[id] !== number && !unplaced.includes(number)}
                aria-pressed={arranged[id] === number}
                use:tooltip={arranged[id] !== number && !unplaced.includes(number)
                  ? t('build.swap', { number: written(number) })
                  : arranged[id] === number
                    ? t('build.takeBack', { number: written(number) })
                    : t('build.give', { number: written(number) })}
                onclick={() => place(id, number)}>{written(number)}</button
              >
            {/each}
          </span>
        {/if}
        <!-- What it comes to, when the numbers are added to it or some get none. -->
        {#if build.array && !pointy && (build.adds || build.array.length < build.values.length)}
          <strong class:raised={arranged[id] !== undefined}>{n}</strong>
        {/if}
        {#if pointy}
          <button
            type="button"
            class="button step"
            disabled={!mayLower(id, n, start, min)}
            use:tooltip={t('build.less')}
            aria-label={t('build.less')}
            onclick={() => step(id, -1)}>−</button
          >
          <strong class:raised={n > start} class:lowered={n < start}>{n}</strong>
          <button
            type="button"
            class="button step"
            disabled={!mayRaise(n, start, max) || !affords(id)}
            use:tooltip={moreText(id)}
            aria-label={moreText(id)}
            onclick={() => step(id, 1)}>+</button
          >
        {/if}
      </li>
    {/each}
  </ul>
  {#each said as line (line)}
    <p class="problem">{line}</p>
  {/each}
</fieldset>

<style>
  .build {
    margin: 0;
    padding: 8px 12px 10px;
    border: 1px solid var(--panel-border);
    border-radius: 8px;
  }

  legend {
    display: flex;
    gap: 8px;
    align-items: baseline;
    padding: 0 4px;
  }

  .left {
    color: var(--accent);
    text-transform: none;
    letter-spacing: 0;
  }

  .left.done {
    color: var(--text-muted);
  }

  .left.over {
    color: var(--danger);
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(var(--row), 100%), 1fr));
    gap: 6px 16px;
    margin: 4px 0 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: 1fr auto 2.2em auto;
    gap: 6px;
    align-items: center;
  }

  .arranged li {
    grid-template-columns: 1fr auto;
  }

  .arranged.totals li {
    grid-template-columns: 1fr auto 2.2em;
  }

  .arranged.points li {
    grid-template-columns: 1fr auto auto 2.2em auto;
  }

  .numbers {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 4px;
  }

  .number {
    min-width: 28px;
    height: 26px;
    padding: 0 6px;
    border-radius: 13px;
  }

  .number.on {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--bg);
    font-weight: 600;
  }

  .number.taken {
    opacity: 0.45;
  }

  strong {
    font-size: 16px;
    text-align: center;
  }

  strong.raised {
    color: var(--accent);
  }

  strong.lowered {
    color: var(--danger);
  }

  .step {
    width: 26px;
    height: 26px;
    padding: 0;
  }

  .problem {
    margin: 6px 0 0;
    color: var(--danger);
  }
</style>
