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
    // The choice shows what's chosen on its button, by its words.
    const words: Record<string, string> = {
      'Only what needs you': 'needs',
      'Pauses too': 'pauses',
      'Every important moment': 'every',
    }
    const chosen = () => {
      const label = /<span class="chosen[^"]*">([^<]+)</.exec(
        render(PlayPanel)
          .body.replace(/<!--[^>]*-->/g, '')
          .split('How much stops')
          .slice(1)
          .join(''),
      )?.[1]
      return label && words[label]
    }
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
