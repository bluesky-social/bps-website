/**
 * The ecosystem stats snapshot: the one JSON document the stats job publishes
 * to R2 and the /docs/ecosystem-stats page reads. The job is maintained outside
 * this repo, so this shape is the contract between the two: change both
 * together. See scripts/ecosystem-stats.md.
 *
 * Privacy contract: nothing here identifies an app or gives one app's usage.
 * Every number is an aggregate across apps, and active-app counts use a short,
 * capped list of thresholds (see `activeApps`).
 *
 * @typedef {object} Point One point in a time series.
 * @property {string} date YYYY-MM-DD, the last day of the period (UTC)
 * @property {number} value
 *
 * @typedef {object} ThresholdPoint A period's counts at each of a list of
 *   thresholds (aligned by index).
 * @property {string} date YYYY-MM-DD, the last day of the period
 * @property {number[]} values
 *
 * @typedef {object} EcosystemSnapshot
 * @property {1} version
 * @property {string} generatedAt ISO 8601
 * @property {boolean} [mock] True only for the fixture used while designing
 *   the page.
 * @property {string[]} [excludedApps] Registrable domains left out of every
 *   count (e.g. Bluesky's own app).
 * @property {{
 *   thresholds: number[],
 *   defaultThreshold: number,
 *   daily: ThresholdPoint[],
 *   weekly: ThresholdPoint[],
 * }} activeApps Active apps, counted at several activity thresholds so the
 *   page can let readers choose one. An app is active in a day or week if at
 *   least `thresholds[i]` distinct accounts signed in with it; `values[i]` is
 *   how many apps that was. `thresholds` is ascending, and `defaultThreshold`
 *   (one of them) is the one the page shows first. The thresholds are a short,
 *   capped list on purpose: counts at arbitrary high thresholds would reveal
 *   the biggest apps' exact usage.
 * @property {Point[]} appAccountsWeekly Distinct accounts that signed in with
 *   any app, per week.
 */

/**
 * One threshold's series out of a list of `ThresholdPoint`s.
 * @param {ThresholdPoint[]} points
 * @param {number} index
 * @returns {Point[]}
 */
export const atThreshold = (points, index) =>
  points.map((p) => ({ date: p.date, value: p.values[index] ?? 0 }))
