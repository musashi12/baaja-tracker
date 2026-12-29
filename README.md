# BAAJA Project Tracker (Public Law 119-155)

A minimal, full-stack U.S. infrastructure tracker monitoring how the **Bipartisan American Affordability and Jobs Act of 2026 (BAAJA, P.L. 119-155)** affects major U.S. energy, transmission, critical minerals, LNG, nuclear, transit, and AI data center projects—kept up to date automatically via live **U.S. Federal Register** cron syncs.

## Architecture

- **Frontend (`src/`)**: React + Vite + Tailwind CSS + `d3-geo` (`us-atlas` TopoJSON) interactive U.S. map, editorial project table, live Federal Register feed, and statutory rollout timeline.
- **Backend (`server/src/`)**: Express REST API (`/api/dashboard`, `/api/projects`, `/api/feed`, `/api/sync`, `/api/health`) that syncs official filings from `https://www.federalregister.gov/api/v1/documents.json` and matches them to 36 tracked flagship U.S. projects.
- **Cron Sync (`server/src/syncCli.ts`)**: Runs every 6 hours via Render Cron Job (`render.yaml`) and also refreshes automatically inside the API process every 6 hours.

## Local Development

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001/api/dashboard`
- Manual one-shot sync: `npm run sync`

## One-Click Deploy on Render

This repository includes a [`render.yaml`](./render.yaml) Blueprint that provisions:
1. `baaja-tracker-api` (Node.js Web Service)
2. `baaja-tracker-web` (Static Site connected via `VITE_API_URL`)
3. `baaja-tracker-cron` (Scheduled Cron Job running `0 */6 * * *`)

Deploy directly via **Render → New → Blueprint** and connect this GitHub repository.
