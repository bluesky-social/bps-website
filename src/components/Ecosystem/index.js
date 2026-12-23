import React, { useEffect, useState } from 'react'
import clsx from 'clsx'
import useDocusaurusContext from '@docusaurus/useDocusaurusContext'
import { atThreshold } from '../../lib/ecosystem/snapshot'
import { Delta, LineChart, formatDate, formatFull } from './charts'
import styles from './styles.module.css'

// Stats for /docs/ecosystem-stats. The page fetches the snapshot the stats job
// publishes to R2 (customFields.ecosystemSnapshotUrl, baked in from
// ECOSYSTEM_SNAPSHOT_URL at build time), so new data never needs a deploy.
// When that's unset (local dev, design work), the page renders the mock
// fixture instead, behind a visible notice. It never falls back to the fixture
// when a URL is configured. See scripts/ecosystem-stats.md.

// One request per page load, shared by every section.
let request = null

function loadSnapshot(url) {
  request ??= url
    ? fetch(url).then((r) => {
        if (!r.ok) throw new Error(`snapshot: HTTP ${r.status}`)
        return r.json()
      })
    : // Imported on demand so the mock data stays out of the page bundle.
      import('../../lib/ecosystem/fixture.json').then((m) => m.default)
  return request
}

/** @returns {{status: 'loading'} | {status: 'error'} | {status: 'ready', snapshot: import('../../lib/ecosystem/snapshot').EcosystemSnapshot}} */
function useSnapshot() {
  const { siteConfig } = useDocusaurusContext()
  const url = siteConfig.customFields.ecosystemSnapshotUrl
  const [state, setState] = useState({ status: 'loading' })
  useEffect(() => {
    let live = true
    loadSnapshot(url)
      .then((snapshot) => live && setState({ status: 'ready', snapshot }))
      .catch(() => live && setState({ status: 'error' }))
    return () => {
      live = false
    }
  }, [url])
  return state
}

/** Renders `children` with the snapshot, or a placeholder while it loads. */
function WithSnapshot({ children }) {
  const state = useSnapshot()
  if (state.status === 'ready') return <>{children(state.snapshot)}</>
  return (
    <div className={styles.placeholder}>
      {state.status === 'loading' ? 'Loading stats…' : 'These stats are unavailable right now.'}
    </div>
  )
}

function Segmented({ label, options, value, onChange }) {
  return (
    <div role="radiogroup" aria-label={label} className={styles.segmented}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(styles.segment, value === o.value && styles.segmentOn)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

const lastN = (points, n) => points.slice(Math.max(0, points.length - n))
const valueWeeksAgo = (points, weeks) => points[points.length - 1 - weeks]?.value ?? 0

export function MockDataNotice() {
  return (
    <WithSnapshot>
      {(s) =>
        s.mock ? (
          <div className={styles.mock}>
            <strong>Mock data.</strong> Every number on this page is invented, for designing the layout.
            Nothing here reflects the real network.
          </div>
        ) : null
      }
    </WithSnapshot>
  )
}

function ThresholdSlider({ thresholds, index, onChange }) {
  const label = (t) => `${formatFull(t)} account${t === 1 ? '' : 's'}`
  return (
    <div className={styles.slider}>
      <label htmlFor="active-apps-threshold" className={styles.sliderLabel}>
        <span>Count an app once it has at least</span>
        <strong>{label(thresholds[index])}</strong>
      </label>
      <input
        id="active-apps-threshold"
        type="range"
        min={0}
        max={thresholds.length - 1}
        step={1}
        value={index}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={`at least ${label(thresholds[index])}`}
      />
      <div aria-hidden className={styles.sliderEnds}>
        <span>{formatFull(thresholds[0])}</span>
        <span>{formatFull(thresholds[thresholds.length - 1])}</span>
      </div>
    </div>
  )
}

function Headline({ caption, value, from }) {
  return (
    <>
      <div className={styles.caption}>{caption}</div>
      <div className={styles.headline}>
        <div className={styles.bigNumber}>{formatFull(value)}</div>
        <Delta from={from} to={value} period="vs a year ago" />
      </div>
    </>
  )
}

// Each range is offered once the history is longer than `minDays`.
const RANGES = [
  { value: '90', label: '3 months', minDays: 0 },
  { value: '365', label: '1 year', minDays: 90 },
  { value: 'all', label: 'All', minDays: 365 },
]

export function ActiveApps() {
  const [grain, setGrain] = useState('weekly')
  const [range, setRange] = useState('365')
  // Index into the snapshot's thresholds; null until the reader moves the slider.
  const [picked, setPicked] = useState(null)
  return (
    <WithSnapshot>
      {(s) => {
        const { thresholds, defaultThreshold } = s.activeApps
        const at = picked ?? Math.max(0, thresholds.indexOf(defaultThreshold))
        const minAccounts = thresholds[at]
        const weekly = atThreshold(s.activeApps.weekly, at)
        const latest = weekly[weekly.length - 1]
        const source = grain === 'daily' ? atThreshold(s.activeApps.daily, at) : weekly
        const perPoint = grain === 'daily' ? 1 : 7
        // Offer only ranges the history covers, so no two buttons show the
        // same chart. A range the reader picked that isn't offered falls back
        // to the longest one that is.
        const ranges = RANGES.filter((r) => r.minDays < source.length * perPoint)
        const shown = ranges.some((r) => r.value === range) ? range : ranges[ranges.length - 1].value
        const visible = shown === 'all' ? source : lastN(source, Math.ceil(Number(shown) / perPoint))
        return (
          <div className={styles.block}>
            <Headline
              caption={`Weekly active Atmosphere apps with ${formatFull(minAccounts)}+ account${minAccounts === 1 ? '' : 's'} · week ending ${formatDate(latest.date)}`}
              value={latest.value}
              from={valueWeeksAgo(weekly, 52)}
            />
            <ThresholdSlider thresholds={thresholds} index={at} onChange={setPicked} />
            <div className={styles.controls}>
              <Segmented
                label="Period"
                value={grain}
                onChange={setGrain}
                options={[
                  { value: 'weekly', label: 'Weekly' },
                  { value: 'daily', label: 'Daily' },
                ]}
              />
              {ranges.length > 1 && (
                <Segmented label="Time range" value={shown} onChange={setRange} options={ranges} />
              )}
            </div>
            <LineChart
              data={visible}
              unit="active Atmosphere apps"
              dateLabel={grain === 'daily' ? 'Day' : 'Week ending'}
              label={`${grain === 'daily' ? 'Daily' : 'Weekly'} active Atmosphere apps, ${formatDate(visible[0].date)} to ${formatDate(visible[visible.length - 1].date)}`}
            />
          </div>
        )
      }}
    </WithSnapshot>
  )
}

export function AppAccounts() {
  return (
    <WithSnapshot>
      {(s) => {
        const weekly = s.appAccountsWeekly
        const latest = weekly[weekly.length - 1]
        const visible = lastN(weekly, 52)
        return (
          <div className={styles.block}>
            <Headline
              caption={`Accounts using Atmosphere apps · week ending ${formatDate(latest.date)}`}
              value={latest.value}
              from={valueWeeksAgo(weekly, 52)}
            />
            <LineChart
              data={visible}
              unit="accounts"
              dateLabel="Week ending"
              label={`Accounts that signed in with at least one Atmosphere app each week, ${formatDate(visible[0].date)} to ${formatDate(latest.date)}`}
            />
          </div>
        )
      }}
    </WithSnapshot>
  )
}

const COMMUNITY_STATS = [
  {
    name: "Kuba's Stats",
    href: 'https://blue.mackuba.eu/stats/',
    description: 'How decentralized the network is becoming: accounts and activity on PDSes beyond Bluesky.',
  },
  {
    name: "Jaz' Stats",
    href: 'https://bsky.jazco.dev/stats',
    description: 'How often people post, like and follow, with history going back to the start of the network.',
  },
  {
    name: 'UFOs',
    by: 'Microcosm',
    href: 'https://ufos.microcosm.blue/',
    description: 'New, popular and trending Lexicons used by apps across the network.',
  },
  {
    name: 'Lexicon Garden',
    by: 'Nick Gerakines',
    href: 'https://lexicon.garden/',
    description: 'New, popular and trending Lexicons used by apps across the network, plus tools to browse and validate them.',
  },
]

/** Links to community-run stats sites. Static: doesn't depend on the snapshot. */
export function CommunityStats() {
  return (
    <div className={styles.cards}>
      {COMMUNITY_STATS.map((site) => (
        // bpsDocCard opts the card out of the prose link underline in custom.css.
        <a key={site.href} href={site.href} className={clsx('bpsDocCard', styles.card)}>
          <div>
            <div className={styles.cardTitle}>
              {site.name} <span aria-hidden="true">↗</span>
            </div>
            {site.by && <div className={styles.cardBy}>by {site.by}</div>}
          </div>
          <p className={styles.cardBody}>{site.description}</p>
          <div className={styles.cardHost}>{new URL(site.href).host}</div>
        </a>
      ))}
    </div>
  )
}

export function UpdatedAt() {
  return (
    <WithSnapshot>
      {(s) => <p className={styles.updated}>Last updated {formatDate(s.generatedAt.slice(0, 10))}.</p>}
    </WithSnapshot>
  )
}
