import { useId, useMemo } from 'react'

const WIDTH = 420
const HEIGHT = 132
const PAD_X = 12
const PAD_TOP = 12
const PAD_BOTTOM = 22

export default function PerformanceChart({
  values,
  label,
  maxValue = 100,
  unit = '%',
  color = '#55d6c2',
}) {
  const titleId = useId()
  const safeValues = useMemo(
    () =>
      (values ?? []).map((value) =>
        typeof value === 'number' ? value : value.value,
      ),
    [values],
  )

  const geometry = useMemo(() => {
    if (safeValues.length === 0) {
      return { points: '', fill: '', lastValue: 0, grid: [] }
    }

    const usableHeight = HEIGHT - PAD_TOP - PAD_BOTTOM
    const max = Math.max(maxValue, ...safeValues, 1)
    const coordinates = safeValues.map((value, index) => {
      const x =
        PAD_X +
        (safeValues.length === 1
          ? 0
          : (index / (safeValues.length - 1)) * (WIDTH - PAD_X * 2))
      const y =
        PAD_TOP + usableHeight - Math.max(0, Math.min(value, max)) / max * usableHeight
      return [x, y]
    })
    const points = coordinates.map(([x, y]) => `${x},${y}`).join(' ')
    const fill = `${PAD_X},${HEIGHT - PAD_BOTTOM} ${points} ${
      WIDTH - PAD_X
    },${HEIGHT - PAD_BOTTOM}`

    return {
      points,
      fill,
      lastValue: safeValues.at(-1) ?? 0,
      grid: [0.25, 0.5, 0.75].map((ratio) => PAD_TOP + usableHeight * ratio),
    }
  }, [maxValue, safeValues])

  return (
    <div className="performance-chart">
      <div className="chart-heading">
        <span>{label}</span>
        <strong>
          {geometry.lastValue.toFixed(
            Number.isInteger(geometry.lastValue) ? 0 : 1,
          )}
          {unit}
        </strong>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-labelledby={titleId}
      >
        <title id={titleId}>{`${label}，最新值 ${geometry.lastValue}${unit}`}</title>
        {geometry.grid.map((y) => (
          <line
            key={y}
            x1={PAD_X}
            y1={y}
            x2={WIDTH - PAD_X}
            y2={y}
            className="chart-grid-line"
          />
        ))}
        {geometry.points && (
          <>
            <polygon points={geometry.fill} fill={color} opacity="0.08" />
            <polyline
              points={geometry.points}
              fill="none"
              stroke={color}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </>
        )}
        <line
          x1={PAD_X}
          y1={HEIGHT - PAD_BOTTOM}
          x2={WIDTH - PAD_X}
          y2={HEIGHT - PAD_BOTTOM}
          className="chart-axis-line"
        />
      </svg>
    </div>
  )
}
