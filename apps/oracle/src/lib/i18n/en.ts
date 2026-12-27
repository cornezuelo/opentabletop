import { vocabulary } from '@open-tabletop/ui-kit'
/** Reference dictionary: its shape defines the message keys. */
export const en = {
  app: {
    title: vocabulary.en.apps.oracle,
    tagline: 'Roll the random tables, generators, oracles and decks of your packs.',
  },
  shortcuts: {
    packs: 'Your packs',
    rolling: 'Rolling',
    rollAgain: 'Roll the open table again, or draw a card from the open deck',
  },
  nav: {
    played: 'what you play',
    playedHelp:
      'The system being played: the campaign’s, or the last one played in any app. Its packs come first, then Core, then the rest, folded.',
    nothingToRoll:
      'Packs with nothing to roll (pictures, rules alone) aren’t listed here: they’re in Packs.',
    // A phone's tabs at the bottom: one pane at a time.
    paneList: 'Tables',
    paneView: 'Roll',
    paneHistory: 'History',
    closeHelp: 'Close',
    openPacks: 'Packs ↗',
    new: 'New',
    newHelp:
      'Make a table, oracle, generator or deck of your own, roll it here. Whole packs and systems are made in Packs.',
    favorites: 'Favorites',
    favorite: 'Favorite: pinned on top of the list (also in Map)',
    help: 'Help and manual',
    undo: 'Undo the last change to your packs',
    redo: 'Redo',
    showSidebar: 'Show the pack list',
    hideSidebar: 'Hide the pack list (more room)',
    showHistory: 'Show the history',
    hideHistory: 'Hide the history (more room)',
    showHelp: 'Show the help',
    hideHelp: 'Hide the help (more room)',
    search: 'Search tables…',
    noResults: 'Nothing matches.',
    problems: '{count} problems',
  },
  kinds: vocabulary.en.kinds,
  origin: {
    edited: 'edited',
    personal: 'personal use',
    updated: 'update',
  },
  originTips: {
    edited: 'Your edited copy of a bundled pack; it replaces the bundled one.',
    personal: 'Personal-use content from packs-private/: don’t share or publish it.',
    updated:
      'The bundled version of this pack changed since you made your copy: open the pack to take or keep each change.',
  },
  campaign: {
    title: vocabulary.en.terms.campaign,
    open: vocabulary.en.campaign.open,
    none: 'No campaign',
    help: "Where hand rolls keep their decks, once-only results and history: the campaign you're playing, chosen in **Playing** at the top (shared by every app).\n• **No campaign** — the Oracle's own, kept in this browser\n• a campaign — shared with its maps and trips: a card drawn here is gone on that map's trips too, and the rolls show in its Oracle panel\nYour seed (Preferences) stays this browser's own either way.",
  },
  /** A result that brings people: a scene with them in the campaign (Campaign's Scenes). */
  scene: {
    open: 'Open a scene ↗',
    noCampaign: 'A scene with them needs a campaign: choose one in Playing, at the top.',
    help: "This result brings people (effects like `present.wolf: 3`). **Open a scene ↗** makes a scene with them in the campaign you're playing, in the Campaign app: a fight (or any moment) without a trip, with the campaign's cast facing them, played turn by turn if the system's fights go in turns. Rolled here they're only words; in a scene they're characters with their own values.",
  },
  prefs: {
    seed: 'Seed for rolls',
    seedPlaceholder: 'Empty: at random',
    seedHelp:
      'Any word or number makes the rolls repeatable: the same seed gives the same results to the same rolls, in the same order.\n• `grey-marches-1` — your first session; **New session** in the history starts it over\n• share the seed of a session and someone else can replay it\nEmpty: rolls at random. Kept with the history in this browser.',
    packs: 'Packs in the list',
    packsHelp:
      'Untick the packs you don’t use to leave them out of the list on the left.\nThey still load: other packs’ tables that roll on them and the other apps keep using them. Favorites stay pinned.',
  },
  welcome: {
    recent: 'Rolled last',
    played: 'What you play',
    all: 'All {n} →',
    title: vocabulary.en.apps.oracle,
    body: 'Pick a table, generator, oracle or deck on the left to roll it. **New ▾**, above, makes one of your own; **Edit** on a table of yours changes it here. Whole packs and systems are made in the Packs app (**Packs ↗**).',
  },
  defView: {
    made: 'How it works',
    madeHint: 'its id and its file, where it’s rolled from, Edit',
    edit: 'Edit',
    back: '← Roll it',
  },
  pack: {
    open: 'Open in Packs ↗',
    nothing: 'Nothing here to roll: what it holds is in the Packs app.',
  },
  defActions: {
    duplicate: 'Duplicate',
    duplicateHelp: 'Make a copy in this pack (as `<id>-copy`) to use as a starting point.',
    copyTo: 'Copy to…',
    copyToHelp:
      "Copy into one of your packs, with its translations. References to this pack's tables keep working (`grey-marches/ruins`).",
    copied: 'Copied as {id}',
  },
  storage: { full: 'Browser storage is full: export your packs to keep them safe.' },
  common: { cancel: 'Cancel', ok: 'OK', close: 'Close' },
}
