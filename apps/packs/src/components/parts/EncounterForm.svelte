<script lang="ts">
  import { ConditionEditor } from '@open-tabletop/pack-ui'
  import { contextSuggestions, type TravelSystem } from '@open-tabletop/session'
  import { availableActions } from '@open-tabletop/travel-engine'
  import { InfoTip } from '@open-tabletop/ui-kit'
  import { getLocale, t } from '../../lib/i18n'
  import { library } from '../../lib/packs.svelte'

  /**
   * How a system's fights go in turns (`encounter:` in `kind: system`), as a form: on or off,
   * who acts first (by side, or each one by what it rolls), the actions a member takes on its
   * turn, the minutes a round takes and when it ends by itself.
   */
  let {
    system,
    value,
    disabled,
    actionName = () => '',
    rolls = [],
    embedded = false,
    onchange,
  }: {
    system: TravelSystem
    /** An action's name in the UI language ('' if it has none). */
    actionName?: (id: string) => string
    /** What the Oracle can roll, as the system writes it (`table.foe-turn`), for **A foe's turn**. */
    rolls?: readonly string[]
    /** The system's `encounter:` as written (absent: its fights are played as a whole). */
    value: unknown
    disabled: boolean
    /**
     * Inside another kind of scene's card (`scenes.<id>`, ScenesForm): no heading nor switch
     * of its own, and no standoff (the fight's alone).
     */
    embedded?: boolean
    onchange: (encounter: Record<string, unknown> | undefined) => void
  } = $props()

  type Raw = Record<string, unknown>
  const raw = $derived<Raw | undefined>(
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Raw)
      : undefined,
  )
  const order = $derived((raw?.order ?? {}) as Raw)
  const by = $derived(
    order.by === 'participant' ? 'participant' : order.by === 'none' ? 'none' : 'side',
  )
  /** The keys a fight in no turns has none of: dropped as it's chosen. */
  const TURNS_ONLY = ['turns', 'minutes', 'skip', 'free', 'foes', 'aim', 'allies', 'alliesAim']
  /** The conditions of the sheet its characters are made with: what a position may be. */
  const conditions = $derived(Object.keys(system.sheet?.def.conditions ?? {}))
  const conditionName = (id: string) => {
    const name = system.sheet?.def.conditions[id]?.name
    return (typeof name === 'string' ? name : undefined) ?? id
  }
  type Pos = { condition: string; tone?: string }
  /** Where each one stands in a fight (`position:`), as written. */
  const positions = $derived<Pos[]>(
    (Array.isArray(raw?.position) ? (raw.position as unknown[]) : []).map((p) =>
      typeof p === 'string' ? { condition: p } : ({ ...(p as Pos) } as Pos),
    ),
  )
  function setPositions(next: Pos[]) {
    set(
      'position',
      next.length
        ? next.map((p) => (p.tone ? { condition: p.condition, tone: p.tone } : p.condition))
        : undefined,
    )
  }
  /** The fields of the sheet's items: a track's (`tracks.main`) and those said beside it. */
  const itemFields = $derived(Object.keys(system.sheet?.def.items?.fields ?? {}))
  const fieldName = (id: string) => {
    const name = system.sheet?.def.items?.fields?.[id]?.name
    return (typeof name === 'string' ? name : undefined) ?? id
  }
  /** The party's cards that are the fight's tracks (`tracks:`), as written. */
  const tracks = $derived(
    typeof raw?.tracks === 'object' && raw.tracks !== null ? (raw.tracks as Raw) : undefined,
  )
  const trackGlance = $derived(Array.isArray(tracks?.glance) ? (tracks.glance as string[]) : [])
  function setTracks(next: Raw | undefined) {
    set('tracks', next)
  }
  /** What each one rolls: one for all, or one for each side. */
  const sides = $derived(
    typeof order.value === 'object' && order.value !== null ? (order.value as Raw) : undefined,
  )
  const chosen = $derived(Array.isArray(raw?.actions) ? (raw.actions as string[]) : [])
  /** The system's actions a player takes (those taken by themselves, `on:`, left out). */
  const actions = $derived(
    Object.entries(availableActions(system.rules).all)
      .filter(([, a]) => !a.on)
      .map(([id]) => id),
  )
  const hints = $derived(contextSuggestions(library.registry))
  /** Whom a foe may aim at: one of the party rolled, or the one with least or most of a value. */
  const aims = $derived([
    'party.members.random',
    'party.fighters.spread',
    'party.fighters.random',
    ...Object.keys(hints)
      .filter((h) => h.startsWith('party.lowest.values.') || h.startsWith('party.highest.values.'))
      .map((h) => h.replace(/^party\./, 'party.members.')),
  ])
  /** Whom an ally may aim at: one of the foes, one each, rolled, or the one with least or most. */
  const allyAims = $derived([
    'present.fighters.spread',
    'present.fighters.random',
    ...Object.keys(hints)
      .filter(
        (h) => h.startsWith('present.lowest.values.') || h.startsWith('present.highest.values.'),
      )
      .map((h) => h.replace(/^present\./, 'present.fighters.')),
  ])
  const isChosen = (id: string) => chosen.some((a) => a === id || a === `actions.${id}`)

  /** Writes one key of `encounter:` (undefined drops it). */
  function set(key: string, next: unknown) {
    const out: Raw = { ...raw }
    if (next === undefined) delete out[key]
    else out[key] = next
    onchange(out)
  }
  function setOrder(next: Raw) {
    set('order', next)
  }
  function toggle(id: string, on: boolean) {
    const kept = chosen.filter((a) => a !== id && a !== `actions.${id}`)
    const out: Raw = { ...raw, actions: on ? [...kept, `actions.${id}`] : kept }
    // One out of the fight is no free action of it either.
    if (!on && isFree(id)) writeFree(out, without(id))
    onchange(out)
  }

  /** The actions that don't end the turn (`free:`), and how many a round. */
  const free = $derived((raw?.free ?? {}) as Raw)
  const freeIds = $derived(Array.isArray(free.actions) ? (free.actions as string[]) : [])
  const isFree = (id: string) => freeIds.some((a) => a === id || a === `actions.${id}`)
  const without = (id: string) => freeIds.filter((a) => a !== id && a !== `actions.${id}`)
  function writeFree(out: Raw, actions: string[]) {
    if (actions.length) out.free = { ...free, actions }
    else delete out.free
  }
  function toggleFree(id: string, on: boolean) {
    const out: Raw = { ...raw }
    writeFree(out, on ? [...without(id), `actions.${id}`] : without(id))
    onchange(out)
  }
  /** What can't be done with foes here and no fight (`standoff:`): its list, and which it is. */
  const standoff = $derived((raw?.standoff ?? {}) as Raw)
  const standoffKey = $derived(
    Array.isArray(standoff.allows) ? 'allows' : Array.isArray(standoff.closes) ? 'closes' : '',
  )
  const standoffIds = $derived(standoffKey ? (standoff[standoffKey] as string[]) : [])
  const inStandoff = (id: string) => standoffIds.some((a) => a === id || a === `actions.${id}`)
  function setMost(written: string) {
    const next: Raw = { ...free }
    if (!written) delete next.most
    else next.most = /^\d+$/.test(written) ? Number(written) : written
    set('free', next)
  }
</script>

<section class:embedded>
  {#if !embedded}
    <h3>{t('encounter.title')}<InfoTip markdown={t('encounter.help')} /></h3>
    <label class="check">
      <input
        type="checkbox"
        checked={!!raw}
        {disabled}
        onchange={(e) =>
          onchange(e.currentTarget.checked ? { order: { by: 'side' }, actions: [] } : undefined)}
      />
      {t('encounter.on')}
    </label>
  {/if}
  {#if raw}
    <div class="grid">
      <label>
        <span>{t('encounter.by')}<InfoTip markdown={t('encounter.byHelp')} /></span>
        <select
          value={by}
          {disabled}
          onchange={(e) => {
            const chosen = e.currentTarget.value
            if (chosen === 'none') {
              const out: Raw = { ...raw, order: { by: 'none' } }
              for (const key of TURNS_ONLY) delete out[key]
              onchange(out)
            } else
              setOrder(
                chosen === 'participant' ? { by: 'participant', value: '{{1d6}}' } : { by: 'side' },
              )
          }}
        >
          <option value="side">{t('encounter.bySide')}</option>
          <option value="participant">{t('encounter.byParticipant')}</option>
          <option value="none">{t('encounter.byNone')}</option>
        </select>
      </label>
      {#if by === 'none'}
        <!-- No turns: nothing of an order, a foe's turn or a round's minutes. -->
      {:else if by === 'side'}
        <label>
          <span>{t('encounter.first')}<InfoTip markdown={t('encounter.firstHelp')} /></span>
          <select
            value={String(order.first ?? '')}
            {disabled}
            onchange={(e) =>
              setOrder({
                by: 'side',
                ...(e.currentTarget.value && { first: e.currentTarget.value }),
              })}
          >
            <option value="">{t('encounter.firstParty')}</option>
            <option value="foes">{t('encounter.firstFoes')}</option>
          </select>
        </label>
      {:else}
        <label class="check">
          <input
            type="checkbox"
            checked={!!sides}
            {disabled}
            onchange={(e) => {
              const one = sides ? String(sides.party ?? '') : String(order.value ?? '')
              setOrder({
                ...order,
                by: 'participant',
                value: e.currentTarget.checked ? { party: one, foes: one } : one,
              })
            }}
          />
          {t('encounter.perSide')}<InfoTip markdown={t('encounter.valueHelp')} />
        </label>
        {#if sides}
          {#each ['party', 'foes'] as const as side (side)}
            <label>
              <span>{t(`encounter.${side}Rolls`)}</span>
              <input
                type="text"
                value={String(sides[side] ?? '')}
                {disabled}
                onchange={(e) =>
                  setOrder({
                    ...order,
                    by: 'participant',
                    value: { ...sides, [side]: e.currentTarget.value },
                  })}
              />
            </label>
          {/each}
        {:else}
          <label>
            <span>{t('encounter.value')}</span>
            <input
              type="text"
              value={String(order.value ?? '')}
              placeholder={'{{acting.values.agility + 1d6}}'}
              {disabled}
              onchange={(e) =>
                setOrder({ ...order, by: 'participant', value: e.currentTarget.value })}
            />
          </label>
        {/if}
        <label class="check">
          <input
            type="checkbox"
            checked={order.each === 'round'}
            {disabled}
            onchange={(e) => {
              const next: Raw = { ...order, by: 'participant' }
              if (e.currentTarget.checked) next.each = 'round'
              else delete next.each
              setOrder(next)
            }}
          />
          {t('encounter.eachRound')}<InfoTip markdown={t('encounter.eachRoundHelp')} />
        </label>
      {/if}
      {#if by !== 'none'}
        <label>
          <span>{t('encounter.foes')}<InfoTip markdown={t('encounter.foesHelp')} /></span>
          <input
            type="text"
            list="encounter-rolls"
            value={typeof raw.foes === 'string' ? raw.foes : ''}
            placeholder="table.foe-turn"
            {disabled}
            onchange={(e) => set('foes', e.currentTarget.value.trim() || undefined)}
          />
          <datalist id="encounter-rolls">
            {#each rolls as ref (ref)}<option value={ref}></option>{/each}
          </datalist>
        </label>
        <label>
          <span>{t('encounter.aim')}<InfoTip markdown={t('encounter.aimHelp')} /></span>
          <input
            type="text"
            list="encounter-aims"
            value={typeof raw.aim === 'string' ? raw.aim : ''}
            placeholder="party.members.random"
            {disabled}
            onchange={(e) => set('aim', e.currentTarget.value.trim() || undefined)}
          />
          <datalist id="encounter-aims">
            {#each aims as aim (aim)}<option value={aim}></option>{/each}
          </datalist>
        </label>
        <label>
          <span>{t('encounter.allies')}<InfoTip markdown={t('encounter.alliesHelp')} /></span>
          <input
            type="text"
            list="encounter-rolls"
            value={typeof raw.allies === 'string' ? raw.allies : ''}
            placeholder="table.ally-turn"
            {disabled}
            onchange={(e) => set('allies', e.currentTarget.value.trim() || undefined)}
          />
        </label>
        <label>
          <span>{t('encounter.alliesAim')}<InfoTip markdown={t('encounter.alliesAimHelp')} /></span>
          <input
            type="text"
            list="encounter-ally-aims"
            value={typeof raw.alliesAim === 'string' ? raw.alliesAim : ''}
            placeholder="present.fighters.spread"
            {disabled}
            onchange={(e) => set('alliesAim', e.currentTarget.value.trim() || undefined)}
          />
          <datalist id="encounter-ally-aims">
            {#each allyAims as aim (aim)}<option value={aim}></option>{/each}
          </datalist>
        </label>
        <label>
          <span>{t('encounter.minutes')}<InfoTip markdown={t('encounter.minutesHelp')} /></span>
          <input
            type="number"
            min="0"
            step="any"
            value={typeof raw.minutes === 'number' ? raw.minutes : ''}
            {disabled}
            onchange={(e) =>
              set(
                'minutes',
                e.currentTarget.value === '' ? undefined : Number(e.currentTarget.value),
              )}
          />
        </label>
      {/if}
    </div>
    <div class="actions">
      <span class="label"
        >{t('encounter.actions')}<InfoTip
          markdown={`${t('encounter.actionsHelp')}\n${t('encounter.freeHelp')}`}
        /></span
      >
      <div class="ticks">
        {#each actions as id (id)}
          <div class="tick">
            <label class="check">
              <input
                type="checkbox"
                checked={isChosen(id)}
                {disabled}
                onchange={(e) => toggle(id, e.currentTarget.checked)}
              />
              {actionName(id)}
              <code>actions.{id}</code>
            </label>
            <!-- Only one open in a fight can be free in it (a fight in turns). -->
            {#if isChosen(id) && by !== 'none'}
              <label class="check free">
                <input
                  type="checkbox"
                  checked={isFree(id)}
                  {disabled}
                  onchange={(e) => toggleFree(id, e.currentTarget.checked)}
                />
                {t('encounter.free')}
              </label>
            {/if}
          </div>
        {:else}
          <p class="help">{t('encounter.noActions')}</p>
        {/each}
      </div>
      {#if freeIds.length}
        <label class="most">
          <span>{t('encounter.freeMost')}<InfoTip markdown={t('encounter.freeMostHelp')} /></span>
          <input
            type="text"
            value={String(free.most ?? '')}
            placeholder="1"
            {disabled}
            onchange={(e) => setMost(e.currentTarget.value.trim())}
          />
        </label>
      {/if}
    </div>
    <div class="ends">
      <span class="label">{t('encounter.ends')}<InfoTip markdown={t('encounter.endsHelp')} /></span>
      <ConditionEditor
        value={raw.ends}
        suggestions={hints}
        locale={getLocale()}
        {disabled}
        label={t('encounter.ends')}
        onchange={(c) => set('ends', c)}
      />
    </div>
    <div class="ends">
      <span class="label"
        >{t('encounter.aimWhere')}<InfoTip markdown={t('encounter.aimWhereHelp')} /></span
      >
      <ConditionEditor
        value={raw.aimWhere}
        suggestions={hints}
        locale={getLocale()}
        {disabled}
        label={t('encounter.aimWhere')}
        onchange={(c) => set('aimWhere', c)}
      />
    </div>
    {#if by !== 'none'}
      <div class="ends">
        <span class="label"
          >{t('encounter.skip')}<InfoTip markdown={t('encounter.skipHelp')} /></span
        >
        <ConditionEditor
          value={raw.skip}
          suggestions={hints}
          locale={getLocale()}
          {disabled}
          label={t('encounter.skip')}
          onchange={(c) => set('skip', c)}
        />
      </div>
    {/if}
    <div class="ends">
      <span class="label"
        >{t('encounter.position')}<InfoTip markdown={t('encounter.positionHelp')} /></span
      >
      {#each positions as p, i (i)}
        <div class="position">
          <select
            value={p.condition}
            {disabled}
            aria-label={t('encounter.positionCondition')}
            onchange={(e) =>
              setPositions(
                positions.map((q, j) => (j === i ? { ...q, condition: e.currentTarget.value } : q)),
              )}
          >
            {#if !conditions.includes(p.condition)}<option value={p.condition}>{p.condition}</option
              >{/if}
            {#each conditions as c (c)}<option value={c}>{conditionName(c)}</option>{/each}
          </select>
          <select
            value={p.tone ?? ''}
            {disabled}
            aria-label={t('encounter.positionTone')}
            onchange={(e) =>
              setPositions(
                positions.map((q, j) =>
                  j === i
                    ? {
                        condition: q.condition,
                        ...(e.currentTarget.value && { tone: e.currentTarget.value }),
                      }
                    : q,
                ),
              )}
          >
            <option value="">{t('encounter.toneNone')}</option>
            {#each ['good', 'warning', 'danger', 'accent'] as tone (tone)}
              <option value={tone}>{t(`encounter.tones.${tone}` as 'encounter.tones.good')}</option>
            {/each}
          </select>
          <button
            type="button"
            {disabled}
            onclick={() => setPositions(positions.filter((_, j) => j !== i))}
            >{t('encounter.positionRemove')}</button
          >
        </div>
      {/each}
      {#if conditions.length}
        <button
          type="button"
          class="button add"
          {disabled}
          onclick={() => setPositions([...positions, { condition: conditions[0] }])}
          >{t('encounter.positionAdd')}</button
        >
      {:else}
        <p class="help">{t('encounter.positionNoSheet')}</p>
      {/if}
    </div>
    <div class="ends">
      <label class="standoff">
        <span>{t('encounter.tracks')}<InfoTip markdown={t('encounter.tracksHelp')} /></span>
        <input
          type="checkbox"
          checked={!!tracks}
          disabled={disabled || !itemFields.length}
          onchange={(e) =>
            setTracks(
              e.currentTarget.checked
                ? { where: { 'item.tags': '' }, main: itemFields[0] ?? '' }
                : undefined,
            )}
        />
      </label>
      {#if !itemFields.length}
        <p class="help">{t('encounter.tracksNoFields')}</p>
      {:else if tracks}
        <span class="label">{t('encounter.tracksWhere')}</span>
        <ConditionEditor
          value={tracks.where}
          suggestions={{ ...hints, 'item.tags': [], 'item.about': [] }}
          locale={getLocale()}
          {disabled}
          label={t('encounter.tracksWhere')}
          onchange={(c) => setTracks({ ...tracks, where: c ?? {} })}
        />
        <label class="standoff">
          <span>{t('encounter.tracksMain')}</span>
          <select
            value={String(tracks.main ?? '')}
            {disabled}
            onchange={(e) => setTracks({ ...tracks, main: e.currentTarget.value })}
          >
            {#each itemFields as f (f)}<option value={f}>{fieldName(f)}</option>{/each}
          </select>
        </label>
        <span class="label">{t('encounter.tracksGlance')}</span>
        <div class="position">
          {#each itemFields.filter((f) => f !== tracks.main) as f (f)}
            <label
              ><input
                type="checkbox"
                checked={trackGlance.includes(f)}
                {disabled}
                onchange={(e) => {
                  const next = e.currentTarget.checked
                    ? [...trackGlance, f]
                    : trackGlance.filter((g) => g !== f)
                  const out: Raw = { ...tracks, glance: next }
                  if (!next.length) delete out.glance
                  setTracks(out)
                }}
              />
              {fieldName(f)}</label
            >
          {/each}
        </div>
      {/if}
    </div>
    {#if !embedded}<div class="ends">
        <label class="standoff">
          <span>{t('encounter.standoff')}<InfoTip markdown={t('encounter.standoffHelp')} /></span>
          <select
            value={standoffKey}
            {disabled}
            onchange={(e) => {
              const key = e.currentTarget.value
              const { when } = standoff
              set(
                'standoff',
                key ? { ...(when !== undefined && { when }), [key]: standoffIds } : undefined,
              )
            }}
          >
            <option value="">{t('encounter.standoffNone')}</option>
            <option value="closes">{t('encounter.standoffCloses')}</option>
            <option value="allows">{t('encounter.standoffAllows')}</option>
          </select>
        </label>
        {#if standoffKey}
          <div class="ticks">
            {#each actions as id (id)}
              <label class="check">
                <input
                  type="checkbox"
                  checked={inStandoff(id)}
                  {disabled}
                  onchange={(e) =>
                    set('standoff', {
                      ...standoff,
                      [standoffKey]: [
                        ...standoffIds.filter((a) => a !== id && a !== `actions.${id}`),
                        ...(e.currentTarget.checked ? [`actions.${id}`] : []),
                      ],
                    })}
                />
                {actionName(id)}
                <code>actions.{id}</code>
              </label>
            {/each}
          </div>
          <span class="label"
            >{t('encounter.standoffWhen')}<InfoTip
              markdown={t('encounter.standoffWhenHelp')}
            /></span
          >
          <ConditionEditor
            value={standoff.when}
            suggestions={hints}
            locale={getLocale()}
            {disabled}
            label={t('encounter.standoffWhen')}
            onchange={(c) => {
              const next: Raw = { ...standoff }
              if (c === undefined) delete next.when
              else next.when = c
              set('standoff', next)
            }}
          />
        {/if}
      </div>{/if}
    <label class="check">
      <input
        type="checkbox"
        checked={raw.whole === true}
        {disabled}
        onchange={(e) => set('whole', e.currentTarget.checked ? true : undefined)}
      />
      <span>{t('encounter.whole')}<InfoTip markdown={t('encounter.wholeHelp')} /></span>
    </label>
  {/if}
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 12px;
    color: var(--text-muted);
  }

  label.check {
    flex-direction: row;
    gap: 8px;
    align-items: center;
    font-size: 13px;
    color: var(--text);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 14px;
    align-items: start;
  }

  .actions,
  .ends {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .ticks {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 4px 14px;
  }

  .tick {
    display: flex;
    flex-wrap: wrap;
    gap: 0 14px;
    align-items: center;
  }

  label.check.free {
    font-size: 12px;
    color: var(--text-muted);
  }

  .standoff {
    max-width: 320px;
  }

  .position {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .add {
    align-self: flex-start;
  }

  .most {
    max-width: 260px;
    margin-top: 6px;
  }

  .ticks code {
    font-size: 11px;
    color: var(--text-muted);
  }

  .label {
    font-size: 12px;
    color: var(--text-muted);
  }

  .help {
    margin: 0;
    color: var(--text-muted);
  }
</style>
