<script lang="ts">
  /**
   * The tabs at the bottom of a phone's screen (docs/mobile.md): one for each pane an app
   * has (its list, its view, the Oracle's history…), the one shown lit. Hidden wider than a
   * phone, where every pane is in sight.
   */
  let {
    tabs,
    current,
    onchoose,
  }: {
    tabs: { id: string; label: string; badge?: number }[]
    current: string
    onchoose: (id: string) => void
  } = $props()
</script>

<nav class="pane-tabs">
  {#each tabs as tab (tab.id)}
    <button
      type="button"
      class:current={tab.id === current}
      aria-pressed={tab.id === current}
      onclick={() => onchoose(tab.id)}
    >
      {tab.label}
      {#if tab.badge}<span class="badge">{tab.badge}</span>{/if}
    </button>
  {/each}
</nav>

<style>
  .pane-tabs {
    display: none;
  }

  @media (max-width: 700px) {
    .pane-tabs {
      display: flex;
      grid-column: 1 / -1;
      padding: 0 0 env(safe-area-inset-bottom);
      background: var(--panel);
      border-top: 1px solid var(--panel-border);
    }
  }

  button {
    display: flex;
    flex: 1;
    gap: 6px;
    align-items: center;
    justify-content: center;
    min-height: 52px;
    padding: 0 8px;
    font-size: 15px;
    color: var(--text-muted);
    background: none;
    border: none;
    border-top: 3px solid transparent;
    cursor: pointer;
  }

  button.current {
    color: var(--accent);
    border-top-color: var(--accent);
  }

  .badge {
    min-width: 20px;
    padding: 0 6px;
    font-size: 12px;
    line-height: 20px;
    color: var(--bg);
    background: var(--text-muted);
    border-radius: 10px;
  }

  button.current .badge {
    background: var(--accent);
  }
</style>
