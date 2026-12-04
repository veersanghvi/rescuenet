# rescuenear.me (Pawsitive Response)

India's real-time animal rescue coordination network, NGO directory, Lost & Found board, offline-ready first-aid guide, and peer-reviewed abuse reporting & RescueCoin incentive platform.

## Architecture

- **Frontend & SSR**: React 19, TanStack Start + TanStack Router (file-based routing in `src/routes/`), TanStack Query, Tailwind CSS v4, Radix UI, Recharts, and Leaflet.
- **Backend & Database**: Supabase (PostgreSQL, Row-Level Security, column-level privacy grants, Realtime subscriptions, Private Storage with signed URLs, and SQL RPCs).
- **AI Capabilities**: Server-side Vercel AI SDK (`@ai-sdk/openai-compatible`) for photo veterinary triage (`triageFromPhoto`), abuse report analysis (`analyzeAbuseReportFn`), and wider NGO discovery (`aiSearchNgos`).
- **Deployment**: Nitro (`cloudflare` default or `NITRO_PRESET=netlify` for Netlify Functions).

## Key Engineering Features

- **45-Second Anonymous Emergency Reporting (`/report`)**:
  - Client-side canvas image compression (`compressImage`), server-signed storage uploads (`uploadCasePhotoFn`), and AI species/severity triage.
  - Spatial-temporal duplicate detection (`find_nearby_recent_cases` RPC within 250m / 30 min), honeypot field, and submission cooldown.
- **Privacy-Preserving Tracking (`/track`, `/cases/$id`)**:
  - Sensitive reporter columns (`reporter_token`, `reporter_name`, `reporter_contact`, `post_token`) are protected via PostgreSQL column-level `GRANT`s and exposed only via token- or role-checked `SECURITY DEFINER` RPCs (`get_case_by_token`, `get_case_contact`, `update_lost_found_by_token`).
- **Live Ops Dashboard & Analytics (`/dashboard`)**:
  - Realtime Supabase Postgres Changes feed, list/map views, nearest-NGO dispatch (`nearby_ngos` RPC), peer-review queue for abuse reports, and Recharts operational analytics.
- **Cryptographic RescueCoin Ledger (`/rewards`)**:
  - SHA-256 hash-chained `spend_merch` ledger entries (`src/lib/coin-ledger.ts`) with interactive chain integrity verification.
- **Offline-Ready PWA**:
  - Service worker (`public/sw.js`) caching `/first-aid` and core assets for low-connectivity roadside emergencies.

## Local Development

```bash
npm install
npm run dev
```

## Verification

```bash
npm run lint        # ESLint + Prettier
npx tsc --noEmit    # TypeScript strict check
npm test            # Vitest unit tests
npm run build       # Production client + SSR bundle
```
