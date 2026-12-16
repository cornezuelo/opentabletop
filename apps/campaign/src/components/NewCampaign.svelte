<script lang="ts">
  import { DateInput } from '@open-tabletop/campaign-ui'
  import {
    characterPicture,
    CharacterWizardDialog,
    Face,
    type Made,
  } from '@open-tabletop/character-ui'
  import { calendarOf, systemName } from '@open-tabletop/session'
  import {
    appUrl,
    busy as busyButton,
    InfoTip,
    Markdown,
    playIn,
    readLastSystem,
    rememberSystem,
    tooltip,
  } from '@open-tabletop/ui-kit'
  import { localize } from '@open-tabletop/session'
  import WhereChoice from './WhereChoice.svelte'
  import { campaigns, newCampaign } from '../lib/campaign.svelte'
  import { getLocale, t } from '../lib/i18n'
  import { go } from '../lib/nav.svelte'
  import { library, systems } from '../lib/packs.svelte'
  import { bringPlayers, freeCharacters, playUrl, type Player, type Where } from '../lib/start'

  /**
   * Starts a campaign, from choosing the game to playing it: which game, who plays, where,
   * and its name and world, all with a default, so **Play** alone does it. **Create without
   * playing yet** leaves the rest for its Overview to ask. `first`: none kept yet, so it's
   * the first thing the app offers.
   */
  let { first = false }: { first?: boolean } = $props()

  const last = readLastSystem()
  let system = $state(systems.list.find((s) => s.id === last)?.id ?? systems.list[0]?.id ?? '')
  let name = $state('')
  let busy = $state(false)
  const chosen = $derived(systems.get(system))
  /** What the game is, its first paragraph: the rest is for who edits it. */
  const about = $derived(
    (localize(chosen.description, getLocale(), chosen.locale) ?? '').split(/\n\s*\n/)[0],
  )
  const fullName = $derived(name.trim() || systemName(chosen, getLocale()))

  /** Who plays: each a new character (its name, maybe none yet) or one of the roster. */
  let players = $state<Player[]>([{ name: '' }])
  const free = $derived(freeCharacters(chosen))
  const entryOf = (id: string) => free.find((e) => e.character.id === id)?.character
  const nameOf = (p: Player, i: number) =>
    'id' in p
      ? entryOf(p.id)?.name || p.id
      : p.name.trim() || t('start.unnamedPlayer', { n: i + 1 })
  const toBring = $derived(
    free.filter((e) => !players.some((p) => 'id' in p && p.id === e.character.id)),
  )
  function bring(id: string) {
    const empty = players.findIndex((p) => 'name' in p && !p.name.trim())
    if (empty >= 0) players[empty] = { id }
    else players.push({ id })
  }
  function chooseSystem(id: string) {
    system = id
    // Those of the roster are of the other game: the names written stay.
    // Those made step by step were made with the other game's sheet: their names stay.
    players = players.flatMap((p) => ('name' in p ? [{ name: p.name }] : []))
    if (!players.length) players = [{ name: '' }]
  }

  /** The new player being made step by step (`CharacterWizardDialog`), by its place. */
  let making = $state<number>()

  let where = $state<Where>()
  const whereName = $derived(
    where && ('map' in where ? where.map.name : t(`start.where.${where.kind}`)),
  )

  /** What's chosen, after the campaign's name. */
  const summary = $derived(
    [
      chosen.sheet && (players.length ? players.map(nameOf).join(', ') : t('start.noPlayers')),
      whereName,
    ]
      .filter(Boolean)
      .map((said) => `· ${said}`)
      .join(' '),
  )

  const calendar = $derived(calendarOf(chosen))
  const factions = $derived(Object.keys(chosen.factions?.def.factions ?? {}).length)
  // Each system's calendar starts on its own first morning, until another day is chosen.
  let start = $derived(calendar.at(1, '06:00'))
  let clock = $state(true)
  let bringFactions = $state(true)

  async function create(play: boolean) {
    if (busy) return
    busy = true
    try {
      rememberSystem(system)
      const id = await newCampaign(fullName, system, {
        ...(clock && { start }),
        factions: bringFactions && factions > 0,
      })
      const kept = campaigns.list.find((c) => c.id === id)?.name ?? fullName
      bringPlayers(
        chosen,
        { id, name: kept },
        players.map((p, i) => ('id' in p ? p : { ...p, name: nameOf(p, i) })),
      )
      playIn(id)
      if (play && where) location.href = playUrl(id, where)
      else go({ name: 'campaign', id, tab: 'overview' })
    } finally {
      busy = false
    }
  }
</script>

{#if making !== undefined && players[making] && 'name' in players[making]}
  {@const p = players[making] as { name: string; made?: Made }}
  <CharacterWizardDialog
    system={chosen}
    title={t('start.makeStepByStep')}
    create={t('start.madeCreate')}
    locale={getLocale()}
    oracle={library.engine}
    initial={{
      name: p.name,
      ...(p.made && {
        values: p.made.values ?? {},
        arranged: p.made.arranged ?? {},
        chosen: p.made.chosen,
        seed: p.made.seed,
        ...(p.made.seeds && { seeds: p.made.seeds }),
        ...(p.made.rows && { rows: p.made.rows }),
        ...(p.made.texts && { texts: p.made.texts }),
      }),
    }}
    oncancel={() => (making = undefined)}
    oncreate={(made) => {
      players[making!] = { name: made.name, made }
      making = undefined
    }}
  />
{/if}

<form
  onsubmit={(e) => {
    e.preventDefault()
    void create(true)
  }}
>
  <h1>{first ? t('new.firstTitle') : t('new.title')}</h1>
  {#if first}<div class="intro"><Markdown text={t('new.firstIntro')} /></div>{/if}

  <section>
    <h3><span class="n">1</span>{t('start.game')}</h3>
    <select
      class="game"
      aria-label={t('start.game')}
      value={system}
      onchange={(e) => chooseSystem(e.currentTarget.value)}
    >
      {#each systems.list as s (s.id)}
        <option value={s.id}>{systemName(s, getLocale())}</option>
      {/each}
    </select>
    {#if about}<div class="about"><Markdown text={about} /></div>{/if}
  </section>

  {#if chosen.sheet}
    <section>
      <h3>
        <span class="n">2</span><span
          >{t('start.who')}<InfoTip markdown={t('start.whoHelp')} /></span
        >
      </h3>
      {#each players as p, i (i)}
        {@const entry = 'id' in p ? entryOf(p.id) : undefined}
        <div class="player">
          <span class="face"
            ><Face
              name={nameOf(p, i)}
              icon={entry?.token?.icon}
              picture={entry && characterPicture(entry)}
            /></span
          >
          <span class="grow">
            {#if 'id' in p}
              <b>{nameOf(p, i)}</b><small>{t('start.fromRoster')}</small>
            {:else}
              <input
                type="text"
                aria-label={t('new.name')}
                placeholder={nameOf({ name: '' }, i)}
                bind:value={p.name}
              /><small
                >{p.made ? t('start.madeStepByStep') : t('start.newPlayer')}
                <button type="button" class="link" onclick={() => (making = i)}
                  >{p.made ? t('start.makeAgain') : t('start.makeStepByStep')}</button
                ></small
              >
            {/if}
          </span>
          <button
            type="button"
            class="x"
            aria-label={t('start.removePlayer')}
            use:tooltip={t('start.removePlayer')}
            onclick={() => players.splice(i, 1)}>×</button
          >
        </div>
      {/each}
      <div class="row">
        <button type="button" class="button" onclick={() => players.push({ name: '' })}
          >{t(players.length ? 'start.another' : 'start.aPlayer')}</button
        >
        {#if toBring.length}
          <select
            aria-label={t('start.fromRosterChoose')}
            value=""
            onchange={(e) => {
              const id = e.currentTarget.value
              e.currentTarget.value = ''
              if (id) bring(id)
            }}
          >
            <option value="">{t('start.fromRosterChoose')}</option>
            {#each toBring as e (e.character.id)}
              <option value={e.character.id}>{e.character.name || e.character.id}</option>
            {/each}
          </select>
        {/if}
      </div>
      {#if !players.length}<p class="hint">{t('start.nobody')}</p>{/if}
      {#if players.length > 1}<p class="hint">{t('start.together')}</p>{/if}
    </section>
  {/if}

  <section class:hidden={!where}>
    <h3><span class="n">{chosen.sheet ? 3 : 2}</span>{t('start.whereTitle')}</h3>
    <WhereChoice system={chosen} bind:where />
  </section>

  <details>
    <summary>{t('start.more', { name: fullName })}</summary>
    <div class="more">
      <label class="field">
        <span>{t('new.name')}</span>
        <input type="text" bind:value={name} placeholder={systemName(chosen, getLocale())} />
      </label>
      <label class="check">
        <input type="checkbox" bind:checked={clock} />
        <span>{t('new.clock')}<InfoTip markdown={t('new.clockHelp')} /></span>
      </label>
      {#if clock}
        <div class="field">
          <span>{t('new.start')}</span>
          {#key system}<DateInput {calendar} bind:value={start} locale={getLocale()} />{/key}
        </div>
      {/if}
      {#if factions}
        <label class="check">
          <input type="checkbox" bind:checked={bringFactions} />
          <span
            >{t('new.factions', { count: factions })}<InfoTip
              markdown={t('new.factionsHelp')}
            /></span
          >
        </label>
      {/if}
    </div>
  </details>

  <div class="foot">
    <p>
      <strong>{fullName}</strong>
      {summary}
    </p>
    <button type="button" class="button" disabled={busy} onclick={() => create(false)}
      >{t('start.later')}</button
    >
    {#if where}
      <button class="button primary play" disabled={busy} use:busyButton={busy}
        >{t('start.play')}</button
      >
    {/if}
  </div>
</form>
{#if first}
  <p class="others">
    {t('new.without')}
    <a href={appUrl('oracle')}>{t('apps.oracle')}</a> ·
    <a href={appUrl('characters')}>{t('apps.characters')}</a> ·
    <a href={appUrl('map')}>{t('apps.map')}</a>
  </p>
{/if}

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 22px;
    max-width: 900px;
  }

  h1 {
    margin: 0;
  }

  h3 {
    display: flex;
    gap: 10px;
    align-items: center;
    margin: 0;
  }

  .n {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    font-size: 14px;
    color: var(--accent);
    border: 1px solid var(--accent);
    border-radius: 50%;
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .hidden {
    display: none;
  }

  section > :global(:not(h3)),
  details {
    margin-left: 38px;
  }

  .game {
    width: min(360px, 100% - 38px);
  }

  .intro,
  .about {
    color: var(--text-muted);
  }

  .intro :global(p),
  .about :global(p) {
    max-width: 68ch;
    margin: 0;
  }

  .player,
  .row,
  .check {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  .player {
    padding: 8px 10px;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 8px;
  }

  .face {
    display: flex;
    font-size: 15px;
  }

  .grow {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
  }

  .grow input {
    width: min(260px, 100%);
  }

  small {
    color: var(--text-muted);
  }

  .x {
    padding: 2px 8px;
    font-size: 18px;
    color: var(--text-muted);
    background: none;
    border: none;
    cursor: pointer;
  }

  .x:hover {
    color: var(--text);
  }

  .link {
    padding: 0;
    margin-left: 6px;
    border: none;
    background: none;
    color: var(--accent);
    text-decoration: underline;
    cursor: pointer;
  }

  .row {
    flex-wrap: wrap;
  }

  .hint {
    margin-top: 0;
    margin-bottom: 0;
  }

  summary {
    color: var(--accent);
    cursor: pointer;
  }

  .more {
    display: flex;
    flex-direction: column;
    gap: 12px;
    max-width: 420px;
    margin-top: 10px;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .foot {
    position: sticky;
    bottom: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    padding: 12px 0;
    background: var(--bg);
    border-top: 1px solid var(--panel-border);
  }

  .foot p {
    flex: 1 1 240px;
    margin: 0;
  }

  .play {
    font-weight: 600;
    color: var(--bg);
    background: var(--accent);
  }

  .others {
    margin: 24px 0 0;
    font-size: 13px;
    color: var(--text-muted);
  }

  .others a {
    color: var(--accent);
  }

  @media (max-width: 700px) {
    section > :global(:not(h3)),
    details {
      margin-left: 0;
    }

    .game {
      width: 100%;
    }
  }
</style>
