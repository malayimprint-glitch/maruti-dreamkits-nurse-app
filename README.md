# Maruti Dreamkits — Nurse Career & Onboarding App

Full-stack React + Node.js application extracted from the Maruti Dreamkits prototype, ready for Google AI Studio Build mode and one-click deployment.

## Structure
- `src/` — React + Vite + Tailwind CSS frontend (nurse onboarding, profile builder, document checklist, police verification tracker, sample screening, community, and admin review workspace)
- `server/index.js` — Node.js / Express backend serving `/api/health`, `/api/screening-summary` (using server-side `GEMINI_API_KEY` via `@google/genai`), and the built React frontend from `dist/`

## Scripts
- `npm install`
- `npm run build` — builds the React frontend to `dist/`
- `npm start` — starts the Node.js Express server on `PORT` (default `3000`)
- `npm run dev` — starts the Vite dev server (proxies `/api` to `http://localhost:3000`)
