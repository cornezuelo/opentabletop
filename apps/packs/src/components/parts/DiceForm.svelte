<script lang="ts">
  import type { TravelSystem } from '@open-tabletop/session'
  import { dieShape, DieFace, InfoTip } from '@open-tabletop/ui-kit'
  import { t } from '../../lib/i18n'
  import { library } from '../../lib/packs.svelte'
  import type { PartDoc } from '../../lib/partDoc.svelte'
  import RecordRows from '../forms/RecordRows.svelte'

  /**
   * A die of a pack's own (`kind: dice`): its name, how many faces, and the faces that aren't
   * just their number: what each counts, its marks, what's drawn on it and its name. Its faces
   * drawn below as the dice tray draws them.
   */
  let { doc, system }: { doc: PartDoc; system: TravelSystem } = $props()

  const data = $derived(doc.data())
  const disabled = $derived(!doc.editable)
  const sides = $derived(typeof data.sides === 'number' ? data.sides : 6)
  type Face = { value?: number; marks?: string | string[]; show?: string }
  const faces = $derived((data.faces ?? {}) as Record<string, Face>)
  /** Faces not written yet, offered as new rows. */
  const free = $derived(
    Array.from({ length: sides }, (_, i) => String(i + 1)).filter((n) => !(n in faces)),
  )
  /** Every mark the system's dice use, offered as a face's marks. */
  const marks = $derived(
    [
      ...new Set(
        [...library.registry.dice.values()]
          .filter((d) => system.packs.includes(d.pack))
          .flatMap((d) => d.faces.flatMap((f) => f.marks ?? [])),
      ),
    ].sort(),
  )
  /** How it's written in a roll of its own pack: `1d(dice.feat)`. */
  const written = $derived(`1d(dice.${typeof data.id === 'string' ? data.id : ''})`)
</script>

<div class="form-stack">
  <section class="head">
    <label>
      <span>{t('diceForm.name')}<InfoTip text={t('diceForm.nameHelp')} /></span>
      <input
        type="text"
        value={doc.text('', data.name, ['name'])}
        placeholder={doc.translating ? doc.baseText(data.name) : ''}
        {disabled}
        onchange={(e) => doc.setText('', ['name'], data.name, ['name'], e.currentTarget.value)}
      />
    </label>
    <label>
      <span>{t('diceForm.sides')}<InfoTip markdown={t('diceForm.sidesHelp')} /></span>
      <input
        type="number"
        min="2"
        max="100"
        step="1"
        class="small"
        value={sides}
        {disabled}
        onchange={(e) => {
          const n = Math.round(Number(e.currentTarget.value))
          if (n >= 2 && n <= 100) doc.edit('', ['sides'], n)
        }}
      />
    </label>
    <p class="written"><code>{written}</code><InfoTip markdown={t('diceForm.writtenHelp')} /></p>
  </section>

  <section>
    <h3>{t('diceForm.faces')}<InfoTip markdown={t('diceForm.facesHelp')} /></h3>
    <RecordRows
      {doc}
      at={['faces']}
      idLabel={t('diceForm.face')}
      suggestions={free}
      template={{}}
      cards={false}
      columns={[
        {
          field: 'value',
          label: t('diceForm.value'),
          help: t('diceForm.valueHelp'),
          type: 'number',
        },
        {
          field: 'marks',
          label: t('diceForm.marks'),
          help: t('diceForm.marksHelp'),
          type: 'list',
          choices: marks,
        },
        { field: 'show', label: t('diceForm.show'), help: t('diceForm.showHelp'), type: 'text' },
        {
          field: 'name',
          label: t('diceForm.faceName'),
          help: t('diceForm.faceNameHelp'),
          type: 'text',
        },
      ]}
    />
  </section>

  <section>
    <h3>{t('diceForm.preview')}</h3>
    <div class="preview">
      {#each { length: sides }, i (i)}
        {@const face = faces[String(i + 1)]}
        {@const shown = face?.show ?? String(face?.value ?? i + 1)}
        <DieFace
          shape={dieShape(sides)}
          sides=""
          face={shown}
          marked={!!face?.marks?.length}
          label={t('diceForm.faceLabel', { n: i + 1, shown })}
        />
      {/each}
    </div>
  </section>
</div>

<style>
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 12px;
  }

  .head label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 13px;
    color: var(--text-muted);
  }

  .small {
    width: 5em;
  }

  .written {
    margin: 0;
  }

  .preview {
    --die: 34px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
