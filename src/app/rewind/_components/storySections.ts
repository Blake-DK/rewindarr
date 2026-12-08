// The stories of each section in turn, null for a section still on the way.
// The sections after one still on the way wait for it, so the stories stay in
// order and only ever join at the end, where `pending` stands in for them.
export function joinStorySections<T>(
  sections: (T[] | null)[],
  pending: T,
): T[] {
  const stories: T[] = []

  for (const section of sections) {
    if (!section) {
      return [...stories, pending]
    }

    stories.push(...section)
  }

  return stories
}

// The stories without the ones the admin hid
export function removeHiddenStories<T extends { id: string }>(
  stories: T[],
  hiddenStories: readonly string[],
): T[] {
  return stories.filter((story) => !hiddenStories.includes(story.id))
}

// A page has no use for the stories that open and close the player
const PLAYER_ONLY_STORIES = ['welcome', 'goodbye']
// Charts and lists that read better across the page
const WIDE_PAGE_STORIES = [
  'months',
  'shows_top',
  'movies_top',
  'audio_discover',
  'audio_top',
  'users_top',
  'summary',
  'more',
]

// The stories the page shows, in the player's order
export function getPageStories<T extends { id: string }>(stories: T[]): T[] {
  return stories.filter((story) => !PLAYER_ONLY_STORIES.includes(story.id))
}

// Whether a story's card spans the page's columns
export function isWidePageStory(id: string): boolean {
  return WIDE_PAGE_STORIES.includes(id)
}
