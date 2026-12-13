# Ausbildung Tracker

A full-stack Ausbildung job search and application management platform focused on IT Ausbildung opportunities in Germany.

The project combines live job listings, candidate profiles, an estimated job-matching engine, and application tracking in one place.

## Features

### Job Search
- Live job search through the Bundesagentur für Arbeit API.
- Ausbildung offers through the Ausbildungssuche API.
- Search and filter by keyword, location, field and starting year.
- Job details and external application links.
- Pagination and load more.
- Recently viewed jobs and recent searches.

### Candidate Profile and Job Matching
- Create a candidate profile with skills, education, German level and preferences.
- C++ matching engine integrated with the Node.js backend.
- Estimated job suitability scores.
- Match breakdown and matched skills.
- Distinction between explicit employer skill requirements and inferred occupational skills.
- Identification of unavailable job information.

*Matching scores are estimates, not guarantees of application success or employer decisions.*

### Application Tracking
- Track jobs and manage applications.
- Update application status, application date, deadlines and notes.
- Dashboard statistics and application progress.
- Upcoming deadline management.
- Company breakdown and application analytics.
- Search, filter and sort applications.

### Productivity
- Saved jobs.
- Job comparison.
- Job tags.
- Job alerts and browser notifications.
- New jobs since last visit.
- CSV export.
- Application backup and restore.
- Copy and share job details.
- Print job details.

### Reliability
- Job source health monitoring.
- Duplicate application protection.
- Input validation and backup validation.
- Local application data storage.

## Technology Stack

| Component | Technology |
|---|---|
| Backend | Node.js |
| Frontend | HTML, CSS, JavaScript |
| Job matching | C++ |
| Build system | CMake |
| JSON handling in C++ | nlohmann/json |
| Application storage | SQLite (per-user server-side storage) |
| Authentication | Argon2id password hashing and server-managed sessions |
| External data | Bundesagentur für Arbeit APIs |

The Node.js backend uses built-in modules rather than Express.

## Requirements

- Node.js
- CMake 3.20 or newer
- C++20-compatible compiler
- nlohmann/json C++ library
- Make or another supported CMake build tool

## Installation and Setup

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd ausbildung-tracker
```

Replace `YOUR_GITHUB_REPOSITORY_URL` with your actual repository URL.



### 2. Configure environment variables

Copy `.env.example` to `.env` and configure the required values.

```bash
cp .env.example .env
```

Generate a secure secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Set `RATE_LIMIT_SECRET` to the generated 64-character hexadecimal value.

For local development:

```env
NODE_ENV=development
PORT=3000
APP_ORIGIN=http://localhost:3000
RATE_LIMIT_SECRET=your_generated_secret
```

For production, set `NODE_ENV=production` and configure `APP_ORIGIN` with your public HTTPS origin. Keep `.env` private and never commit it.



### 3. Build the C++ matcher

```bash
cmake -S matcher -B matcher/build
cmake --build matcher/build
```

On Windows with MinGW, use:

```bash
cmake -S matcher -B matcher/build -G "MinGW Makefiles"
cmake --build matcher/build
```

Make sure CMake can find the nlohmann/json package.

### 4. Start the Node.js server

```bash
node --env-file=.env server.js

```

Open:

```text
http://localhost:3000
```

## Project Structure

```text
ausbildung-tracker/
├── JobSources/
│   ├── ba.js
│   ├── ausbildung.js
│   └── index.js
├── matcher/
│   ├── main.cpp
│   ├── CMakeLists.txt
│   └── build/              # Generated locally, not committed
├── public/
│   ├── index.html
│   ├── app.js
│   ├── style.css
│   └── ...
├── server.js
├── jobs.json
├── package-lock.json
├── .gitignore
└── README.md
```


## Data and Privacy

- User accounts are managed by the Node.js backend.
- Passwords are stored as Argon2id hashes, never as plaintext.
- Authentication uses secure server-managed sessions.
- Applications, candidate profiles, saved jobs, preferences,
  activity history, CV data and other account records are stored
  in SQLite and scoped to the authenticated user.
- Account backups are exported and restored through authenticated
  server endpoints.
- The `data.json` file was used by the legacy storage system and
  is no longer used by the application.
- `data.json` remains excluded from version control.
- Public job listings are maintained separately in `jobs.json`.
- Theme and accessibility preferences may remain in browser storage.

## Current Limitations

- Job information depends on the availability and completeness of external APIs.
- Some job listings may not contain detailed employer requirements.
- Matching results are estimates based on available information.
- The C++ matcher must be built locally before using matching functionality.

## Future Improvements

- More comprehensive job requirement extraction.
- Improved explainable job matching.
- Better handling of incomplete job descriptions.
- Expand automated testing for authentication, account isolation,
  database operations and application workflows.
- Improve deployment documentation and production monitoring.

---

Built as a personal project to make searching for IT Ausbildung opportunities and managing applications in Germany easier.

<!-- ///// -->
