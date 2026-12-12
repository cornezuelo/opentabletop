<script lang="ts">
  import { InfoTip } from '@open-tabletop/ui-kit'
  import { t } from '../../lib/i18n'
  import type { PartDoc } from '../../lib/partDoc.svelte'
  import RecordRows from '../forms/RecordRows.svelte'
  import { manifestOf } from '@open-tabletop/pack-ui/packs'
  import type { TravelSystem } from '@open-tabletop/session'
  import { contextSuggestions } from '@open-tabletop/session'
  import { library } from '../../lib/packs.svelte'
  import { usesFor } from '../../lib/usage'

  /** Roll modes (`kind: roll-modes`) as rows: how many times a roll is made and which is kept. */
  let { doc, system }: { doc: PartDoc; system: TravelSystem } = $props()
  /** Their pack, which their full ids (`core/advantage`) name. */
  const pack = $derived(library.pack(doc.root))
  const packId = $derived(pack ? manifestOf(pack).id : doc.root)

  /** What a mode's own conditions read: whoever rolls among the rest. */
  const hints = $derived(contextSuggestions(library.registry, {}, { roller: true }))
  const modes = $derived(Object.keys((doc.data().modes ?? {}) as Record<string, unknown>))
</script>

<section>
  <h3>{t('modes.title')}<InfoTip text={t('modes.help')} /></h3>
  <RecordRows
    {doc}
    at={['modes']}
    uses={{ of: (id) => usesFor(system, { kind: 'roll-mode', id: `${packId}/${id}` }), system }}
    idLabel={t('forms.id')}
    suggestions={['advantage', 'disadvantage', 'careful']}
    template={{ repeat: 2, keep: 'highest' }}
    columns={[
      { field: 'name', label: t('modes.name'), type: 'text' },
      {
        field: 'description',
        label: t('forms.description'),
        help: t('forms.descriptionHelp'),
        type: 'text',
      },
      {
        field: 'repeat',
        label: t('modes.repeat'),
        help: t('modes.repeatHelp'),
        type: 'number',
        min: 1,
      },
      {
        field: 'extra',
        label: t('modes.extra'),
        help: t('modes.extraHelp'),
        type: 'number',
        min: 1,
      },
      {
        field: 'swap',
        label: t('modes.swap'),
        help: t('modes.swapHelp'),
        type: 'check',
      },
      {
        field: 'keep',
        label: t('modes.keep'),
        help: t('modes.keepHelp'),
        type: 'select',
        choices: ['highest', 'lowest', 'middle'],
      },
      {
        field: 'cancels',
        label: t('modes.cancels'),
        help: t('modes.cancelsHelp'),
        type: 'list',
        choices: modes,
      },
      {
        field: 'when',
        label: t('modes.when'),
        help: t('modes.whenHelp'),
        type: 'condition',
        hints,
      },
      {
        field: 'unless',
        label: t('modes.unless'),
        help: t('modes.unlessHelp'),
        type: 'condition',
        hints,
      },
    ]}
  />
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
</style>
