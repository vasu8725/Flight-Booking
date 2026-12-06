# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A full-stack flight booking app. `backend/` is an Express + Mongoose REST API (CommonJS, Node ≥ 18). `frontend/` is a create-react-app React 18 UI with react-router v6. The two are separate npm projects with no shared root `package.json`. README.md has the API table, the deployment steps and the security rationale.

## Commands

Backend (run from `backend/`):

```bash
npm run dev                          # nodemon; needs backend/.env (copy .env.example; JWT_SECRET ≥ 32 chars, MONGO_URI)
npm start                            # plain node
npm run seed                         # scripts/seed.js
npm test                             # jest --runInBand (mongodb-memory-server; first run downloads a MongoDB binary)
npx jest tests/booking.test.js       # one file
npx jest -t "concurrent"             # tests whose name matches
```

Frontend (run from `frontend/`): `npm start` (port 3000) and `npm run build`. There are no frontend tests: `npm test` is a stub that exits 1. Linting is CRA's built-in eslint (`react-app` config). Render builds with `CI=false` so that lint warnings do not fail the build.

Full stack: from the repo root, run `cp .env.example .env && docker compose up --build`. This starts MongoDB, the API on :5000 and the UI on :3000. `SEED_DEMO_DATA=true` creates airports and 14 days of flights.

## Backend architecture

- **Entry split:** `src/app.js` exports `createApp()` and has no DB connection or side effects. Tests import it directly. `src/server.js` validates `JWT_SECRET` (startup fails without it), connects Mongo, calls `Model.init()` on every model to build indexes, creates the admin from `ADMIN_USERNAME`/`ADMIN_PASSWORD` (`services/bootstrap.js`), optionally seeds demo data, starts the cron scheduler, then listens.
- **Config:** `src/config.js` exposes **functions** that read `process.env` when called, not values captured at load time. Tests depend on this, so keep new settings in the same style.
- **Layering:** routes (`src/routes/*`) hold only middleware and thin handlers. The business logic is in `src/services/*`. Each route chains `requirePassenger` / `requireAdmin` / `requireAnyUser` (from `middleware/auth.js`, which reads the role from the signed JWT), then `validate(schemas.x)` (zod, `src/validation.js`), then `asyncHandler(...)`. Signal errors with `throw new HttpError(status, message)` (`src/errors.js`). `middleware/errorHandler.js` turns them into `{ error }` JSON without stack traces.
- **Concurrency invariants:** keep these when you edit services.
  - Booking (`bookingService.createBooking`) reserves the seat with one atomic `Flight.findOneAndUpdate` filtered on the seat being in `seatAvailability.economy`, plus `$pull`. If the booking insert fails, the code puts the seat back. A partial unique index on Booking (`flightId`+`seat` for confirmed bookings) is the backstop.
  - Cancel and check-in move the booking state with a conditional `findOneAndUpdate`, so the seat is released once at most.
  - Scheduler reminders claim `notificationsSent.<24h|12h|2h>` atomically **before** sending, which makes them exactly-once. `reviewNotification` does the same for post-flight review emails.
  - Reviews live in a single `Airline` document (keyed by `AIRLINE_CODE`). A review is appended and the average recomputed in one pipeline-update upsert.
- **Server-owned data:** the price is taken from the flight record and the username from the token. Fields sent by the client for these are ignored. Ownership checks return 404, not 403, so callers cannot probe booking ids.
- **Scheduler** (`services/scheduler.js`): node-cron runs every minute. It marks flights departed, sends reminders, completes bookings and asks for reviews when flights arrive, and deletes stale flights (`FLIGHT_RETENTION_HOURS`). The job functions take `now` and are exported, so tests call them directly. `DISABLE_SCHEDULER=true` turns it off.
- **Email** (`services/mailer.js`): uses Brevo's HTTPS API if `BREVO_API_KEY` is set (Render's free tier blocks SMTP), otherwise SMTP, otherwise skips sending without error. The email text lives in `services/notifications.js`. Booking-confirmation emails are fire-and-forget.

## Tests

- `tests/setup/env.js` sets `NODE_ENV=test`, a test `JWT_SECRET` and `DISABLE_SCHEDULER`. `tests/setup/afterEnv.js` starts an in-memory Mongo and **jest-mocks `services/mailer`**: sent mail goes to `mailer.__outbox`. All collections are cleared after each test.
- `tests/helpers.js` provides fixtures (`makePassenger`, `makeAdmin`, `makeFlight`, `makeAirports`) that return signed tokens, plus `auth(token)` headers and `waitForMail()`. Use these rather than going through the register/login endpoints.
- Rate limiting on `/api/auth` is skipped in tests.

## Frontend architecture

- All HTTP goes through `src/api.js`. `api(path, { method, body, query })` prefixes `REACT_APP_API_URL` (a build-time env var), attaches the JWT, throws `Error(data.error)` on non-2xx, and clears the session on 401.
- The session (`{ token, user }`) is stored in `localStorage` under `session`. `src/auth.js` provides `useSession()`, which re-renders on the `session-changed` event, and `<RequireRole role=...>` route guards. Routes are declared in `src/App.js`, whose `hideNavbarPaths` list controls where the navbar is shown.
- The UI came from an upstream project, so file and route names are inconsistent (e.g. `Flightselect.js` and `LoginPage.js` sit at the `src/` root, the admin panels are `Admin1_*.js`, routes are mixed-case such as `/FlightSelect` and `/RR`). Follow the existing names rather than renaming.

## Deployment

`render.yaml` defines a Docker web service for the API (`rootDir: backend`) and a static site for the UI with an SPA rewrite. MongoDB runs on Atlas. With `NODE_ENV=production`, the API refuses a `JWT_SECRET` that starts with the `dev-only` example prefix.
