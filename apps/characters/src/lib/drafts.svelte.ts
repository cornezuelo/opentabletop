import { dropDraft, keepDraft, readDrafts, type Draft } from './drafts'

/** The drafts kept, as the left column lists them, in step with what's kept. */
class Drafts {
  list: Draft[] = $state(readDrafts())

  keep(draft: Draft): void {
    keepDraft(draft)
    this.list = readDrafts()
  }

  drop(id: string): void {
    dropDraft(id)
    this.list = readDrafts()
  }

  get(id: string): Draft | undefined {
    return this.list.find((d) => d.id === id)
  }
}

export const drafts = new Drafts()

// Kept by another tab, or a backup restored.
if (typeof window !== 'undefined')
  window.addEventListener('storage', () => (drafts.list = readDrafts()))
