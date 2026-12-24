<script lang="ts">
  import { isOwnDie, type DiceExpression, type GivenDice } from '@open-tabletop/dice'

  /**
   * The dice of a roll given one by one, as they fell at the player's table: a die of a pack's
   * own picked by its face (what's drawn on it and its name: _👁 the Eye_), any other by its
   * number. `given` is them all once every die has one, else undefined.
   */
  let {
    expression,
    given = $bindable(),
    dieLabel,
    pickLabel = '…',
  }: {
    /** The roll, its dice of a pack's own bound to their faces (`bindDice`). */
    expression: DiceExpression
    given?: GivenDice
    /** Each die's label, by its place from 1 (the caller's words: _Die 2_). */
    dieLabel: (n: number) => string
    /** The empty choice, before a face is picked. */
    pickLabel?: string
  } = $props()

  /** Each term of dice: how many, and what each die may show (its faces, or 1 to its sides). */
  const terms = $derived(
    expression.terms.flatMap((t) => {
      if (t.kind !== 'dice') return []
      const choices = isOwnDie(t.sides)
        ? (t.sides.faces ?? []).map((f, i) => ({
            n: i + 1,
            label: [f.show ?? String(f.value), f.name].filter(Boolean).join(' '),
          }))
        : typeof t.sides === 'number'
          ? Array.from({ length: t.sides }, (_, i) => ({ n: i + 1, label: String(i + 1) }))
          : t.sides === 'F'
            ? [-1, 0, 1].map((n) => ({ n, label: n > 0 ? '+' : n < 0 ? '−' : '0' }))
            : []
      return [{ count: t.count, choices }]
    }),
  )
  // Every die unpicked again whenever the roll changes.
  let picked = $derived<(number | undefined)[][]>(
    terms.map((t) => Array.from({ length: t.count }, () => undefined)),
  )
  const pick = (t: number, i: number, n: number | undefined) => {
    picked = picked.map((d, x) => (x === t ? d.map((v, y) => (y === i ? n : v)) : d))
    const whole = picked.every((d) => d.every((v) => v !== undefined))
    given = whole ? { dice: picked.map((d) => d.map((v) => v!)) } : undefined
  }
</script>

<div class="dice-picker" class:whole={given !== undefined}>
  {#each terms as term, t (t)}
    {#each { length: term.count }, i (i)}
      <label
        >{dieLabel(terms.slice(0, t).reduce((s, x) => s + x.count, 0) + i + 1)}
        <select
          value={picked[t]?.[i] ?? ''}
          onchange={(e) => {
            const v = e.currentTarget.value
            pick(t, i, v === '' ? undefined : Number(v))
          }}
        >
          <option value="">{pickLabel}</option>
          {#each term.choices as c (c.n)}
            <option value={c.n}>{c.label}</option>
          {/each}
        </select>
      </label>
    {/each}
  {/each}
</div>

<style>
  .dice-picker {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 10px;
  }

  label {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
  }
</style>
