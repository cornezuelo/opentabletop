<script lang="ts">
  import { appIconUrl, type AppId } from './apps'

  /** App icon and name, the same in every app's header; the window's title says it too. */
  let { app, name, onclick }: { app: AppId; name: string; onclick?: () => void } = $props()

  $effect(() => {
    document.title = `${name} · OpenTabletop`
  })
</script>

{#if onclick}
  <button class="brand" {onclick}>
    <img src={appIconUrl(app)} alt="" />
    <span>{name}</span>
  </button>
{:else}
  <span class="brand">
    <img src={appIconUrl(app)} alt="" />
    <span>{name}</span>
  </span>
{/if}

<style>
  .brand {
    display: flex;
    gap: 8px;
    align-items: center;
    min-width: 0;
    padding: 0;
    font-family: Georgia, serif;
    font-size: 18px;
    color: var(--text);
    background: none;
    border: none;
  }

  button.brand {
    cursor: pointer;
  }

  img {
    flex: none;
    width: 22px;
    height: 22px;
  }

  span span,
  button span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* A phone: the icon alone, the bar's room for the rest. */
  @media (max-width: 700px) {
    .brand > span {
      display: none;
    }
  }
</style>
