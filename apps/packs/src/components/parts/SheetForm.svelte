<script lang="ts">
  import { tripWorldMoments } from '../../lib/worldMoments'
  import { contextSuggestions, type SheetScope, type TravelSystem } from '@open-tabletop/session'
  import { availableActions, BLOCKABLE, doneOf, ref } from '@open-tabletop/travel-engine'
  import { createCharacter, DISPLAYS, parseSheet, TONES } from '@open-tabletop/character-engine'
  import { CharacterCard } from '@open-tabletop/character-ui'
  import { InfoTip, TagInput } from '@open-tabletop/ui-kit'
  import { PairEditor } from '@open-tabletop/pack-ui'
  import { writeRef } from '@open-tabletop/oracle-engine'
  import { getLocale, t } from '../../lib/i18n'
  import { library } from '../../lib/packs.svelte'
  import type { PartDoc } from '../../lib/partDoc.svelte'
  import { usesFor } from '../../lib/usage'
  import RecordRows from '../forms/RecordRows.svelte'

  /**
   * A sheet (`kind: sheet`) as forms: what each of the party's characters has. Its values
   * (with their bounds, as tracks, in groups), its conditions (and what each blocks) and
   * the kinds of relation a character may hold.
   */
  let {
    doc,
    system,
    scope,
  }: {
    doc: PartDoc
    system: TravelSystem
    /** Which of the system's sheets this is (members', party's, factions'), for Used by. */
    scope?: SheetScope
  } = $props()

  const data = $derived(doc.data())
  const disabled = $derived(!doc.editable)
  /** What a condition may block: moving on, the system's actions and its ways of travelling. */
  const blockable = $derived([
    ...BLOCKABLE,
    ...Object.keys(availableActions(system.rules).all).map((id) => ref('actions', id)),
    ...Object.keys(system.rules.modes).map((id) => ref('modes', id)),
  ])
  /**
   * What a condition that holds by itself may read: the character's own (`self.*`) first,
   * then the world's.
   */
  /** The moments a condition may last until (`until`): the system's actions done, a fight's… */
  const endings = $derived([
    ...tripWorldMoments(system),
    'time.day-end',
    ...Object.keys(availableActions(system.rules).all).map((id) => doneOf(id)),
  ])
  const whenHints = $derived({
    ...Object.fromEntries(
      Object.keys((data?.values as Record<string, unknown>) ?? {}).map((id) => [
        `self.values.${id}`,
        [],
      ]),
    ),
    'self.conditions': Object.keys((data?.conditions as Record<string, unknown>) ?? {}),
    'self.tags': [],
    // What its items fill: each place, and all it carries.
    ...Object.fromEntries(
      Object.keys(
        ((data?.items as Record<string, unknown> | undefined)?.places as object) ?? {},
      ).map((id) => [`self.places.${id}.used`, []]),
    ),
    ...(data?.items !== undefined && { 'self.carried.used': [] }),
    ...contextSuggestions(library.registry),
  })
  /** The fields every item has (`items.fields`), for what fills a place. */
  const itemFields = $derived(
    Object.keys(((data?.items as Record<string, unknown>)?.fields as object) ?? {}),
  )
  const size = $derived((data?.items as Record<string, unknown> | undefined)?.size)
  const share = $derived((data?.items as Record<string, unknown> | undefined)?.share)
  const bundle = $derived((data?.items as Record<string, unknown> | undefined)?.bundle)
  const over = $derived((data?.items as Record<string, unknown> | undefined)?.over)
  const room = $derived((data?.items as Record<string, unknown> | undefined)?.room)
  const full = $derived((data?.items as Record<string, unknown> | undefined)?.full)
  const start = $derived((data?.items as Record<string, unknown> | undefined)?.start)
  /** The items of the system's catalogues, by id: what a new character may start with. */
  const catalogueIds = $derived([
    ...new Set((system?.items ?? []).flatMap((c) => Object.keys(c.def.items))),
  ])
  /**
   * The catalogues a choice may list (`items.<id>`, another pack's `<pack>/items.<id>`), and
   * what its condition reads of an entry.
   */
  const catalogueRefs = $derived(
    (system?.items ?? []).map((c) => {
      const [pack, id] = c.id.includes('/') ? c.id.split('/') : [system.pack, c.id]
      return pack === system.pack ? `items.${id}` : `${pack}/items.${id}`
    }),
  )
  const entryHints = $derived({
    'item.id': catalogueIds,
    'item.tags': [
      ...new Set(
        (system?.items ?? []).flatMap((c) =>
          Object.values(c.def.items).flatMap((e) => e.tags ?? []),
        ),
      ),
    ],
    ...Object.fromEntries(itemFields.map((f) => [`item.${f}`, []])),
  })
  /** What a table rolled as a character is made may be: this pack's and its dependencies' rollables. */
  const rollable = $derived(
    [...library.registry.definitions.values()]
      .filter((d) => d.pack === system.pack || system.packs.includes(d.pack))
      .filter((d) => d.kind !== 'deck')
      .map((d) => writeRef(d.kind, d.localId, d.pack === system.pack ? undefined : d.pack)),
  )
  /**
   * What a step of making a character reads of the steps before it (`when` / `unless` of a
   * table or a choice): the character as made so far (`self.*`) and what was chosen.
   */
  const stepHints = $derived({
    ...Object.fromEntries(
      Object.keys((data?.values as Record<string, unknown>) ?? {}).map((id) => [
        `self.values.${id}`,
        [],
      ]),
    ),
    ...Object.fromEntries(catalogueIds.map((id) => [`self.items.${id}.count`, []])),
    'self.conditions': Object.keys((data?.conditions as Record<string, unknown>) ?? {}),
    ...Object.fromEntries(
      Object.keys(
        ((data?.items as Record<string, unknown> | undefined)?.choose as object) ?? {},
      ).map((id) => [`chosen.${id}`, catalogueIds]),
    ),
  })
  /**
   * How a new character's values are made (`build`): numbers it arranges, points it spreads,
   * and a number of it written or cleared.
   */
  const build = $derived((data?.build as Record<string, unknown> | undefined) ?? {})
  const building = $derived(build.points !== undefined || build.array !== undefined)
  const numberOf = (v: unknown) => (typeof v === 'number' ? String(v) : '')
  /** Values the points may go to: those starting from a number, not made of others. */
  const spreadable = $derived(
    Object.entries((data?.values as Record<string, Record<string, unknown>>) ?? {})
      .filter(([, v]) => v.from === undefined && typeof (v.default ?? 0) === 'number')
      .map(([id]) => id),
  )
  function setBuild(field: string, written: string) {
    const n = written.trim() === '' ? undefined : Number(written)
    if (n !== undefined && Number.isNaN(n)) return
    // Neither points nor numbers: no build at all.
    if (field === 'points' && n === undefined && build.array === undefined)
      return doc.edit('', ['build'], undefined)
    doc.edit('', ['build', field], n)
  }
  /** The numbers to arrange, written `3, 2, 2, 1, 1`; none, and no points, no build. */
  const arrayText = $derived(Array.isArray(build.array) ? (build.array as number[]).join(', ') : '')
  function setArray(written: string) {
    const parts = written.split(/[,\s]+/).filter(Boolean)
    const numbers = parts.map(Number)
    if (numbers.some(Number.isNaN)) return
    if (!numbers.length && build.points === undefined) return doc.edit('', ['build'], undefined)
    doc.edit('', ['build', 'array'], numbers.length ? numbers : undefined)
  }

  /** Tones suggested after a threshold (`0: danger`). */
  const toneHints = Object.fromEntries(['0', '1', '2', '3'].map((at) => [at, TONES]))

  /** The sheet as it reads now, and a character made with it to try it on (kept here only). */
  const parsed = $derived(parseSheet(data))
  /** The system's own, with its translations, when it's one of its sheets and it reads. */
  const compiled = $derived(
    scope === 'members'
      ? system.sheet?.def
      : scope === 'party'
        ? system.partySheet?.def
        : scope === 'map'
          ? system.mapSheet?.def
          : scope === 'place'
            ? system.placeSheet?.def
            : scope === 'factions'
              ? system.factions?.sheet.def
              : undefined,
  )
  let sample = $state<ReturnType<typeof createCharacter> | undefined>()
  const preview = $derived.by(() => {
    const sheet = parsed.sheet && (compiled ?? parsed.sheet)
    if (!sheet) return undefined
    const fresh = createCharacter(sheet, 'preview', { id: 'preview', name: t('sheet.previewName') })
    // What was tried keeps its values while they still exist on the sheet.
    const tried = sample && {
      ...fresh,
      values: Object.fromEntries(
        Object.keys(fresh.values).map((id) => [id, sample!.values[id] ?? fresh.values[id]]),
      ),
      conditions: Object.fromEntries(
        Object.entries(sample.conditions).filter(([id]) => id in sheet.conditions),
      ),
      ...(sample.items && { items: sample.items }),
      ...(sample.places && { places: sample.places }),
    }
    return { sheet, character: tried ?? fresh }
  })
</script>

<div class="form-stack">
  <section>
    <label class="name">
      <span>{t('sheet.name')}<InfoTip text={t('sheet.nameHelp')} /></span>
      <input
        type="text"
        value={doc.text('', data.name, ['name'])}
        placeholder={doc.translating ? doc.baseText(data.name) : ''}
        {disabled}
        onchange={(e) => doc.setText('', ['name'], data.name, ['name'], e.currentTarget.value)}
      />
    </label>
    <label class="name description">
      <span>{t('forms.description')}<InfoTip text={t('sheet.descriptionHelp')} /></span>
      <textarea
        rows="3"
        value={doc.text('', data.description, ['description'])}
        placeholder={doc.translating ? doc.baseText(data.description) : ''}
        {disabled}
        onchange={(e) =>
          doc.setText(
            '',
            ['description'],
            data.description,
            ['description'],
            e.currentTarget.value,
          )}></textarea>
    </label>
  </section>

  <section>
    <h3>{t('sheet.values')}<InfoTip text={t('sheet.valuesHelp')} /></h3>
    <RecordRows
      {doc}
      at={['values']}
      uses={scope && {
        of: (id) => usesFor(system, { kind: 'sheet-value', sheet: scope, id }),
        system,
      }}
      idLabel={t('forms.id')}
      template={{ default: 0 }}
      columns={[
        { field: 'name', label: t('sheet.valueName'), type: 'text' },
        {
          field: 'description',
          label: t('forms.description'),
          help: t('forms.descriptionHelp'),
          type: 'text',
        },
        { field: 'group', label: t('sheet.group'), help: t('sheet.groupHelp'), type: 'value' },
        {
          field: 'min',
          label: t('sheet.min'),
          help: t('sheet.boundHelp'),
          type: 'value',
        },
        { field: 'max', label: t('sheet.max'), help: t('sheet.boundHelp'), type: 'value' },
        {
          field: 'steps',
          label: t('sheet.steps'),
          help: t('sheet.stepsHelp'),
          type: 'list',
          numbers: true,
          off: (row) => row.min !== undefined || row.max !== undefined || row.from !== undefined,
        },
        {
          field: 'default',
          label: t('sheet.default'),
          help: t('sheet.startRolledHelp'),
          type: 'value',
          off: (row) => row.from !== undefined,
        },
        { field: 'from', label: t('sheet.from'), help: t('sheet.fromHelp'), type: 'value' },
        {
          field: 'plus',
          label: t('sheet.plus'),
          help: t('sheet.plusHelp'),
          type: 'value',
          off: (row) => row.from !== undefined,
        },
        {
          field: 'gain',
          label: t('sheet.gain'),
          help: t('sheet.gainHelp'),
          type: 'value',
          off: (row) => row.from !== undefined,
        },
        {
          field: 'loss',
          label: t('sheet.loss'),
          help: t('sheet.lossHelp'),
          type: 'value',
          off: (row) => row.from !== undefined,
        },
        {
          field: 'display',
          label: t('sheet.display'),
          help: t('sheet.displayHelp'),
          type: 'select',
          choices: DISPLAYS,
          placeholder: 'number',
          read: (row) => (row.track ? 'boxes' : undefined),
          replaces: ['track'],
        },
        {
          field: 'of',
          label: t('sheet.of'),
          help: t('sheet.ofHelp'),
          type: 'value',
          off: (row) => row.display !== 'of' && row.display !== 'bar',
        },
        {
          field: 'levels',
          label: t('sheet.levels'),
          help: t('sheet.levelsHelp'),
          type: 'list',
          off: (row) => row.display !== 'levels',
        },
        {
          field: 'ticks',
          label: t('sheet.ticks'),
          help: t('sheet.ticksHelp'),
          type: 'number',
          min: 1,
          placeholder: '4',
          off: (row) => row.display !== 'ticks',
        },
        {
          field: 'tones',
          label: t('sheet.tones'),
          help: t('sheet.tonesHelp'),
          type: 'pairs',
          hints: toneHints,
        },
      ]}
    />
    <label class="name">
      <span>{t('sheet.main')}<InfoTip markdown={t('sheet.mainHelp')} /></span>
      <select
        value={typeof data.main === 'string' ? data.main : ''}
        {disabled}
        onchange={(e) => doc.edit('', ['main'], e.currentTarget.value || undefined)}
      >
        <option value="">{t('sheet.mainFirst')}</option>
        {#each Object.keys((data.values as object) ?? {}) as id (id)}<option value={id}>{id}</option
          >{/each}
      </select>
    </label>
  </section>

  <section>
    <h3>{t('sheet.build')}<InfoTip markdown={t('sheet.buildHelp')} /></h3>
    <div class="build">
      <label class="name">
        <span>{t('sheet.buildArray')}</span>
        <input
          type="text"
          inputmode="numeric"
          placeholder="2, 1, 1, 0"
          value={arrayText}
          {disabled}
          onchange={(e) => setArray(e.currentTarget.value)}
        />
      </label>
      <label class="name">
        <span>{t('sheet.buildPoints')}</span>
        <input
          type="number"
          min="1"
          value={numberOf(build.points)}
          {disabled}
          onchange={(e) => setBuild('points', e.currentTarget.value)}
        />
      </label>
      {#each [['max', 'buildMax'], ['min', 'buildMin'], ['lower', 'buildLower']] as const as [field, label] (field)}
        <label class="name">
          <span>{t(`sheet.${label}`)}</span>
          <input
            type="number"
            value={numberOf(build[field])}
            disabled={disabled || !building}
            onchange={(e) => setBuild(field, e.currentTarget.value)}
          />
        </label>
      {/each}
    </div>
    <div class="name wide">
      <span>{t('sheet.buildValues')}</span>
      <TagInput
        label={t('sheet.buildValues')}
        value={Array.isArray(build.values) ? (build.values as string[]) : []}
        choices={spreadable}
        removeLabel={t('forms.removeItem')}
        disabled={disabled || !building}
        onchange={(items) => doc.edit('', ['build', 'values'], items.length ? items : undefined)}
      />
    </div>
    <label class="name description">
      <span>{t('sheet.buildDescription')}</span>
      <input
        type="text"
        value={typeof build.description === 'string' ? build.description : ''}
        disabled={disabled || !building}
        onchange={(e) =>
          doc.edit('', ['build', 'description'], e.currentTarget.value.trim() || undefined)}
      />
    </label>
  </section>

  <section>
    <h3>{t('sheet.tables')}<InfoTip markdown={t('sheet.tablesHelp')} /></h3>
    <RecordRows
      {doc}
      at={['tables']}
      idLabel={t('forms.id')}
      suggestions={['past', 'origin', 'background', 'omen']}
      columns={[
        { field: 'name', label: t('sheet.chooseName'), type: 'text' },
        {
          field: 'description',
          label: t('forms.description'),
          help: t('forms.descriptionHelp'),
          type: 'text',
        },
        {
          field: 'table',
          label: t('sheet.tableRolled'),
          help: t('sheet.tableRolledHelp'),
          type: 'select',
          choices: rollable,
        },
        {
          field: 'when',
          label: t('sheet.stepWhen'),
          help: t('sheet.stepWhenHelp'),
          type: 'condition',
          hints: stepHints,
        },
        {
          field: 'unless',
          label: t('sheet.stepUnless'),
          help: t('sheet.stepUnlessHelp'),
          type: 'condition',
          hints: stepHints,
        },
      ]}
    />
  </section>

  <section>
    <h3>{t('sheet.preview')}<InfoTip text={t('sheet.previewHelp')} /></h3>
    {#if preview}
      <div class="preview">
        <CharacterCard
          sheet={preview.sheet}
          character={preview.character}
          locale={getLocale()}
          named={false}
          catalogues={system.items}
          onchange={(next) => (sample = next)}
        />
      </div>
    {:else}
      <ul class="problems">
        {#each parsed.errors as problem (problem)}<li>{problem}</li>{/each}
      </ul>
    {/if}
  </section>

  <section>
    <h3>{t('sheet.groups')}<InfoTip text={t('sheet.groupsHelp')} /></h3>
    <RecordRows
      {doc}
      at={['groups']}
      idLabel={t('forms.id')}
      suggestions={['attributes', 'skills', 'body', 'gear']}
      columns={[
        { field: 'name', label: t('sheet.groupName'), type: 'text' },
        {
          field: 'description',
          label: t('forms.description'),
          help: t('forms.descriptionHelp'),
          type: 'text',
        },
        {
          field: 'folded',
          label: t('sheet.folded'),
          help: t('sheet.foldedHelp'),
          type: 'check',
        },
      ]}
    />
  </section>

  <section>
    <h3>{t('sheet.conditions')}<InfoTip text={t('sheet.conditionsHelp')} /></h3>
    <RecordRows
      {doc}
      at={['conditions']}
      uses={scope && {
        of: (id) => usesFor(system, { kind: 'sheet-condition', sheet: scope, id }),
        system,
      }}
      idLabel={t('forms.id')}
      suggestions={['wounded', 'exhausted', 'hungry', 'frightened']}
      columns={[
        { field: 'name', label: t('sheet.conditionName'), type: 'text' },
        {
          field: 'description',
          label: t('forms.description'),
          help: t('forms.descriptionHelp'),
          type: 'text',
        },
        {
          field: 'blocks',
          label: t('sheet.blocks'),
          help: t('sheet.blocksHelp'),
          type: 'list',
          choices: blockable,
        },
        {
          field: 'when',
          label: t('sheet.holdsWhen'),
          help: t('sheet.holdsWhenHelp'),
          type: 'condition',
          placeholder: t('sheet.byEffects'),
          hints: whenHints,
        },
        {
          field: 'unless',
          label: t('sheet.immuneWhen'),
          help: t('sheet.immuneWhenHelp'),
          type: 'condition',
          placeholder: t('sheet.never'),
          hints: whenHints,
        },
        {
          field: 'lasts',
          label: t('sheet.lasts'),
          help: t('sheet.lastsHelp'),
          type: 'select',
          choices: ['rounds', 'turns', 'places', 'minutes'],
          off: (row) => row.when !== undefined,
        },
        {
          field: 'until',
          label: t('sheet.until'),
          help: t('sheet.untilHelp'),
          type: 'list',
          choices: endings,
          off: (row) => row.when !== undefined,
        },
        {
          field: 'givers',
          label: t('sheet.givers'),
          help: t('sheet.giversHelp'),
          type: 'check',
          default: false,
          off: (row) => row.when !== undefined,
        },
        {
          field: 'adds',
          label: t('sheet.adds'),
          help: t('sheet.addsHelp'),
          type: 'pairs',
          fresh: 1,
          hints: Object.fromEntries(
            Object.keys((data.values ?? {}) as Record<string, unknown>).map((v) => [v, []]),
          ),
        },
        {
          field: 'told.gains',
          label: t('sheet.toldGains'),
          help: t('sheet.toldHelp'),
          type: 'text',
          placeholder: '{{name}} falls',
        },
        {
          field: 'told.loses',
          label: t('sheet.toldLoses'),
          help: t('sheet.toldHelp'),
          type: 'text',
          placeholder: '{{name}} gets up',
        },
      ]}
    />
  </section>

  <section>
    <h3>{t('sheet.items')}<InfoTip text={t('sheet.itemsHelp')} /></h3>
    <h4>{t('sheet.itemFields')}<InfoTip text={t('sheet.itemFieldsHelp')} /></h4>
    <RecordRows
      {doc}
      at={['items', 'fields']}
      idLabel={t('forms.id')}
      suggestions={['slots', 'weight', 'uses', 'armour', 'damage', 'cost']}
      template={{ min: 0 }}
      columns={[
        { field: 'name', label: t('sheet.valueName'), type: 'text' },
        {
          field: 'description',
          label: t('forms.description'),
          help: t('forms.descriptionHelp'),
          type: 'text',
        },
        {
          field: 'default',
          label: t('sheet.default'),
          help: t('sheet.defaultHelp'),
          type: 'number',
        },
        { field: 'min', label: t('sheet.min'), help: t('sheet.boundHelp'), type: 'value' },
        { field: 'max', label: t('sheet.max'), help: t('sheet.boundHelp'), type: 'value' },
        {
          field: 'steps',
          label: t('sheet.steps'),
          help: t('sheet.stepsHelp'),
          type: 'list',
          numbers: true,
          off: (row) => row.min !== undefined || row.max !== undefined,
        },
        { field: 'spent', label: t('sheet.spent'), help: t('sheet.spentHelp'), type: 'check' },
        {
          field: 'display',
          label: t('sheet.display'),
          help: t('sheet.displayHelp'),
          type: 'select',
          choices: DISPLAYS,
          placeholder: 'number',
        },
        {
          field: 'levels',
          label: t('sheet.levels'),
          help: t('sheet.levelsHelp'),
          type: 'list',
          off: (row) => row.display !== 'levels',
        },
        {
          field: 'tones',
          label: t('sheet.tones'),
          help: t('sheet.tonesHelp'),
          type: 'pairs',
          hints: toneHints,
        },
      ]}
    />
    <h4>{t('sheet.places')}<InfoTip text={t('sheet.placesHelp')} /></h4>
    <RecordRows
      {doc}
      at={['items', 'places']}
      idLabel={t('forms.id')}
      suggestions={['hands', 'body', 'belt', 'pack', 'head', 'feet']}
      columns={[
        { field: 'name', label: t('sheet.placeName'), type: 'text' },
        {
          field: 'description',
          label: t('forms.description'),
          help: t('forms.descriptionHelp'),
          type: 'text',
        },
        { field: 'tags', label: t('sheet.placeTags'), type: 'list' },
        { field: 'room', label: t('sheet.room'), help: t('sheet.boundHelp'), type: 'value' },
        {
          field: 'over',
          label: t('sheet.over'),
          help: t('sheet.overHelp'),
          type: 'select',
          choices: ['allow', 'refuse'],
          placeholder: t('sheet.overSheet'),
          off: (row) => row.room === undefined,
        },
        {
          field: 'takes',
          label: t('sheet.placeTakes'),
          help: t('sheet.placeTakesHelp'),
          type: 'condition',
        },
        {
          field: 'carried',
          label: t('sheet.placeCarried'),
          help: t('sheet.placeCarriedHelp'),
          type: 'check',
          default: true,
        },
        {
          field: 'display',
          label: t('sheet.placeDisplay'),
          help: t('sheet.placeDisplayHelp'),
          type: 'select',
          choices: ['cards'],
          placeholder: t('sheet.placeDisplayList'),
        },
        {
          field: 'size',
          label: t('sheet.placeSize'),
          help: t('sheet.placeSizeHelp'),
          type: 'select',
          choices: itemFields,
          placeholder: t('sheet.placeSizeSheet'),
        },
      ]}
    />
    <label class="name">
      <span>{t('sheet.size')}<InfoTip text={t('sheet.sizeHelp')} /></span>
      <select
        value={typeof size === 'string' ? size : ''}
        {disabled}
        onchange={(e) => doc.edit('', ['items', 'size'], e.currentTarget.value || undefined)}
      >
        <option value="">{t('sheet.sizeCount')}</option>
        {#each itemFields as id (id)}<option value={id}>{id}</option>{/each}
      </select>
    </label>
    <label class="name">
      <span>{t('sheet.bundle')}<InfoTip markdown={t('sheet.bundleHelp')} /></span>
      <select
        value={typeof bundle === 'string' ? bundle : ''}
        {disabled}
        onchange={(e) => doc.edit('', ['items', 'bundle'], e.currentTarget.value || undefined)}
      >
        <option value="">{t('sheet.bundleNone')}</option>
        {#each itemFields as id (id)}<option value={id}>{id}</option>{/each}
      </select>
    </label>
    <label class="name">
      <span>{t('sheet.share')}<InfoTip text={t('sheet.shareHelp')} /></span>
      <select
        value={typeof share === 'string' ? share : ''}
        {disabled}
        onchange={(e) => doc.edit('', ['items', 'share'], e.currentTarget.value || undefined)}
      >
        <option value="">{t('sheet.shareEven')}</option>
        <option value="order">order</option>
      </select>
    </label>
    <label class="name">
      <span>{t('sheet.over')}<InfoTip text={t('sheet.overHelp')} /></span>
      <select
        value={typeof over === 'string' ? over : ''}
        {disabled}
        onchange={(e) => doc.edit('', ['items', 'over'], e.currentTarget.value || undefined)}
      >
        <option value="">{t('sheet.overAllow')}</option>
        <option value="refuse">refuse</option>
      </select>
    </label>
    <label class="name">
      <span>{t('sheet.roomAll')}<InfoTip text={t('sheet.roomAllHelp')} /></span>
      <input
        value={room === undefined ? '' : String(room)}
        placeholder={t('sheet.roomAllNone')}
        {disabled}
        onchange={(e) => {
          const text = e.currentTarget.value.trim()
          doc.edit(
            '',
            ['items', 'room'],
            text === '' ? undefined : /^[+-]?\d+(\.\d+)?$/.test(text) ? Number(text) : text,
          )
        }}
      />
    </label>
    <label class="name">
      <span>{t('sheet.full')}<InfoTip text={t('sheet.fullHelp')} /></span>
      <select
        value={typeof full === 'string' ? full : ''}
        {disabled}
        onchange={(e) => doc.edit('', ['items', 'full'], e.currentTarget.value || undefined)}
      >
        <option value="">{t('sheet.fullLeave')}</option>
        <option value="ask">ask</option>
      </select>
    </label>
    <div class="name">
      <span>{t('sheet.start')}<InfoTip text={t('sheet.startHelp')} /></span>
      <PairEditor
        value={start ?? {}}
        keys={catalogueIds}
        fresh={1}
        keyLabel={t('sheet.startItem')}
        locale={getLocale()}
        {disabled}
        label={t('sheet.start')}
        onchange={(map) =>
          doc.edit('', ['items', 'start'], map && Object.keys(map).length ? map : undefined)}
      />
    </div>
    <h4>{t('sheet.choose')}<InfoTip markdown={t('sheet.chooseHelp')} /></h4>
    <RecordRows
      {doc}
      at={['items', 'choose']}
      idLabel={t('forms.id')}
      suggestions={['weapon', 'kit', 'armour', 'gift']}
      columns={[
        { field: 'name', label: t('sheet.chooseName'), type: 'text' },
        {
          field: 'description',
          label: t('forms.description'),
          help: t('forms.descriptionHelp'),
          type: 'text',
        },
        {
          field: 'from',
          label: t('sheet.chooseFrom'),
          help: t('sheet.chooseFromHelp'),
          type: 'select',
          choices: catalogueRefs,
        },
        {
          field: 'where',
          label: t('sheet.chooseWhere'),
          help: t('sheet.chooseWhereHelp'),
          type: 'condition',
          hints: entryHints,
        },
        {
          field: 'count',
          label: t('sheet.chooseCount'),
          help: t('sheet.chooseCountHelp'),
          type: 'number',
          min: 1,
          placeholder: '1',
        },
        {
          field: 'default',
          label: t('sheet.chooseDefault'),
          help: t('sheet.chooseDefaultHelp'),
          type: 'list',
          choices: catalogueIds,
        },
        {
          field: 'buy.with',
          label: t('sheet.buyWith'),
          help: t('sheet.buyWithHelp'),
          type: 'select',
          choices: Object.keys((data?.values as Record<string, unknown>) ?? {}).map(
            (id) => `self.values.${id}`,
          ),
        },
        {
          field: 'buy.price',
          label: t('sheet.buyPrice'),
          help: t('sheet.buyPriceHelp'),
          type: 'select',
          choices: itemFields.map((f) => `item.${f}`),
        },
        {
          field: 'when',
          label: t('sheet.stepWhen'),
          help: t('sheet.stepWhenHelp'),
          type: 'condition',
          hints: stepHints,
        },
        {
          field: 'unless',
          label: t('sheet.stepUnless'),
          help: t('sheet.stepUnlessHelp'),
          type: 'condition',
          hints: stepHints,
        },
      ]}
    />
  </section>

  <section>
    <h3>{t('sheet.relations')}<InfoTip text={t('sheet.relationsHelp')} /></h3>
    <RecordRows
      {doc}
      at={['relations']}
      uses={scope && {
        of: (id) => usesFor(system, { kind: 'sheet-relation', sheet: scope, id }),
        system,
      }}
      idLabel={t('forms.id')}
      suggestions={['bond', 'rival', 'home', 'debt', 'oath']}
      columns={[
        { field: 'name', label: t('sheet.relationName'), type: 'text' },
        {
          field: 'description',
          label: t('forms.description'),
          help: t('forms.descriptionHelp'),
          type: 'text',
        },
        {
          field: 'value.display',
          label: t('sheet.display'),
          help: t('sheet.relationDisplayHelp'),
          type: 'select',
          choices: DISPLAYS.filter((d) => d !== 'levels'),
          placeholder: 'number',
        },
        {
          field: 'value.min',
          label: t('sheet.relationMin'),
          help: t('sheet.relationValueHelp'),
          type: 'number',
        },
        {
          field: 'value.max',
          label: t('sheet.relationMax'),
          help: t('sheet.relationValueHelp'),
          type: 'number',
        },
      ]}
    />
  </section>
</div>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  h4 {
    margin: 6px 0 0;
  }

  .preview {
    max-width: 640px;
    padding: 10px;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
  }

  .problems {
    margin: 0;
    color: var(--danger);
    font-size: 12px;
  }

  .build {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
  }

  .build .name {
    width: 110px;
  }

  .name.wide {
    max-width: 640px;
  }

  .name.description {
    max-width: 640px;
  }

  .name {
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-width: 320px;
    font-size: 12px;
    color: var(--text-muted);
  }
</style>
