<script lang="ts">
  import { translator } from './i18n'

  /**
   * The rows of a table rolled as a character is made, the one that came up marked: the
   * player may take another instead of rolling.
   */
  let {
    id,
    rows,
    row,
    only = false,
    legend,
    locale,
    onpick,
  }: {
    /** The step's table, to tell its rows from another's. */
    id: string
    rows: readonly { id: string; text: string }[]
    /** The row that came up, or was taken. */
    row?: string
    /** Only chosen: nothing is rolled. */
    only?: boolean
    /** What it's headed with (absent: the app's words for rows to take). */
    legend?: string
    locale: string
    onpick: (row: string) => void
  } = $props()

  const t = $derived(translator(() => locale))
</script>

<fieldset class="rows">
  <legend class="overline">{legend ?? t(only ? 'wizard.chooseRow' : 'wizard.orChoose')}</legend>
  <ul>
    {#each rows as r (r.id)}
      <li>
        <label>
          <input
            type="radio"
            name="row-{id}"
            checked={r.id === row}
            onchange={() => onpick(r.id)}
          />
          <span>{r.text}</span>
        </label>
      </li>
    {/each}
  </ul>
</fieldset>

<style>
  .rows {
    margin: 0;
    padding: 8px 12px 10px;
    border: 1px solid var(--panel-border);
    border-radius: 8px;
  }

  legend {
    padding: 0 4px;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr));
    gap: 4px 16px;
    margin: 4px 0 0;
    padding: 0;
    list-style: none;
  }

  label {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    cursor: pointer;
  }

  input {
    margin-top: 3px;
  }

  /* Rounds a finger can hit. */
  @media (pointer: coarse) {
    input {
      width: 20px;
      height: 20px;
      margin-top: 0;
    }
  }
</style>
