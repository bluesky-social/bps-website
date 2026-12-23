# Ecosystem stats (/docs/ecosystem-stats)

The `/docs/ecosystem-stats` page shows how many Atmosphere apps people are
using. Its numbers come from one JSON file, the **snapshot**, which a daily job
publishes to R2. The page fetches the snapshot in the browser, so new data
never needs a commit, a site build or a deploy.

The job that computes and publishes the snapshot, and the counting rules it
applies, are maintained outside this repo. This repo holds only the page. The
live snapshot is at `https://media.atproto.com/ecosystem/snapshot.json`, with
CSV downloads (`active-apps-daily.csv`, `active-apps-weekly.csv`) beside it.

| Piece | Where |
|---|---|
| Snapshot format (the contract with the job) | `src/lib/ecosystem/snapshot.js` |
| Page and charts | `docs/ecosystem-stats.mdx`, `src/components/Ecosystem/` |
| Mock data for design work | `scripts/ecosystem-fixture.mjs` → `src/lib/ecosystem/fixture.json` (`npm run ecosystem:fixture`) |

## What's on the page

1. **Active apps**, daily and weekly, with a threshold slider over the
   thresholds the snapshot provides. The time-range buttons only offer
   ranges the snapshot's history covers.
2. **Accounts using apps**: distinct accounts that signed in to at least one
   app each week.
3. **More stats from the community**: link cards, a static list in
   `COMMUNITY_STATS` in `src/components/Ecosystem/index.js`.

## Pointing the site at the snapshot

The page reads the snapshot's public URL from `customFields.ecosystemSnapshotUrl`,
which comes from `ECOSYSTEM_SNAPSHOT_URL` at build time:

- **Production:** the `ECOSYSTEM_SNAPSHOT_URL` repository variable is passed
  to the UI image build (`.github/workflows/containers.yml` → the build arg in
  `Dockerfile`). Setting or changing it needs one rebuild and deploy; data
  updates after that don't.
- **Locally:** `ECOSYSTEM_SNAPSHOT_URL=https://<R2 public base>/ecosystem/snapshot.json npm start`.
  Browsers can only fetch it if the bucket's CORS policy allows your origin.

Without the variable the page shows the mock fixture behind a "mock data"
notice. With it, a failed fetch shows "unavailable" rather than falling back to
mock data.
