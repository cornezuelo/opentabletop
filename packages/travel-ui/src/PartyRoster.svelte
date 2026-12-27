<script lang="ts">
  import {
    bringParty,
    keepParty,
    partyOf,
    partyTaking,
    rosterEntry,
    samePlace,
    type RosterPlace,
    type SessionState,
    type TravelSystem,
  } from '@open-tabletop/session'
  import { characterUrl, roster, sheetText } from '@open-tabletop/character-ui'
  import { ask, confirmAction, InfoTip, Select, tooltip } from '@open-tabletop/ui-kit'
  import { translator } from './i18n'

  /**
   * The party's own sheet and the roster: **From the roster** brings one of its parties (its
   * members with it), **Keep in the roster** keeps this one; while linked, a link to it.
   */
  let {
    system,
    session,
    locale,
    place,
    onedit,
  }: {
    system: TravelSystem & { partySheet: NonNullable<TravelSystem['partySheet']> }
    session: SessionState
    locale: string
    place: RosterPlace
    onedit: (update: (session: SessionState) => SessionState) => void
  } = $props()

  const t = translator(() => locale)
  const now = () => new Date().toISOString()

  /** The roster party this one is, while the roster says it plays here. */
  const linked = $derived.by(() => {
    const entry = session.partyRef ? rosterEntry(roster.roster, session.partyRef) : undefined
    return entry && samePlace(entry.playing, place) ? entry : undefined
  })
  /** The roster's parties of this sheet, but this one. */
  const available = $derived(
    roster.roster.characters.filter(
      (e) =>
        e.members &&
        e.character.sheet === system.partySheet.id &&
        e.character.id !== linked?.character.id,
    ),
  )

  /** Whether the party comes alone, asked when the trip has others; undefined: it stays. */
  async function comesAlone(id: string): Promise<boolean | undefined> {
    const theirs = rosterEntry(roster.roster, id)?.members ?? []
    const others = (session.members ?? []).filter((m) => !theirs.includes(m.id))
    if (!others.length) return false
    const choice = await ask(
      t('partySheet.othersTitle'),
      t('partySheet.others', { list: others.map((m) => m.name || m.id).join(', ') }),
      [
        { value: 'cancel', label: t('campaign.cancel') },
        { value: 'together', label: t('partySheet.othersStay') },
        { value: 'alone', label: t('partySheet.othersGo'), kind: 'primary' },
      ],
    )
    return !choice || choice === 'cancel' ? undefined : choice === 'alone'
  }

  async function bring(id: string) {
    const alone = await comesAlone(id)
    if (alone === undefined) return
    if (!linked && !(await confirmAction(t('partySheet.replaceConfirm')))) return
    const taking = partyTaking(roster.roster, id, place)
    if (
      taking.length &&
      !(await confirmAction(
        t('partySheet.takeConfirm', {
          list: taking.map((x) => `${x.name} (${x.place})`).join(', '),
        }),
      ))
    )
      return
    onedit((s) => {
      const brought = bringParty(roster.roster, s, id, place, partyOf(system), now(), alone)
      roster.set(brought.roster)
      return brought.session
    })
  }

  function keep() {
    const name =
      session.party?.name || sheetText(system.partySheet.def.name, locale) || t('partySheet.title')
    onedit((s) => {
      const kept = keepParty(roster.roster, s, name, place, now())
      roster.set(kept.roster)
      return kept.session
    })
  }
</script>

<div class="roster">
  {#if linked}
    <span>{t('partySheet.linked', { name: linked.character.name || linked.character.id })}</span>
    <a href={characterUrl(linked.character.id)} target="_blank" rel="noopener"
      >{t('partySheet.open')} ↗</a
    >
  {:else}
    <button class="link" use:tooltip={t('partySheet.keepTip')} onclick={keep}
      >{t('partySheet.keep')}</button
    >
  {/if}
  {#if available.length}
    <div class="from">
      <span>{t('partySheet.fromRoster')}<InfoTip markdown={t('partySheet.fromRosterHelp')} /></span>
      <Select
        label={t('partySheet.fromRoster')}
        value=""
        placeholder={t('members.choose')}
        options={available.map((e) => ({
          value: e.character.id,
          label: e.character.name || e.character.id,
          ...(e.playing && { detail: t('members.playsIn', { place: e.playing.name }) }),
        }))}
        onchange={(id) => id && void bring(id)}
      />
    </div>
  {/if}
</div>

<style>
  .roster {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 10px;
    align-items: end;
    font-size: 12px;
  }

  .roster a,
  .link {
    padding: 0;
    color: var(--accent);
    background: none;
    border: none;
    cursor: pointer;
  }

  .from {
    display: flex;
    flex-direction: column;
    gap: 2px;
    color: var(--text-muted);
  }
</style>
