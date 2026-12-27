<script lang="ts">
  import { campaignPlace, type RosterPlace } from '@open-tabletop/session'
  import { listCampaigns } from '@open-tabletop/storage'
  import { InfoTip, playing, Select } from '@open-tabletop/ui-kit'
  import { t } from '../lib/i18n'

  /**
   * The campaign a character made here goes into: the one being played, another, or none
   * (`initial`: one chosen before, by id, `''` for none).
   */
  // Only said to whoever mounts it, by its binding.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars, no-useless-assignment
  let { place = $bindable(), initial }: { place?: RosterPlace; initial?: string } = $props()

  let campaigns = $state<{ id: string; name: string }[]>([])
  // svelte-ignore state_referenced_locally
  let chosen = $state<string | undefined>(initial)
  $effect(() => {
    void listCampaigns()
      .then((list) => (campaigns = list.map((c) => ({ id: c.id, name: c.name }))))
      .catch(() => {})
  })
  const found = $derived(campaigns.find((c) => c.id === (chosen ?? playing.id)))
  $effect(() => {
    place = found && campaignPlace(found.id, found.name || t('character.untitledCampaign'))
  })
</script>

{#if campaigns.length}
  <div class="field">
    <span>{t('new.campaign')}<InfoTip markdown={t('new.campaignHelp')} /></span>
    <Select
      wide
      label={t('new.campaign')}
      value={found?.id ?? ''}
      options={[
        { value: '', label: t('character.noCampaign') },
        ...campaigns.map((c) => ({
          value: c.id,
          label: c.name || t('character.untitledCampaign'),
        })),
      ]}
      onchange={(v) => (chosen = v)}
    />
  </div>
{/if}
