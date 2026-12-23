# Ausbildung Tracker

A full-stack platform for discovering IT Ausbildung opportunities in Germany, evaluating job suitability, and managing applications from one place.

Find opportunities, compare job requirements with your candidate profile, and keep track of your application progress.

---

## Screenshots

<!-- Add your screenshots to a screenshots/ folder and replace the placeholders below. -->

### Dashboard
![Ausbildung Tracker Dashboard](screenshots/dashboard.png)

### Job Search
![Job Search](screenshots/job-search.png)

### Candidate Profile & Job Matching
![Candidate Profile and Job Matching](screenshots/job-matching.png)

### Application Tracker
![Application Tracker](screenshots/application-tracker.png)

---

## Features

### Job Search
- Live job search through the Bundesagentur für Arbeit API.
- Ausbildung offers through the Ausbildungssuche API.
- Search and filter by keyword, location, field, and starting year.
- Job details and external application links.
- Pagination and load more.
- Recently viewed jobs and recent searches.

### Candidate Profile & Job Matching
- Candidate profiles with skills, education, German level, and preferences.
- C++ matching engine integrated with the Node.js backend.
- Estimated job suitability scores.
- Match breakdown and matched skills.
- Distinction between explicit employer skill requirements and inferred occupational skills.
- Identification of unavailable job information.

*Matching scores are estimates, not guarantees of application success or employer decisions.*

### Application Tracking
- Track jobs and manage applications.
- Update application status, application date, deadlines, and notes.
- Dashboard statistics and application progress.
- Upcoming deadline management.
- Company breakdown and application analytics.
- Search, filter, and sort applications.

### Productivity
- Saved jobs and job comparison.
- Job tags and alerts.
- Browser notifications.
- New jobs since last visit.
- CSV export.
- Application backup and restore.
- Copy and share job details.
- Print job details.

### Reliability
- Job source health monitoring.
- Duplicate application protection.
- Input validation and backup validation.
- Per-user server-side data storage.

---

## Technology Stack

| Component | Technology |
|---|---|
| Backend | Node.js |
| Frontend | HTML, CSS, JavaScript |
| Job Matching | C++ |
| Build System | CMake |
| C++ JSON Library | nlohmann/json |
| Database | SQLite |
| Authentication | Argon2id password hashing |
| Sessions | Server-managed sessions |
| External Data | Bundesagentur für Arbeit APIs |

The Node.js backend uses built-in modules rather than Express.

---


## AI-Assisted Development

AI tools were used as development assistants during the development of Ausbildung Tracker. They helped with:

- Understanding frontend and backend concepts.
- Exploring implementation approaches and generating code suggestions.
- Debugging and troubleshooting.
- Database design and authentication implementation.
- Reviewing code for potential security and reliability improvements.
- Documentation and project organization.

AI assistance was used as a support tool, not as a replacement for the development process. The project involved making implementation decisions, testing functionality, reviewing code, and resolving technical issues.

This project is also part of my ongoing effort to strengthen my understanding of full-stack software development.

## Architecture

The application uses a client-server architecture with server-side authentication and account-isolated data storage.

- **Frontend:** Provides the job search, candidate profile, matching, and application management interfaces.
- **Backend:** Handles authentication, sessions, API requests, validation, and application workflows.
- **Database:** SQLite stores user accounts and account-specific application data.
- **Matching Engine:** A C++ application evaluates job suitability using candidate and job information.
- **External APIs:** Provide job listing data.

---

## Requirements

- Node.js 24.15.0 or newer
- CMake 3.20 or newer
- C++20-compatible compiler
- nlohmann/json C++ library
- Make or another supported CMake build tool

---

## Installation & Setup

### 1. Clone the repository

```bash
git clone https://github.com/nask-dev9/Ausbildung-tracker.git
cd ausbildung-tracker
```

Replace `YOUR_GITHUB_REPOSITORY_URL` with the repository's HTTPS or SSH URL.

### 2. Install and configure environment variables

Copy the example environment file:

```bash
cp .env.example .env
```

Generate a secure secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Set `RATE_LIMIT_SECRET` in `.env` to the generated 64-character hexadecimal value.

For local development:

```env
NODE_ENV=development
PORT=3000
APP_ORIGIN=http://localhost:3000
RATE_LIMIT_SECRET=your_generated_secret
```

Keep `.env` private. Never commit it or share its secret.

### 3. Build the C++ matching engine

```bash
cmake -S matcher -B matcher/build
cmake --build matcher/build
```

On Windows with MinGW:

```bash
cmake -S matcher -B matcher/build -G "MinGW Makefiles"
cmake --build matcher/build
```

Make sure CMake can find the nlohmann/json package.

### 4. Start the application

```bash
npm start
```

Open the application in your browser:

```text
http://localhost:3000
```

---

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
│   └── build/              # Generated locally
├── public/
│   ├── index.html
│   ├── app.js
│   ├── style.css
│   └── ...
├── server.js
├── auth.js
├── database.js
├── jobs.json
├── package.json
├── package-lock.json
├── .env.example
├── .gitignore
└── README.md
```

---

## Data & Privacy

- User accounts are managed by the Node.js backend.
- Passwords are stored as Argon2id hashes, never as plaintext.
- Authentication uses server-managed sessions.
- Applications, candidate profiles, saved jobs, preferences, activity history, CV data, and other account records are stored in SQLite and scoped to the authenticated user.
- Account backups are exported and restored through authenticated server endpoints.
- The legacy `data.json` storage system is no longer used by the application and remains excluded from version control.
- Public job listings are maintained separately in `jobs.json`.
- Theme and accessibility preferences may remain in browser storage.

---

## Current Limitations

- Job information depends on the availability and completeness of external APIs.
- Some job listings may not contain detailed employer requirements.
- Matching results are estimates based on available information.
- The C++ matcher must be built locally before using matching functionality.

---

## Future Improvements

- More comprehensive job requirement extraction.
- Improved explainable job matching.
- Better handling of incomplete job descriptions.
- Expand automated testing for authentication, account isolation, database operations, and application workflows.
- Improve deployment documentation and production monitoring.
- Continue improving the project by adding new features and enhancing existing functionality.
- Explore and integrate React and other modern technologies as part of future development.

---




## License

No license has currently been specified. All rights remain with the project author unless a license is added.

---

**Ausbildung Tracker** — Built as a personal project to make finding IT Ausbildung opportunities and managing applications in Germany easier.

