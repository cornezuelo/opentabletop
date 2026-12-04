<script lang="ts">
  import {
    arrangeBuild,
    arrayLeft,
    buildProblems,
    buildRange,
    buildSpent,
    type BuildArranged,
    type BuildProblem,
    type Sheet,
  } from '@open-tabletop/character-engine'
  import { InfoTip, tooltip } from '@open-tabletop/ui-kit'
  import { translator } from './i18n'
  import { sheetText } from './texts'

  /**
   * How a new character's values are made from its sheet's `build`, before it's made: the
   * numbers of its array given to each value (one each, a number taken twice swapping them),
   * then each value with one less and one more for its points; what's left to place or spend,
   * and what's still wrong. `values` holds what's chosen (only the build's values),
   * `arranged` the number of the array each value was given.
   */
  let {
    sheet,
    locale,
    values = $bindable({}),
    arranged = $bindable({}),
  }: {
    sheet: Sheet
    locale: string
    values?: Record<string, number>
    arranged?: BuildArranged
  } = $props()

  const t = $derived(translator(() => locale))
  const build = $derived(sheet.build)
  const spent = $derived(buildSpent(sheet, values, arranged))
  const problems = $derived(buildProblems(sheet, values, arranged))
  const nameOf = (id: string) => sheetText(sheet.values[id]?.name, locale) ?? id
  /** The array's numbers, each once, highest first: the choices of every value. */
  const numbers = $derived([...new Set(build?.array ?? [])].sort((a, b) => b - a))
  const unplaced = $derived(arrayLeft(sheet, arranged))
  const list = (ns: number[]) => ns.join(', ')

  const now = (id: string) => values[id] ?? buildRange(sheet, id, arranged).start
  function step(id: string, by: number) {
    values = { ...values, [id]: now(id) + by }
  }
  function place(id: string, n: number) {
    ;({ arranged, values } = arrangeBuild(sheet, arranged, values, id, n))
  }

  const lowerText = $derived(
    build?.lower === undefined
      ? t('build.lowerAny')
      : build.lower > 0
        ? t('build.lowerSome', { lower: build.lower })
        : t('build.lowerNone'),
  )

  function problemText(p: BuildProblem): string | undefined {
    if (p.code === 'ABOVE_MAX') return t('build.aboveMax', { name: nameOf(p.value), max: p.max })
    if (p.code === 'BELOW_MIN') return t('build.belowMin', { name: nameOf(p.value), min: p.min })
    if (p.code === 'TOO_MANY_LOWER') return t('build.tooManyLower', { lower: p.lower })
    return undefined
  }
  const said = $derived(problems.map(problemText).filter((s): s is string => !!s))
  const left = $derived((build?.points ?? 0) - spent)
  const title = $derived(
    build?.array && build.points
      ? t('build.titleBoth', { numbers: list(build.array), points: build.points })
      : build?.array
        ? t('build.titleArray', { numbers: list(build.array) })
        : t('build.title', { points: build?.points ?? 0 }),
  )
  const help = $derived(
    [
      build?.array ? t('build.helpArray') : '',
      build?.points ? t('build.help', { lower: lowerText }) : '',
      t('build.helpAfter'),
    ]
      .filter(Boolean)
      .join(' '),
  )
</script>

{#if build}
  <fieldset class="build">
    <legend class="overline">
      {title}<InfoTip
        markdown={[help, sheetText(build.description, locale) ?? ''].filter(Boolean).join('\n')}
      />
      {#if unplaced.length}
        <span class="left">{t('build.toPlace', { numbers: list(unplaced) })}</span>
      {:else if build.points}
        <span class="left" class:done={left === 0} class:over={left < 0}>
          {left > 0
            ? t('build.left', { left })
            : left < 0
              ? t('build.over', { over: -left })
              : t('build.done')}
        </span>
      {:else}
        <span class="left done">{t('build.placed')}</span>
      {/if}
    </legend>
    <ul class:arranged={!!build.array} class:points={!!build.points}>
      {#each build.values as id (id)}
        {@const { start, min, max } = buildRange(sheet, id, arranged)}
        {@const n = now(id)}
        <li>
          <span class="name">{nameOf(id)}</span>
          {#if build.array}
            <span
              class="numbers"
              role="group"
              aria-label={t('build.numbersOf', { name: nameOf(id) })}
            >
              {#each numbers as number (number)}
                <button
                  type="button"
                  class="number"
                  class:on={arranged[id] === number}
                  class:taken={arranged[id] !== number && !unplaced.includes(number)}
                  aria-pressed={arranged[id] === number}
                  use:tooltip={arranged[id] !== number && !unplaced.includes(number)
                    ? t('build.swap', { number })
                    : t('build.give', { number })}
                  onclick={() => place(id, number)}>{number}</button
                >
              {/each}
            </span>
          {/if}
          {#if build.points}
            <button
              type="button"
              class="step"
              disabled={min !== undefined && n <= min}
              use:tooltip={t('build.less')}
              aria-label={t('build.less')}
              onclick={() => step(id, -1)}>−</button
            >
            <strong class:raised={n > start} class:lowered={n < start}>{n}</strong>
            <button
              type="button"
              class="step"
              disabled={max !== undefined && n >= max}
              use:tooltip={t('build.more')}
              aria-label={t('build.more')}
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
{/if}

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
    grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr));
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

  .arranged.points li {
    grid-template-columns: 1fr auto auto 2.2em auto;
  }

  .numbers {
    display: flex;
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
