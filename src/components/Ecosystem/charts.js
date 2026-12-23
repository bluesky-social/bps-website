import React, { useRef, useState } from 'react'
import clsx from 'clsx'
import styles from './styles.module.css'

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const full = new Intl.NumberFormat('en')

export const formatCompact = (n) => compact.format(n)
export const formatFull = (n) => full.format(n)

export function formatDate(date, opts = {}) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
    ...opts,
  })
}

/** Rounds up to a clean axis maximum (1, 2, 2.5, 5, 10 × 10^n) and returns ticks. */
function niceTicks(max, count = 4) {
  if (max <= 0) return { top: 1, ticks: [0, 1] }
  const raw = max / count
  const mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag
  const top = Math.ceil(max / step) * step
  const ticks = []
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v)
  return { top, ticks }
}

const W = 720
const PAD = { top: 12, right: 16, bottom: 28, left: 48 }

function useHover() {
  const ref = useRef(null)
  const [i, setI] = useState(null)
  // Maps a pointer x to an index along the plot, in viewBox units.
  const track = (n) => (e) => {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect || n === 0) return
    const x = ((e.clientX - rect.left) / rect.width) * W
    const t = (x - PAD.left) / (W - PAD.left - PAD.right)
    setI(Math.max(0, Math.min(n - 1, Math.round(t * (n - 1)))))
  }
  return { ref, i, setI, track }
}

function Axes({ ticks, y, labels }) {
  return (
    <g className={styles.axes}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--eco-grid)" strokeWidth={1} />
          <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end">
            {formatCompact(t)}
          </text>
        </g>
      ))}
      {labels.map((l) => (
        <text key={l.text + l.x} x={l.x} y={y(0) + 20} textAnchor={l.anchor}>
          {l.text}
        </text>
      ))}
    </g>
  )
}

function Tooltip({ x, date, value, unit }) {
  // x is a viewBox coordinate; position as a percentage so it tracks the SVG's scaled width.
  const pct = (x / W) * 100
  return (
    <div className={styles.tooltip} style={{ left: `clamp(4rem, ${pct}%, calc(100% - 4rem))` }}>
      <div className={styles.tooltipDate}>{date}</div>
      <div className={styles.tooltipValue}>
        {formatFull(value)} {unit}
      </div>
    </div>
  )
}

function DataTable({ data, unit, dateLabel }) {
  return (
    <details className={styles.table}>
      <summary>Show as a table</summary>
      <div className={styles.tableScroll}>
        <table>
          <thead>
            <tr>
              <th>{dateLabel}</th>
              <th className={styles.num}>{unit}</th>
            </tr>
          </thead>
          <tbody>
            {[...data].reverse().map((d) => (
              <tr key={d.date}>
                <td>{formatDate(d.date)}</td>
                <td className={styles.num}>{formatFull(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

function edgeLabels(data, x) {
  if (!data.length) return []
  const fmt = (d) => formatDate(d, { day: undefined })
  const mid = Math.floor((data.length - 1) / 2)
  return [
    { x: x(0), text: fmt(data[0].date), anchor: 'start' },
    { x: x(mid), text: fmt(data[mid].date), anchor: 'middle' },
    { x: x(data.length - 1), text: fmt(data[data.length - 1].date), anchor: 'end' },
  ]
}

/** A single-series line chart with an area wash, crosshair, and tooltip. */
export function LineChart({ data, label, unit, height = 240, dateLabel = 'Date' }) {
  const { ref, i, setI, track } = useHover()
  const n = data.length
  const { top, ticks } = niceTicks(Math.max(...data.map((d) => d.value), 0))
  const plotW = W - PAD.left - PAD.right
  const x = (idx) => PAD.left + (n > 1 ? (idx / (n - 1)) * plotW : plotW / 2)
  const y = (v) => PAD.top + (1 - v / top) * (height - PAD.top - PAD.bottom)
  const line = data.map((d, idx) => `${idx ? 'L' : 'M'}${x(idx).toFixed(1)},${y(d.value).toFixed(1)}`).join('')
  const area = n ? `${line}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z` : ''
  const hovered = i === null ? null : data[i]

  return (
    <figure className={styles.chart}>
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${height}`}
        role="img"
        aria-label={label}
        onPointerMove={track(n)}
        onPointerLeave={() => setI(null)}
      >
        <Axes ticks={ticks} y={y} labels={edgeLabels(data, x)} />
        <path d={area} fill="var(--eco-series)" fillOpacity={0.1} />
        <path d={line} fill="none" stroke="var(--eco-series)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {n > 0 && i === null && (
          <circle cx={x(n - 1)} cy={y(data[n - 1].value)} r={4} fill="var(--eco-series)" stroke="var(--eco-surface)" strokeWidth={2} />
        )}
        {hovered && (
          <g>
            <line x1={x(i)} x2={x(i)} y1={PAD.top} y2={y(0)} stroke="var(--eco-crosshair)" strokeWidth={1} />
            <circle cx={x(i)} cy={y(hovered.value)} r={5} fill="var(--eco-series)" stroke="var(--eco-surface)" strokeWidth={2} />
          </g>
        )}
      </svg>
      {hovered && <Tooltip x={x(i)} date={formatDate(hovered.date)} value={hovered.value} unit={unit} />}
      <DataTable data={data} unit={unit} dateLabel={dateLabel} />
    </figure>
  )
}

/** Signed percentage change between two values, as text plus an arrow. */
export function Delta({ from, to, period }) {
  if (!from) return null
  const pct = ((to - from) / from) * 100
  const up = pct >= 0
  return (
    <span className={clsx(styles.delta, up && styles.deltaUp)}>
      <span aria-hidden="true">{up ? '↑' : '↓'}</span>
      {up ? '+' : '−'}
      {Math.abs(pct).toFixed(0)}% <span className={styles.deltaPeriod}>{period}</span>
    </span>
  )
}
