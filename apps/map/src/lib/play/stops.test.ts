import { afterEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { beatsSeen, tripTab } from '@open-tabletop/travel-ui'
import PlayPanel from '../../components/PlayPanel.svelte'
import { editor } from '../store/editor.svelte'
import { exampleMaps } from '../io/examples'
import { parseMapFile } from '../io/otd'
import { clickHex, editSession, restartRules, setMode } from './play'

/** Options' **How much stops**: the trip's skipping pauses and stopping at every moment as one choice. */
describe('how much stops', () => {
  afterEach(() => {
    beatsSeen.setStop(false)
    tripTab.choose('journal')
    editor.switchMode('edit')
  })

  it('reads the trip and this browser as one choice of three', async () => {
    editor.open(parseMapFile(exampleMaps().find((m) => m.id === 'greymarches1')!.json))
    editor.switchMode('play')
    clickHex('7,7')
    setMode('rules')
    await restartRules(editor.campaign.system!, 'spring')
    tripTab.choose('options')
    const chosen = () =>
      /<option value="(\w+)"[^>]*selected/.exec(
        render(PlayPanel).body.split('How much stops')[1] ?? '',
      )?.[1]
    expect(chosen()).toBe('pauses')
    editSession((s) => ({ ...s, skipPauses: true }))
    expect(chosen()).toBe('needs')
    editSession((s) => {
      const next = { ...s }
      delete next.skipPauses
      return next
    })
    beatsSeen.setStop(true)
    expect(chosen()).toBe('every')
  })
})
