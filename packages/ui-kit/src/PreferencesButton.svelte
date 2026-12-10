<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getProvider, providers, providerSettings } from '@open-tabletop/note-refs'
  import { notePreferences, setNoteProvider, setNoteSetting } from './notes.svelte'
  import { DICE_ROLLS, dicePreferences, type DiceRolls } from './dicePreferences.svelte'
  import { tooltip } from './tooltip'

  /**
   * A gear in every app's header opening the user's preferences: what every app shares
   * (language, notes app) and, below, the app's own (`children`). All of it is kept in
   * this browser, never in a map, pack or trip.
   */
  let {
    locale,
    locales,
    onlocale,
    title,
    compact = false,
    children,
  }: {
    locale: string
    /** Language code → its name, in that language. */
    locales: Record<string, string>
    onlocale: (locale: string) => void
    /** Heading of the app's own section. */
    title?: string
    compact?: boolean
    children?: Snippet
  } = $props()

  const TEXT = {
    en: {
      button: 'Preferences',
      title: 'Preferences',
      shared: 'Every app',
      sharedHelp: 'Kept in this browser and shared by every OpenTabletop app on this site.',
      language: 'Language',
      notes: 'Notes app',
      ownNotes: 'OpenTabletop Notes',
      notesHelp:
        'Cells, places and other things can link to a note in your notes app; the link only stores the note’s path, and this turns it into an address. OpenTabletop Notes keeps your pages in this browser, by campaign; a link to a page that doesn’t exist yet makes it.',
      settings: {
        silverbullet: { baseUrl: 'SilverBullet URL' },
        obsidian: { vault: 'Vault name' },
      },
      dice: 'Dice and cards move',
      diceHelp:
        'A roll just made shows its dice tumbling for a moment before they settle, and a roll of yours is thrown across a table; a card drawn is dealt from its deck and turned over, and a shuffle is seen. Off, they show at once; they never move when your system asks to reduce motion.',
      diceSound: 'Sounds on the table',
      diceSoundHelp:
        'A thrown die is heard as it bounces, a card as it’s dealt, turned or shuffled. Off, the table is silent.',
      rolls: 'Who rolls the dice',
      rollsHelp:
        'In every trip and scene: the computer rolls everything; you roll your own rolls (the party’s turns in a fight, a check that stops the trip, a table that can give an important result); the foes’ turns too; or everything, an action’s own dice too. A roll of yours waits for the total of your own dice, or is thrown on screen; a draw of yours from a deck waits for the card you draw.',
      rollsWays: {
        computer: 'The computer rolls',
        mine: 'I roll my own rolls',
        foes: 'I roll for the foes too',
        all: 'I roll everything',
      },
      choices: 'The computer makes my choices',
      choicesHelp:
        'Some rolls stop for a choice of yours as they go (a defence chosen as a foe attacks, if your system asks it). On, the computer always takes the choice with the best number, and nothing waits.',
      close: 'Close',
    },
    es: {
      button: 'Preferencias',
      title: 'Preferencias',
      shared: 'Todas las aplicaciones',
      sharedHelp:
        'Se guardan en este navegador y las comparten todas las aplicaciones de OpenTabletop de este sitio.',
      language: 'Idioma',
      notes: 'Aplicación de notas',
      ownNotes: 'Notas de OpenTabletop',
      notesHelp:
        'Las casillas, los lugares y otras cosas pueden enlazar con una nota de tu aplicación de notas; el enlace solo guarda la ruta de la nota, y esto la convierte en una dirección. Notas de OpenTabletop guarda tus páginas en este navegador, por campaña; un enlace a una página que aún no existe la crea.',
      settings: {
        silverbullet: { baseUrl: 'URL de SilverBullet' },
        obsidian: { vault: 'Nombre de la bóveda' },
      },
      dice: 'Los dados y las cartas se mueven',
      diceHelp:
        'Una tirada recién hecha muestra sus dados rodando un momento antes de quedarse quietos, y una tirada tuya se lanza sobre una mesa; una carta robada se reparte desde su mazo y se le da la vuelta, y se ve barajar. Desmarcado, salen al instante; nunca se mueven si tu sistema pide reducir el movimiento.',
      diceSound: 'Sonidos de la mesa',
      diceSoundHelp:
        'Un dado lanzado se oye al rebotar, y una carta al repartirla, darle la vuelta o barajar. Desmarcado, la mesa está en silencio.',
      rolls: 'Quién tira los dados',
      rollsHelp:
        'En todos los viajes y escenas: el ordenador lo tira todo; tú tiras tus tiradas (los turnos del grupo en un combate, una comprobación que detiene el viaje, una tabla que puede dar un resultado importante); también los turnos de los enemigos; o lo tiras todo, también los dados de las acciones. Una tirada tuya espera el total de tus propios dados, o se lanza en pantalla; un robo tuyo de un mazo espera la carta que robes.',
      rollsWays: {
        computer: 'Tira el ordenador',
        mine: 'Tiro mis tiradas',
        foes: 'Tiro también por los enemigos',
        all: 'Lo tiro todo',
      },
      choices: 'El ordenador elige por mí',
      choicesHelp:
        'Algunas tiradas se paran a que elijas algo mientras se hacen (una defensa elegida cuando te ataca un enemigo, si tu sistema lo pide). Marcado, el ordenador toma siempre la opción del mejor número, y nada espera.',
      close: 'Cerrar',
    },
  }
  const text = $derived(TEXT[locale as keyof typeof TEXT] ?? TEXT.en)
  const provider = $derived(getProvider(notePreferences.provider))
  const values = $derived(providerSettings(provider, notePreferences.settings[provider.id]))
  const settingLabel = (key: string) =>
    (text.settings as Record<string, Record<string, string>>)[provider.id]?.[key] ?? key
  let dialog: HTMLDialogElement
</script>

<button
  class="open"
  class:compact
  aria-label={text.button}
  use:tooltip={text.button}
  onclick={() => dialog.showModal()}
>
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3.3h-4l-.4 2.6a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1l.4 2.6h4l.4-2.6c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"
    />
  </svg>
</button>

<dialog class="modal" bind:this={dialog} onclick={(e) => e.target === dialog && dialog.close()}>
  <h2>{text.title}</h2>
  <section>
    <h3>{text.shared}</h3>
    <p>{text.sharedHelp}</p>
    <label>
      <span>{text.language}</span>
      <select value={locale} onchange={(e) => onlocale(e.currentTarget.value)}>
        {#each Object.entries(locales) as [code, name] (code)}
          <option value={code}>{name}</option>
        {/each}
      </select>
    </label>
    <label>
      <span>{text.notes}</span>
      <select value={provider.id} onchange={(e) => setNoteProvider(e.currentTarget.value)}>
        {#each providers as p (p.id)}
          <option value={p.id}>{p.id === 'opentabletop' ? text.ownNotes : p.name}</option>
        {/each}
      </select>
    </label>
    {#each provider.settings as setting (provider.id + setting.key)}
      <label>
        <span>{settingLabel(setting.key)}</span>
        <input
          type="text"
          value={values[setting.key]}
          placeholder={setting.placeholder}
          onchange={(e) => setNoteSetting(provider.id, setting.key, e.currentTarget.value.trim())}
        />
      </label>
    {/each}
    <p>{text.notesHelp}</p>
    <label class="check">
      <input
        type="checkbox"
        checked={dicePreferences.animate}
        onchange={(e) => dicePreferences.setAnimate(e.currentTarget.checked)}
      />
      <span>{text.dice}</span>
    </label>
    <p>{text.diceHelp}</p>
    <label class="check">
      <input
        type="checkbox"
        checked={dicePreferences.sound}
        onchange={(e) => dicePreferences.setSound(e.currentTarget.checked)}
      />
      <span>{text.diceSound}</span>
    </label>
    <p>{text.diceSoundHelp}</p>
    <label>
      <span>{text.rolls}</span>
      <select
        value={dicePreferences.rolls ?? 'computer'}
        onchange={(e) => dicePreferences.setRolls(e.currentTarget.value as DiceRolls)}
      >
        {#each DICE_ROLLS as way (way)}<option value={way}>{text.rollsWays[way]}</option>{/each}
      </select>
    </label>
    <p>{text.rollsHelp}</p>
    <label class="check">
      <input
        type="checkbox"
        checked={dicePreferences.choosesForMe}
        onchange={(e) => dicePreferences.setChoosesForMe(e.currentTarget.checked)}
      />
      <span>{text.choices}</span>
    </label>
    <p>{text.choicesHelp}</p>
  </section>
  {#if children}
    <section>
      {#if title}<h3>{title}</h3>{/if}
      {@render children()}
    </section>
  {/if}
  <button class="close" onclick={() => dialog.close()}>{text.close}</button>
</dialog>

<style>
  .open {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    color: var(--text-muted);
    background: transparent;
    border: 1px solid transparent;
    border-radius: 6px;
    cursor: pointer;
  }

  .open.compact {
    width: 40px;
    height: 40px;
  }

  .open:hover {
    color: var(--accent);
    border-color: var(--panel-border);
  }

  .open svg {
    width: 18px;
    height: 18px;
    fill: currentColor;
    fill-rule: evenodd;
  }

  dialog {
    width: min(460px, calc(100vw - 32px));
    max-height: calc(100vh - 48px);
  }

  h2 {
    margin: 0 0 12px;
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 0;
    border-top: 1px solid var(--panel-border);
  }

  section :global(p) {
    margin: 0;
    font-size: 12px;
    color: var(--text-muted);
  }

  section :global(label) {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 13px;
  }

  section :global(label.check) {
    flex-direction: row;
    align-items: center;
    gap: 8px;
  }

  section :global(select),
  section :global(input[type='text']) {
    width: 100%;
    padding: 5px 8px;
    font: inherit;
    color: var(--text);
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 4px;
  }

  .close {
    float: right;
    padding: 6px 14px;
    color: var(--text);
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }
</style>
