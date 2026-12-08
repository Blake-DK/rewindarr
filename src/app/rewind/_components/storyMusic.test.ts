import { describe, expect, it } from 'vitest'
import { getCountdownMusic, getUpcomingMusic, getStepMusic } from './storyMusic'

describe('getStepMusic', () => {
  const stepMusic = [
    { step: 3, music: ['theme'] },
    { step: 1, music: ['other'] },
  ]

  it("plays the story's music before a step has its own", () => {
    expect(getStepMusic(['track'], stepMusic, 0)).toEqual(['track'])
  })

  it('plays the latest step that has its own', () => {
    expect(getStepMusic(['track'], stepMusic, 1)).toEqual(['other'])
    expect(getStepMusic(['track'], stepMusic, 2)).toEqual(['other'])
    expect(getStepMusic(['track'], stepMusic, 3)).toEqual(['theme'])
    expect(getStepMusic(['track'], stepMusic, 4)).toEqual(['theme'])
  })

  it("plays the story's music without any for its steps", () => {
    expect(getStepMusic(['track'], [], 2)).toEqual(['track'])
  })
})

describe('getCountdownMusic', () => {
  it('plays each place from the step that shows it, the last place first', () => {
    expect(getCountdownMusic([['first'], ['second'], ['third']])).toEqual([
      { step: 0, music: ['third'] },
      { step: 1, music: ['second'] },
      { step: 2, music: ['first'] },
    ])
  })

  it('has nothing to play without places', () => {
    expect(getCountdownMusic([])).toEqual([])
  })
})

describe('getUpcomingMusic', () => {
  it("lists the story's steps, then the next story's music and first step", () => {
    expect(
      getUpcomingMusic(
        {
          music: ['now'],
          stepMusic: [
            { step: 0, music: ['five'] },
            { step: 1, music: ['four'] },
          ],
        },
        {
          music: ['next'],
          stepMusic: [
            { step: 2, music: ['top'] },
            { step: 3, music: ['later'] },
          ],
        },
      ),
    ).toEqual([['five'], ['four'], ['next'], ['top']])
  })

  it('leaves out empty lists and missing stories', () => {
    expect(
      getUpcomingMusic(
        { music: [], stepMusic: [{ step: 0, music: [] }] },
        undefined,
      ),
    ).toEqual([])
  })
})
