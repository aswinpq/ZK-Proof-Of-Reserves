# Exchange Dashboard

Next.js frontend for the Proof of Reserves system. Shows solvency status, snapshot history, and lets users verify their balance inclusion.

## Pages

- `/` — Solvency dashboard with collateral ratio gauge and reserve breakdown
- `/snapshots` — Snapshot history table with detail panel
- `/generate` — Simulated snapshot generation workflow
- `/verify` — User balance inclusion check

## Dev

```bash
npm install
npm run dev
```

Opens at [http://localhost:3000](http://localhost:3000).

Currently uses demo data — in production this would read from the smart contract.
