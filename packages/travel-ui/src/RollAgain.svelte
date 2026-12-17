<script lang="ts">
  import { DieFace, drawRoll } from '@open-tabletop/ui-kit'
  import { rollDice, type DicePicked, type RollOffer } from '@open-tabletop/session'
  import { translator } from './i18n'

  /**
   * Rolling again (an action's `reroll:`): a **↻ <action>** button for each way the system
   * offers to roll again one of the last step's rolls. One roll and no dice to pick, a click
   * rolls it again; else it opens what to choose: the roll, and with `dice: chosen` the dice of
   * it, or of any of its check's rolls shown together (an action die and a challenge die), the
   * others staying as they came. The host plays it (`onreroll`).
   */
  let {
    offers,
    locale,
    actionName,
    rollName,
    whoName,
    onreroll,
  }: {
    offers: RollOffer[]
    locale: string
    /** An action's name in words. */
    actionName: (id: string) => string
    /** What a roll was for, in words (its label, else its table's name). */
    rollName: (offer: RollOffer) => string
    /** A member's name. */
    whoName: (id: string) => string
    onreroll: (offer: RollOffer, picked?: DicePicked[]) => void
  } = $props()

  const t = translator(() => locale)

  /**
   * The ways offered, each with its rolls in the order the rules list them: those whose dice
   * are picked grouped by their check (`checks`), the dice of any of them picked at once.
   */
  const ways = $derived(
    [...new Set(offers.map((o) => o.action))].map((action) => {
      const mine = offers.filter((o) => o.action === action)
      const picking = mine.filter((o) => diceOf(o))
      return {
        action,
        offers: mine,
        whole: mine.filter((o) => !diceOf(o)),
        checks: [...new Set(picking.map((o) => o.roll.check))].map((check) =>
          picking.filter((o) => o.roll.check === check),
        ),
      }
    }),
  )
  /** The way whose choices are open, if any, and the dice picked of each roll. */
  let open = $state<string | undefined>()
  let picked = $state<Record<string, number[]>>({})
  const keyOf = (o: RollOffer) => `${o.roll.check}|${o.roll.roll}`
  $effect(() => {
    // The offers changed (rolled again, the trip went on): what was open closes.
    void offers
    open = undefined
    picked = {}
  })

  /** The dice picked of a check's rolls, and the roll first picked (whose way pays). */
  function pickedOf(check: RollOffer[]): { first?: RollOffer; picked: DicePicked[] } {
    const with_ = check.filter((o) => picked[keyOf(o)]?.length)
    return {
      first: with_[0],
      picked: with_.map((o) => ({ roll: o.roll.roll, dice: picked[keyOf(o)]! })),
    }
  }

  function take(way: { action: string; offers: RollOffer[] }) {
    const [only] = way.offers
    if (way.offers.length === 1 && !only!.chooses) return onreroll(only!)
    open = open === way.action ? undefined : way.action
  }

  function toggle(o: RollOffer, i: number) {
    const now = picked[keyOf(o)] ?? []
    picked = {
      ...picked,
      [keyOf(o)]: now.includes(i) ? now.filter((d) => d !== i) : [...now, i].sort(),
    }
  }

  /** A roll's dice as drawn, when the player may pick among them (one draw each). */
  const diceOf = (o: RollOffer) => {
    if (!o.chooses || !rollDice(o.roll.result)) return undefined
    return drawRoll(o.roll.result).parts.flatMap((p) => (p.kind === 'dice' ? p.dice : []))
  }
</script>

{#if ways.length}
  <div class="again">
    {#each ways as way (way.action)}
      <button
        type="button"
        class="button way"
        aria-expanded={open === way.action}
        onclick={() => take(way)}>↻ {actionName(way.action)}</button
      >
    {/each}
    {#each ways.filter((w) => w.action === open) as way (way.action)}
      <div class="choices" role="group" aria-label={actionName(way.action)}>
        {#if way.checks.length + way.whole.length > 1}<p class="overline">
            {t('rollAgain.choose')}
          </p>{/if}
        {#each way.checks as check (check[0]!.roll.check)}
          {@const chosen = pickedOf(check)}
          <div class="roll">
            {#each check as o (keyOf(o))}
              {@const dice = diceOf(o)!}
              <div class="pick">
                <span class="what">{rollName(o)}</span>
                <div class="dice">
                  {#each dice as die, i (i)}
                    <button
                      type="button"
                      class="die"
                      class:picked={picked[keyOf(o)]?.includes(i)}
                      aria-pressed={!!picked[keyOf(o)]?.includes(i)}
                      onclick={() => toggle(o, i)}
                    >
                      <DieFace
                        shape={die.shape}
                        sides={die.sides}
                        face={die.face}
                        label={`d${die.sides}: ${die.face}`}
                        dropped={!picked[keyOf(o)]?.includes(i)}
                      />
                    </button>
                  {/each}
                </div>
              </div>
            {/each}
            <p class="hint">
              {t('rollAgain.dice')}
              {#if (chosen.first ?? check[0])!.who !== undefined}
                {t('rollAgain.pays', { name: whoName((chosen.first ?? check[0])!.who!) })}
              {/if}
            </p>
            <button
              type="button"
              class="button primary"
              disabled={!chosen.first}
              onclick={() => chosen.first && onreroll(chosen.first, chosen.picked)}
              >↻ {t('rollAgain.go')}</button
            >
          </div>
        {/each}
        {#each way.whole as o (keyOf(o))}
          <div class="roll">
            <span class="what">
              {rollName(o)}
              <strong>{o.roll.result.total}</strong>
              {#if o.roll.byHand}<small>({t('rollAgain.byHand')})</small>{/if}
            </span>
            {#if o.who !== undefined}<span class="hint"
                >{t('rollAgain.pays', { name: whoName(o.who) })}</span
              >{/if}
            <button type="button" class="button primary" onclick={() => onreroll(o)}
              >↻ {t('rollAgain.go')}</button
            >
          </div>
        {/each}
      </div>
    {/each}
  </div>
{/if}

<style>
  .again {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: flex-start;
  }

  .way {
    padding: 5px 10px;
    font-size: 12px;
    white-space: nowrap;
    cursor: pointer;
  }

  .choices {
    display: flex;
    flex-basis: 100%;
    flex-direction: column;
    gap: 8px;
    padding: 8px 10px;
    border: 1px solid var(--panel-border);
    border-radius: 8px;
  }

  .roll {
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-items: flex-start;
  }

  .what strong {
    margin-left: 4px;
  }

  /* One roll of a check whose dice are picked: its name, then its dice, on one line. */
  .pick {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  .pick .what {
    min-width: 8em;
  }

  .dice {
    --die: 34px;

    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .die {
    padding: 2px;
    cursor: pointer;
    background: none;
    border: 2px solid transparent;
    border-radius: 8px;
  }

  .die.picked {
    border-color: var(--accent);
  }
</style>
