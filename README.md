# StagePass — Event Ticket Booking System (TDD Kata)

A full-stack **Event Ticket Booking System** built with **Test-Driven Development (TDD)**, clean layered architecture (SOLID), persistent **SQLite** storage via **Prisma**, a **Node.js / TypeScript / Express** REST API secured with **JWT**, and a responsive **React + TypeScript + Tailwind CSS** single-page application.

**Live Application:** https://stagepass-frontend-y08b.onrender.com

---

## Table of Contents

- [Project Overview & Architecture](#project-overview--architecture)
- [Core Features & Business Rules](#core-features--business-rules)
- [API Endpoints](#api-endpoints)
- [Local Setup & Running](#local-setup--running)
- [Running Tests & Test Report](#running-tests--test-report)
- [Application Screenshots](#application-screenshots)
- [My AI Usage](#my-ai-usage)

---

## Project Overview & Architecture

The repository is structured into two cleanly decoupled applications:

- **`backend/`** — Node.js + TypeScript + Express RESTful API backed by SQLite (`prisma/schema.prisma`)
  - **Layered SOLID architecture**:
    - `src/routes/` — Express routers + JWT & Admin authorization middleware
    - `src/controllers/` — Request parsing and HTTP response translation
    - `src/services/` — Business rules, validation, and orchestration (`AuthService`, `EventService`, `BookingService`)
    - `src/repositories/` — Data access abstractions (`IUserRepository`, `IEventRepository`, `IBookingRepository`) with Prisma implementations and transactional seat updates
    - `src/errors/` — Typed operational `AppError` hierarchy (`ValidationError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`)
    - `src/seed.ts` — Idempotent startup seeding for default Admin, Demo User, and sample upcoming events
- **`frontend/`** — React 19 + TypeScript + Vite + Tailwind CSS SPA
  - Modular UI components under `src/components/` (`AuthPanel`, `Navbar`, `EventSearchBar`, `EventCard`, `BookTicketsModal`, `MyBookingsView`, `ETicketModal`, `AdminEventsView`, `EventFormModal`, `AddSeatsModal`)
  - Typed API client in `src/api/client.ts`
- **`docs/screenshots/`** — Screenshots captured from the live running application
- **`prompts/`** — Complete, unedited AI session transcript exported directly from the tool

---

## Core Features & Business Rules

1. **Authentication & Role-Based Access Control**
   - User registration (`POST /api/auth/register`) and login (`POST /api/auth/login`) with `bcryptjs` password hashing and JWT tokens.
   - Public registration always creates `USER` accounts; privileged actions require `ADMIN` role (`403 Forbidden` otherwise).
   - All `/api/events` and `/api/bookings` endpoints require a valid `Bearer <token>` (`401 Unauthorized` otherwise).
2. **Event Management & Search**
   - Every event stores a unique `id`, unique `eventCode`, `name`, `venue`, `category` (`concert`, `conference`, `sports`, `theatre`), `dateTime`, `ticketPrice`, and `seatsAvailable`.
   - Duplicate `eventCode` values on create or update are rejected (`409 Conflict`).
   - `GET /api/events` returns upcoming events chronologically; `GET /api/events/search` filters by `name`, `venue`, `category`, date range (`startDate`, `endDate`), and price range (`minPrice`, `maxPrice`).
3. **Transactional Bookings & Cancellations**
   - Ticket count must be a whole number >= 1 and <= `seatsAvailable`.
   - Past events (`dateTime <= now`) cannot be booked.
   - Bookings run inside a database transaction (`prisma.$transaction`) with conditional seat decrementing and store `totalPrice` calculated at the time of booking (`ticketPrice * tickets`), `bookedAt`, and `status` (`confirmed` / `cancelled`).
   - Only the user who created a booking can cancel it, and only before the event starts. Cancellation sets status to `cancelled`, restores seats to `seatsAvailable`, and prevents double cancellation.
4. **Digital E-Ticket Pass & QR Verification**
   - Every confirmed booking in **My Bookings** includes a **View E-Ticket** pass modal featuring a scannable QR code (`qrcode`), unique Pass ID (`SP-<EVENT_CODE>-<BOOKING_ID>`), ticket holder details, PNG QR download, and print-ready ticket view.

---

## API Endpoints

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new user account and receive JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive JWT |
| `GET` | `/api/auth/me` | Protected | Get logged-in user profile |
| `GET` | `/api/events` | Protected | List all upcoming events |
| `GET` | `/api/events/search` | Protected | Search events (`name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`) |
| `POST` | `/api/events` | Admin only | Create a new event |
| `PUT` | `/api/events/:id` | Admin only | Update an event's details |
| `DELETE` | `/api/events/:id` | Admin only | Delete an event |
| `POST` | `/api/events/:id/book` | Protected | Book `{ "tickets": N }` for an event |
| `POST` | `/api/events/:id/add-seats` | Admin only | Add `{ "seats": N }` to an event |
| `GET` | `/api/bookings/me` | Protected | List the logged-in user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel booking and restore seats |

---

## Local Setup & Running

### Prerequisites
- **Node.js** v18+ (tested on Node.js v22.14.0)
- **npm** v9+

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env   # On Windows PowerShell: Copy-Item .env.example .env
npx prisma generate
npx prisma migrate dev
npm run dev
```

The backend API runs on `http://localhost:4000` and automatically seeds:
- **Admin account**: `admin@eventhub.local` / `AdminPassword123!`
- **Demo user account**: `alex@eventhub.local` / `UserPassword123!`
- **5 sample upcoming events** (including a sold-out event to demonstrate disabled booking state)

### 2. Frontend Setup

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api` requests automatically to `http://localhost:4000`.

### Production Build

```bash
# Backend
cd backend && npm run build && npm start

# Frontend
cd frontend && npm run build && npm run preview
```

---

## Running Tests & Test Report

See the complete test breakdown and coverage summary in [TEST_REPORT.md](./TEST_REPORT.md).

```bash
# Run backend tests with coverage (34/34 passing across 5 suites)
cd backend
npm run test:coverage

# Run frontend tests (6/6 passing)
cd frontend
npm test
```

---

## Application Screenshots

### 1. Sign In & Registration Portal
![Sign In Portal](./docs/screenshots/01-login.png)

### 2. Upcoming Events Dashboard & Multi-Filter Search
![Upcoming Events Dashboard](./docs/screenshots/02-events-dashboard.png)

### 3. Ticket Booking Modal (Live Total & Seat Safeguards)
![Book Tickets Modal](./docs/screenshots/03-book-tickets-modal.png)

### 4. My Bookings & Cancellation
![My Bookings](./docs/screenshots/04-my-bookings.png)

### 5. Digital E-Ticket Pass (QR Code & Print/Download)
![Digital E-Ticket QR Pass](./docs/screenshots/06-eticket-qr-pass.png)

### 6. Admin Event Studio (Create, Update, Add Seats, Delete)
![Admin Event Studio](./docs/screenshots/05-admin-studio.png)

---

## My AI Usage

### AI Tools Used
- **Google Antigravity (Gemini)** — Agentic coding assistant used inside the local IDE workspace for planning, test-first authoring, implementation, verification, and documentation.

### How AI Was Used
1. **Architecture & TDD Workflow Planning**: Used Antigravity to map every requirement and business rule from the kata specification into a layered TypeScript architecture (repositories, services, controllers, error classes) and a strict Red-Green-Refactor commit plan.
2. **Test-First Backend Implementation**: Used Antigravity to write isolated Jest + Supertest integration test suites (`auth.test.ts`, `events.test.ts`, `bookings.test.ts`, `system.test.ts`) against real temporary SQLite files before implementing the corresponding repositories, services, and routes.
3. **Frontend Implementation & Testing**: Used Antigravity to scaffold the React + Vite + Tailwind CSS SPA, implement role-aware views (`Upcoming Events`, `My Bookings`, `Admin Studio`) and modals, and write React Testing Library unit tests (`AppComponents.test.tsx`).
4. **Live Verification & Screenshots**: Used Antigravity to run the backend and frontend servers locally, verify end-to-end user/admin booking and cancellation flows in headless Chrome, capture live UI screenshots, and assemble the test report and documentation.

### Reflection on AI Impact
- **Strengths**: Working with AI in a strict Red-Green-Refactor loop kept requirements tightly verified at every step—writing the failing tests first prevented missing edge cases such as historical booking price preservation, double-cancellation prevention, role escalation guards, and atomic seat updates.
- **Verification Discipline**: Whenever environment constraints surfaced (for example, `better-sqlite3` native C++ compilation failing on Windows without Visual Studio Build Tools), switching to Prisma with SQLite and verifying every change by actually executing the full Jest and Vitest suites ensured high confidence without guesswork.
- **Responsibility**: Every generated file, test assertion, and commit was reviewed and verified against live command outputs before moving to the next step.
