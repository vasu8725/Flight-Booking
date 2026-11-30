# Flight Booking Platform

A full-stack flight booking application: passengers search flights (one-way or round trip), pick a seat, book, check in, manage their trips and review the airline; admins manage airports and flights, including bulk daily/weekly schedules.

**Stack:** React · Node.js / Express · MongoDB (Mongoose) · JWT · Docker · Jest + Supertest

> **Live demo:** _TODO – add the Render URL after deploying (see [Deployment](#deployment))_
> **API health:** _TODO – `https://<your-api>.onrender.com/health`_

## Origin and what changed

Based on [AravindN20/Flight-Booking](https://github.com/AravindN20/Flight-Booking), which provided the original React UI and feature set. This version adds the following on top of it:

- **Backend rewritten** with JWT authentication, role-based access control, request validation, server-side pricing, atomic seat reservation, and secrets moved out of the code into environment variables.
- **Notifications reworked**: the scheduler sends each reminder exactly once, and email can go through an HTTPS API (Brevo) on hosts that block SMTP.
- **Frontend reworked** to use the new authenticated API, with route guards and a configurable API URL.
- **Jest + Supertest test suite**, Docker Compose for local use, and a Render + MongoDB Atlas deployment setup.

## Features

**Passengers** – register / log in · search one-way and round-trip flights · seat map · booking with email confirmation · web check-in (opens 24 h before departure) · trips (current / completed / cancelled) and cancellation · profile editing · flight status lookup · ratings & reviews (only for flights you completed, once per flight).

**Admins** – log in with a separate admin role · add / edit / cancel flights · add daily or weekly recurring schedules (N flights at once) · add / remove airports · view flights by day or all flights. Cancelling a flight cancels every booking on it and emails the passengers; changing a schedule updates bookings and notifies passengers.

**Emails (Nodemailer / Brevo + node-cron)** – booking confirmation, 24 h / 12 h / 2 h departure reminders, schedule-change and cancellation notices, post-flight review requests. A scheduler runs every minute and also updates flight status (departed / reached) and completes bookings.

## Security & correctness

| Concern | How it is handled |
|---|---|
| Authentication | JWT (HS256, 7-day default expiry) issued at login/registration; `JWT_SECRET` is mandatory (≥ 32 chars) and the app refuses to start without it – there is no default secret |
| Authorization | Role-based access control (`passenger` / `admin`) enforced by middleware on every protected route; the role is part of the signed token and admins can only be created by another admin or from `ADMIN_*` env vars |
| Passwords | bcrypt-hashed (cost 12), never returned by the API; constant-time-ish login (dummy hash for unknown users) |
| Input | Every request is validated with zod; objects such as `{"$ne": null}` are rejected, so NoSQL operator injection fails before reaching MongoDB |
| Pricing | The booking price is read from the flight on the server; any price/username sent by a client is ignored |
| No double booking | A seat is reserved with one atomic `findOneAndUpdate` + `$pull`; a partial unique index (one confirmed booking per flight+seat) is a second line of defence. Cancelling releases the seat exactly once |
| Ownership | A passenger can only read / cancel / check in to their own bookings (others get 404) |
| Hardening | `helmet`, CORS allow-list, request-size limit, rate limiting on `/api/auth`, no stack traces in error responses |
| Secrets | Only environment variables; `.env` is git-ignored, `.env.example` documents each variable |

## Project layout

```
backend/    Express API (src/), Jest + Supertest tests (tests/), Dockerfile
frontend/   React app (create-react-app), Dockerfile + nginx.conf
docker-compose.yml   MongoDB + API + web UI for local use
render.yaml          Render Blueprint (API as Docker service, UI as static site)
```

## Run locally with Docker Compose

Requires Docker with Compose V2.

```bash
cp .env.example .env
# edit .env: set JWT_SECRET (see the comment in the file) and ADMIN_PASSWORD
docker compose up --build
```

- UI: http://localhost:3000
- API: http://localhost:5000/health
- Admin login: the `ADMIN_USERNAME` / `ADMIN_PASSWORD` from your `.env` (Login page → *Admin*)
- Sample airports and 14 days of flights are created automatically (`SEED_DEMO_DATA=true`)

Data lives in the `mongo-data` volume. `docker compose down` keeps it; `docker compose down -v` deletes it.

## Run without Docker

```bash
# 1. MongoDB running locally (or an Atlas URI)
cd backend && cp .env.example .env     # edit JWT_SECRET, ADMIN_PASSWORD, MONGO_URI
npm install && npm run dev             # http://localhost:5000

# 2. In another terminal
cd frontend && cp .env.example .env    # REACT_APP_API_URL=http://localhost:5000
npm install && npm start               # http://localhost:3000
```

## Tests

```bash
cd backend
npm install
npm test
```

The suites use `mongodb-memory-server`, so a real MongoDB runs in-process (the first run downloads a MongoDB binary). They cover: registration/login and JWT tampering (wrong secret, `alg: none`, expired, forged role) · a role-based access matrix over every protected endpoint · booking rules, server-side pricing and cancellation · **25 concurrent requests for the same seat → exactly one succeeds** · flight create/update/cancel, daily/weekly schedules, search and round trip · reviews (eligibility, once per flight, concurrent average) · scheduler (reminders sent exactly once, status changes, review requests, cleanup).

## API overview

| Method & path | Access |
|---|---|
| `POST /api/auth/register`, `POST /api/auth/login` | public |
| `GET /api/auth/me` | any logged-in user |
| `POST /api/auth/admins` | admin |
| `GET /api/airports`, `/api/airports/:city`, `/api/airports/country/:country` | public |
| `POST/PUT/DELETE /api/airports…` | admin |
| `GET /api/flights/search?from&to&startDate[&endDate&tripType=roundtrip]` | public |
| `GET /api/flights/:flightNumber`, `/:flightNumber/seats` | public |
| `GET /api/flights`, `/api/flights/by-date`; `POST /api/flights`, `/daily?count=N`, `/weekly?count=N`; `PUT/DELETE /api/flights/:flightNumber` | admin |
| `POST /api/bookings`, `GET /api/bookings/mine`, `PUT /api/bookings/:id/checkin` | passenger |
| `GET /api/bookings/:id`, `DELETE /api/bookings/:id` | owner or admin |
| `GET /api/passengers/me`, `PUT /api/passengers/me` | passenger |
| `GET /api/reviews` (public), `POST /api/reviews` | passenger |

## Deployment

Database on **MongoDB Atlas**, API as a **Docker web service on Render**, UI as a **Render static site**.

1. **Atlas** – create a free cluster, a database user, and under *Network Access* allow `0.0.0.0/0` (Render's free tier has no fixed IP). Copy the `mongodb+srv://…` connection string and add a database name, e.g. `…mongodb.net/flightbooking`.
2. **Push this repo to GitHub**, then in Render choose **New → Blueprint** and select it (it reads `render.yaml`). Fill in the prompted variables:
   - API: `MONGO_URI`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `CORS_ORIGINS` (the web UI's URL, no trailing slash); `JWT_SECRET` is generated for you
   - Web: `REACT_APP_API_URL` (the API's URL)
   Because the two URLs reference each other, create both services first, then set the two URL variables and redeploy.
3. **Check** `https://<api>.onrender.com/health`, open the web URL and log in as admin.

> **Email on Render:** free Render web services block outbound SMTP ports (25, 465, 587). Use an HTTPS email API instead: create a free [Brevo](https://www.brevo.com) account, verify a sender address, and set `BREVO_API_KEY` and `MAIL_FROM` on the API. With neither Brevo nor SMTP configured the app works normally and simply skips emails.
>
> Free Render services also sleep after inactivity, so the first request can take ~30–60 s. The reminder scheduler only runs while the API is awake.

## Environment variables (API)

See [`backend/.env.example`](backend/.env.example) for the full list with comments.
