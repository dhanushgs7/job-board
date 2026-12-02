# Job Board with Saved Jobs

A small job board where students can save jobs they like and come back to them later.

## What I Built

**Features:**
- **Job listing** - Fetches and displays 5 sample jobs from `/api/jobs`
- **Save button** on each job card - sends `POST /api/saved` with `{ jobId }`
- **Saved jobs list** - shows saved jobs via `GET /api/saved`, persists across page reloads
- **Remove button** on saved jobs - sends `DELETE /api/saved/:jobId`
- **Duplicate prevention** - saving the same job twice keeps only one copy
- **Error handling** - unknown job IDs return clear 404 errors, not crashes

**API Endpoints:**
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/jobs` | List all available jobs |
| GET | `/api/saved` | List saved jobs (full job objects) |
| POST | `/api/saved` | Save a job `{ "jobId": "..." }` |
| DELETE | `/api/saved/:jobId` | Remove a saved job |

**Persistence:** Saved job IDs stored in `data/saved-jobs.json` (JSON file, no database needed).

---

## How to Run

**Requirements:** Node 20+

```bash
# Install nothing - zero dependencies
npm start
# Opens http://localhost:3000
```

---

## How to Run Tests

```bash
npm test
# Runs 10 tests using Node's built-in test runner (node --test)
```

**Test Coverage:**
- `GET /api/jobs` - returns all jobs
- `GET /api/saved` - empty initially, returns saved jobs after adding
- `POST /api/saved` - valid save, missing jobId (400), unknown jobId (404), duplicate prevention
- `DELETE /api/saved/:jobId` - removes saved job, 404 for not-saved job
- Persistence - saved jobs survive server restart

---

## One Design Decision & Why

**Decision:** Store only job IDs in `saved-jobs.json`, not full job objects.

**Why:** 
- **Single source of truth** - job details (title, company, location, salary) live in one place (`server.js` JOBS array). If job data changes, saved list automatically reflects updates.
- **Smaller storage** - IDs are tiny vs full objects.
- **Simpler deletion** - just splice the ID from the array.
- **Trade-off:** Requires a join on `GET /api/saved` (filter JOBS by saved IDs), but with ~5 jobs this is trivial. For larger datasets, I'd add an index or cache.

---

## What I'd Do Next

1. **User sessions** - Currently all users share one saved list. Add cookie-based sessions so each student has their own saved jobs.
2. **Search & filter** - Add query params to `/api/jobs` (e.g., `?location=Remote&search=frontend`).
3. **Input validation** - Add stricter validation (e.g., jobId format, length limits).
4. **Rate limiting** - Prevent abuse of save/remove endpoints.
5. **Frontend polish** - Loading states, optimistic UI updates, keyboard accessibility.
6. **Dockerfile** - Containerize for easy deployment.
7. **CI/CD** - GitHub Actions to run tests on every push.