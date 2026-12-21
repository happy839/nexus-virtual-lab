export function radiatorSize(id = '') {
  const diameter = Number(id.match(/^cool-aio(\d+)/)?.[1] ?? 0)
  if (!diameter) return null
  const fanSize = diameter % 140 === 0 ? 1.4 : 1.2
  return { length: diameter / 100, fanSize, count: Math.round(diameter / (fanSize * 100)) }
}
