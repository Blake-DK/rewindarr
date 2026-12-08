// A ranked list in a story's first statement shows its last place with the
// statement, then one place up each step. Returns the index of the highest
// place shown at the story's `step`.
export function getCountdownStart(count: number, step: number): number {
  return Math.max(count - 1 - step, 0)
}

// Whether a story leaves its top title to the top list's countdown that
// follows it, so the first place isn't given away before the countdown
export function isTopLeftForCountdown(
  count: number,
  hiddenStories: readonly string[],
  topListStory: string,
): boolean {
  return count > 1 && !hiddenStories.includes(topListStory)
}
