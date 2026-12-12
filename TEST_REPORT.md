# Test Report — StagePass Event Ticket Booking System

## Summary

| Suite | Runner | Test Files / Suites | Tests Passed | Tests Failed | Coverage (Statements / Functions) |
| --- | --- | --- | --- | --- | --- |
| Backend API & Business Logic | Jest + Supertest (`npm run test:coverage`) | 5 suites passed | 34 passed | 0 failed | 92.65% statements / 100% functions |
| Frontend React Components | Vitest + React Testing Library (`npm test`) | 1 file passed | 7 passed | 0 failed | Component behavioral tests |
| **Total** | **Jest + Vitest** | **6 suites passed** | **41 passed** | **0 failed** | — |

---

## Backend Test Suite (`backend/tests/`)

Command executed in `backend/`:
```bash
npm run test:coverage
```

### Passing Suites & Cases (34 / 34)
1. **`tests/auth.test.ts` (10 tests)**
   - Registers a new user, hashes password, and returns JWT without exposing `passwordHash`
   - Normalizes email casing and prevents `ADMIN` role escalation on public registration
   - Rejects duplicate email registration with `409 Conflict`
   - Rejects invalid registration input (empty name, invalid email, short password) with `400 Bad Request`
   - Logs in an existing user with valid credentials and returns JWT
   - Rejects wrong password (`401`), non-existent user (`401`), and missing fields (`400`)
   - Enforces JWT auth middleware (`401` on missing/invalid Bearer token, `200` on valid token for `GET /api/auth/me`)

2. **`tests/events.test.ts` (11 tests)**
   - Enforces JWT authentication (`401`) on all `/api/events` endpoints
   - Allows `ADMIN` to create events with all required fields (`201`)
   - Forbids non-admin users from creating events (`403`)
   - Rejects duplicate `eventCode` (`409`) and invalid event fields (`400`)
   - Lists only upcoming events sorted chronologically on `GET /api/events`
   - Filters by `name`, `venue`, `category` (case-insensitive), price range, and date range on `GET /api/events/search`
   - Rejects invalid price or date range parameters (`400`)
   - Allows `ADMIN` to update events (preserving own `eventCode` while rejecting another event's code with `409`) and delete events (`200`/`404`), while forbidding non-admin users (`403`)

3. **`tests/bookings.test.ts` (8 tests)**
   - Books tickets, snapshots `totalPrice` at booking time, creates `confirmed` booking, and decrements `seatsAvailable`
   - Rejects invalid ticket counts (`0`, negative, decimal, string, missing) with `400` without mutating `seatsAvailable`
   - Rejects booking more tickets than available (`400`) without mutating `seatsAvailable`
   - Rejects booking for past events (`400`) without mutating `seatsAvailable`
   - Allows `ADMIN` to add seats via `POST /api/events/:id/add-seats` and forbids non-admin users (`403`)
   - Returns only the authenticated user's bookings on `GET /api/bookings/me`
   - Allows booking owner to cancel before event start, restores seats, rejects double cancellation (`400`), and forbids other users/admins (`403`)
   - Forbids cancelling a booking after the event has already started (`400`)

4. **`tests/system.test.ts` (3 tests)**
   - Verifies `GET /api/health` (`200`) and unknown route handling (`404`)
   - Verifies idempotent database seeding (`seedInitialData`)
   - Verifies malformed `:id` parameter rejection (`400`) and missing resource responses (`404`)

5. **`tests/concurrency.test.ts` (2 tests)**
   - Fires 10 parallel `POST /api/events/:id/book` requests for the last 4 seats via `Promise.all` and verifies 4 succeed, 6 are rejected, 0 server errors occur, and `seatsAvailable` stops at `0`
   - Fires 5 parallel 2-ticket booking requests against 3 available seats and verifies exactly 1 succeeds and `seatsAvailable` becomes `1`

### Backend Coverage Breakdown
- `src/app.ts`: 100% statements, 100% functions
- `src/seed.ts`: 100% statements, 100% functions
- `src/controllers/`: 91.66% statements, 100% functions
- `src/repositories/`: 98.59% statements, 100% functions
- `src/routes/`: 100% statements, 100% functions
- `src/services/`: 89.69% statements, 100% functions (`BookingService.ts` 100%, `AuthService.ts` 96.22%, `EventService.ts` 85%)
- `src/utils/params.ts`: 100% statements, 100% functions

---

## Frontend Test Suite (`frontend/src/__tests__/`)

Command executed in `frontend/`:
```bash
npm test
```

### Passing Cases (7 / 7)
1. `EventCard` enables booking for upcoming available events and disables the button for sold-out (`0` seats) or already-started events
2. `BookTicketsModal` updates live total price and submits the chosen ticket count
3. `MyBookingsView` renders the `Cancel` button exclusively for confirmed future bookings
4. `Navbar` hides `Admin Studio` for regular users and displays it for admins
5. `AuthPanel` toggles cleanly between Sign In and Create Account registration forms
6. `MyBookingsView` & `ETicketModal` show `View E-Ticket` only for confirmed bookings and render Pass ID, ticket holder details, generated QR code image, and isolated print trigger
7. `DeveloperBadge` renders the subtle animated "Developed by Anusuyadevi" footer attribution card
