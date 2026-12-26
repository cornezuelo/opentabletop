<script lang="ts">
  import { ConditionEditor } from '@open-tabletop/pack-ui'
  import { InfoTip, SuggestInput, TagInput } from '@open-tabletop/ui-kit'
  import { getLocale, t } from '../../lib/i18n'
  import type { PartDoc } from '../../lib/partDoc.svelte'

  /**
   * How a new character's values are made (a sheet's `build`, one or a list of them): the
   * numbers each arranges, the points it spreads, the values they go to and what limits them.
   * Written as one alone while there's only one, as a list once there are more.
   */
  let {
    doc,
    disabled,
    at = [],
    choices,
    groups = [],
    hints,
  }: {
    doc: PartDoc
    disabled: boolean
    /** Where in the sheet it's written (an advance's own: `['advances', id]`). */
    at?: string[]
    /** The values that may take numbers and points. */
    choices: string[]
    /** The sheet's groups of values, for what a step costs by group. */
    groups?: string[]
    /** What its `when` / `unless` read of the steps before (absent: not asked by condition). */
    hints?: Record<string, readonly string[]>
  } = $props()

  type Build = Record<string, unknown>
  const written = $derived(
    at.reduce<Record<string, unknown> | undefined>(
      (node, key) => node?.[key] as Record<string, unknown> | undefined,
      doc.data() as Record<string, unknown> | undefined,
    )?.build,
  )
  const listed = $derived(Array.isArray(written))
  const builds = $derived<Build[]>(
    Array.isArray(written) ? (written as Build[]) : [(written as Build | undefined) ?? {}],
  )
  /** Where the build at `i` is written. */
  const path = (i: number) => (listed ? [...at, 'build', i] : [...at, 'build'])
  const numberOf = (v: unknown) => (typeof v === 'number' ? String(v) : '')
  const textOf = (v: unknown) => (typeof v === 'string' ? v : '')
  const arrayOf = (b: Build) => (Array.isArray(b.array) ? (b.array as number[]) : [])
  const valuesOf = (b: Build) => (Array.isArray(b.values) ? (b.values as string[]) : [])
  const onlyOf = (b: Build) => (b.only ?? {}) as Record<string, string[]>
  const building = (b: Build) =>
    b.points !== undefined || b.array !== undefined || b.with !== undefined
  /** Whether it spreads points: a number of them, or a value's (`with`). */
  const pointy = (b: Build) => b.points !== undefined || b.with !== undefined
  /** The values another build doesn't take already. */
  const free = (i: number) =>
    choices.filter((id) => !builds.some((b, n) => n !== i && valuesOf(b).includes(id)))

  function set(i: number, field: string, value: unknown) {
    const b = builds[i]!
    // Neither points nor numbers: no build at all.
    const other =
      field === 'points'
        ? (b.array ?? b.with)
        : field === 'array'
          ? (b.points ?? b.with)
          : field === 'with'
            ? (b.points ?? b.array)
            : true
    if (value === undefined && other === undefined && building(b)) return remove(i)
    doc.edit('', [...path(i), field], value)
  }
  function setNumber(i: number, field: string, typed: string) {
    const n = typed.trim() === '' ? undefined : Number(typed)
    if (n === undefined || !Number.isNaN(n)) set(i, field, n)
  }
  /** The numbers to arrange, written `3, 2, 2, 1, 1`. */
  function setArray(i: number, typed: string) {
    const numbers = typed
      .split(/[,\s]+/)
      .filter(Boolean)
      .map(Number)
    if (!numbers.some(Number.isNaN)) set(i, 'array', numbers.length ? numbers : undefined)
  }
  function setOnly(i: number, n: number, ids: string[]) {
    const next = { ...onlyOf(builds[i]!) }
    if (ids.length) next[String(n)] = ids
    else delete next[String(n)]
    set(i, 'only', Object.keys(next).length ? next : undefined)
  }
  /** What each step costs, as rows: for whom (empty: all of them) and the list, `1, 2, 3, 5`. */
  const costRows = (b: Build): [string, string][] =>
    Array.isArray(b.cost)
      ? [['', (b.cost as number[]).join(', ')]]
      : Object.entries((b.cost ?? {}) as Record<string, number[]>).map(([k, v]) => [
          k,
          v.join(', '),
        ])
  function setCost(i: number, rows: [string, string][]) {
    const lists = rows.flatMap(([k, text]) => {
      const list = text
        .split(/[,\s]+/)
        .filter(Boolean)
        .map(Number)
      return list.length && !list.some((n) => Number.isNaN(n) || n < 0) ? [[k, list] as const] : []
    })
    const all = lists.find(([k]) => !k)
    // For all of them, a list alone; for some, by value or group.
    set(
      i,
      'cost',
      !lists.length
        ? undefined
        : all && lists.length === 1
          ? all[1]
          : Object.fromEntries(lists.filter(([k]) => k)),
    )
  }
  function remove(i: number) {
    const rest = builds.filter((_, n) => n !== i)
    doc.edit('', [...at, 'build'], !rest.length ? undefined : rest.length === 1 ? rest[0] : rest)
  }
  function add() {
    const values = free(-1).slice(0, 1)
    doc.edit('', [...at, 'build'], [...builds, { points: 1, values }])
  }
</script>

{#each builds as b, i (i)}
  {@const off = disabled || !building(b)}
  <fieldset class:one={builds.length === 1}>
    {#if builds.length > 1}
      <legend class="overline">
        {textOf(b.name) || t('sheet.buildOne', { n: i + 1 })}
        <button type="button" {disabled} onclick={() => remove(i)}>{t('sheet.buildRemove')}</button>
      </legend>
    {/if}
    <div class="build">
      <label class="name">
        <span>{t('sheet.buildName')}</span>
        <input
          type="text"
          value={textOf(b.name)}
          disabled={off}
          onchange={(e) => set(i, 'name', e.currentTarget.value.trim() || undefined)}
        />
      </label>
      <label class="name">
        <span>{t('sheet.buildArray')}</span>
        <input
          type="text"
          inputmode="numeric"
          placeholder="2, 1, 1, 0"
          value={arrayOf(b).join(', ')}
          {disabled}
          onchange={(e) => setArray(i, e.currentTarget.value)}
        />
      </label>
      <label class="name">
        <span>{t('sheet.buildPoints')}</span>
        <input
          type="number"
          min="1"
          value={numberOf(b.points)}
          {disabled}
          onchange={(e) => setNumber(i, 'points', e.currentTarget.value)}
        />
      </label>
      <label class="name">
        <span>{t('sheet.buildWith')}<InfoTip markdown={t('sheet.buildWithHelp')} /></span>
        <SuggestInput
          label={t('sheet.buildWith')}
          placeholder="self.values.xp"
          value={textOf(b.with)}
          list={choices.filter((id) => !valuesOf(b).includes(id)).map((id) => `self.values.${id}`)}
          {disabled}
          onchange={(typed) => set(i, 'with', typed.trim() || undefined)}
        />
      </label>
      {#each [['max', 'buildMax'], ['min', 'buildMin'], ['lower', 'buildLower']] as const as [field, label] (field)}
        <label class="name">
          <span>{t(`sheet.${label}`)}</span>
          <input
            type="number"
            value={numberOf(b[field])}
            disabled={off}
            onchange={(e) => setNumber(i, field, e.currentTarget.value)}
          />
        </label>
      {/each}
      {#each [['higher', 'buildHigher'], ['rise', 'buildRise']] as const as [field, label] (field)}
        <label class="name">
          <span>{t(`sheet.${label}`)}<InfoTip markdown={t(`sheet.${label}Help`)} /></span>
          <input
            type="number"
            min={field === 'rise' ? 1 : 0}
            value={numberOf(b[field])}
            disabled={off}
            onchange={(e) => setNumber(i, field, e.currentTarget.value)}
          />
        </label>
      {/each}
    </div>
    {#if arrayOf(b).length}
      <label class="adds">
        <input
          type="checkbox"
          checked={b.adds === true}
          {disabled}
          onchange={(e) => set(i, 'adds', e.currentTarget.checked || undefined)}
        />
        <span>{t('sheet.buildAdds')}<InfoTip markdown={t('sheet.buildAddsHelp')} /></span>
      </label>
    {/if}
    <div class="name wide">
      <span>{t('sheet.buildValues')}</span>
      <TagInput
        label={t('sheet.buildValues')}
        value={valuesOf(b)}
        choices={free(i)}
        removeLabel={t('forms.removeItem')}
        disabled={off}
        onchange={(items) => set(i, 'values', items.length ? items : undefined)}
      />
    </div>
    {#if arrayOf(b).length}
      <details open={Object.keys(onlyOf(b)).length > 0}>
        <summary>{t('sheet.buildOnly')}<InfoTip markdown={t('sheet.buildOnlyHelp')} /></summary>
        {#each [...new Set(arrayOf(b))] as n (n)}
          <div class="name wide only">
            <span>{b.adds && n >= 0 ? `+${n}` : n}</span>
            <TagInput
              label={t('sheet.buildOnlyOf', { n })}
              value={onlyOf(b)[String(n)] ?? []}
              choices={valuesOf(b)}
              removeLabel={t('forms.removeItem')}
              {disabled}
              onchange={(items) => setOnly(i, n, items)}
            />
          </div>
        {/each}
      </details>
    {/if}
    {#if pointy(b)}
      {@const rows = costRows(b)}
      <div class="name wide">
        <span>{t('sheet.buildCost')}<InfoTip markdown={t('sheet.buildCostHelp')} /></span>
        {#each rows as [k, list], r (r)}
          <div class="cost">
            <SuggestInput
              label={t('sheet.buildCostFor')}
              placeholder={t('sheet.buildCostAll')}
              value={k}
              list={[...valuesOf(b), ...groups]}
              {disabled}
              onchange={(typed) =>
                setCost(
                  i,
                  rows.map((row, n) => (n === r ? [typed.trim(), row[1]] : row)),
                )}
            />
            <input
              type="text"
              inputmode="numeric"
              placeholder="1, 2, 3, 5"
              aria-label={t('sheet.buildCost')}
              value={list}
              {disabled}
              onchange={(e) =>
                setCost(
                  i,
                  rows.map((row, n) => (n === r ? [row[0], e.currentTarget.value] : row)),
                )}
            />
            <button
              type="button"
              {disabled}
              onclick={() =>
                setCost(
                  i,
                  rows.filter((_, n) => n !== r),
                )}>{t('sheet.buildRemove')}</button
            >
          </div>
        {/each}
        <div>
          <button
            type="button"
            {disabled}
            onclick={() =>
              setCost(i, [
                ...rows,
                [rows.length ? (groups[0] ?? valuesOf(b)[0] ?? '') : '', '1, 2, 3'],
              ])}>{t('sheet.buildCostAdd')}</button
          >
        </div>
      </div>
    {/if}
    <label class="name description">
      <span>{t('sheet.buildDescription')}</span>
      <input
        type="text"
        value={textOf(b.description)}
        disabled={off}
        onchange={(e) => set(i, 'description', e.currentTarget.value.trim() || undefined)}
      />
    </label>
    {#if hints}
      {#each [['when', 'stepWhen'], ['unless', 'stepUnless']] as const as [field, label] (field)}
        <div class="name description">
          <span>{t(`sheet.${label}`)}<InfoTip markdown={t(`sheet.${label}Help`)} /></span>
          <ConditionEditor
            value={b[field]}
            suggestions={hints}
            locale={getLocale()}
            disabled={off}
            label={t(`sheet.${label}`)}
            onchange={(v) => set(i, field, v)}
          />
        </div>
      {/each}
    {/if}
  </fieldset>
{/each}
{#if building(builds[0]!) && free(-1).length > 0}
  <div><button type="button" {disabled} onclick={add}>{t('sheet.buildAdd')}</button></div>
{/if}

<style>
  fieldset {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding: 8px 12px 10px;
    border: 1px solid var(--panel-border);
    border-radius: 8px;
  }

  fieldset.one {
    padding: 0;
    border: none;
  }

  legend {
    display: flex;
    gap: 8px;
    align-items: baseline;
  }

  .adds {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  details {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  summary {
    cursor: pointer;
  }

  .only {
    margin-top: 6px;
  }

  .cost {
    display: grid;
    grid-template-columns: 160px 140px auto;
    gap: 8px;
    align-items: center;
  }

  .build {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
  }

  .build .name {
    width: 110px;
  }

  .name {
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-width: 320px;
    font-size: 12px;
    color: var(--text-muted);
  }

  .name.wide,
  .name.description {
    max-width: 640px;
  }
</style>
