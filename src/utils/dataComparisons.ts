// What a size compares with, largest first, in decimal bytes as they're sold
const UNITS = [
  { key: 'phone', bytes: 128e9 },
  { key: 'bluray', bytes: 25e9 },
  { key: 'dvd', bytes: 4.7e9 },
  { key: 'cd', bytes: 0.7e9 },
] as const

export type DataComparisonKey = (typeof UNITS)[number]['key']

export type DataComparison = {
  key: DataComparisonKey
  count: number
}

// A count that reads as a lot of something
const MIN_COUNT = 10

// How many phones, Blu-ray discs, DVDs or CDs the size would fill, in the
// largest of them that makes at least ten, or else in CDs. Large counts are
// rounded to two figures, as they're only "about". Null below one CD.
export function getDataComparison(bytes: number): DataComparison | null {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return null
  }

  const unit =
    UNITS.find(({ bytes: size }) => bytes / size >= MIN_COUNT) ??
    UNITS[UNITS.length - 1]
  const count = Math.round(bytes / unit.bytes)

  if (count < 1) {
    return null
  }

  return {
    key: unit.key,
    count: count >= 100 ? Number(count.toPrecision(2)) : count,
  }
}
