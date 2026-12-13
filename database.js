'use strict';

const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DB_FILE = path.join(__dirname, 'data.sqlite');

const db = new DatabaseSync(DB_FILE);

// Check the database version before running any schema statements.
const currentVersion = db.prepare('PRAGMA user_version').get().user_version;
const SCHEMA_VERSION = 2;

if (currentVersion > SCHEMA_VERSION) {
  db.close();
  throw new Error(
    `Database schema version ${currentVersion} is newer than supported version ${SCHEMA_VERSION}.`
  );
}


db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    email_verified_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user_id
    ON sessions(user_id);

  CREATE INDEX IF NOT EXISTS idx_sessions_expires_at
    ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    job_id TEXT,
    company TEXT NOT NULL,
    role TEXT NOT NULL,
    date_applied TEXT,
    deadline TEXT,
    status TEXT NOT NULL DEFAULT 'applied'
      CHECK (status IN ('applied', 'interview', 'offer', 'rejected')),
    notes TEXT NOT NULL DEFAULT '',
    last_updated TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE (user_id, job_id)
  );

  CREATE INDEX IF NOT EXISTS idx_applications_user_id
    ON applications(user_id);

  CREATE INDEX IF NOT EXISTS idx_applications_user_status
    ON applications(user_id, status);

  CREATE TABLE IF NOT EXISTS application_status_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    application_id TEXT NOT NULL,
    status TEXT NOT NULL
      CHECK (status IN ('applied', 'interview', 'offer', 'rejected')),
    date TEXT NOT NULL,
    FOREIGN KEY (application_id)
      REFERENCES applications(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_status_history_application
    ON application_status_history(application_id);

  CREATE TABLE IF NOT EXISTS candidate_profiles (
    user_id TEXT PRIMARY KEY,
    skills TEXT NOT NULL DEFAULT '[]',
    preferred_fields TEXT NOT NULL DEFAULT '[]',
    german_level TEXT NOT NULL DEFAULT '',
    education_level TEXT NOT NULL DEFAULT '',
    preferred_locations TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS readiness_items (
    application_id TEXT NOT NULL,
    step_key TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0
      CHECK (completed IN (0, 1)),
    updated_at TEXT NOT NULL,
    PRIMARY KEY (application_id, step_key),
    FOREIGN KEY (application_id)
      REFERENCES applications(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS saved_jobs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    job_id TEXT NOT NULL,
    job_data TEXT NOT NULL,
    saved_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE (user_id, job_id)
  );

   CREATE TABLE IF NOT EXISTS comparison_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  job_data TEXT NOT NULL,
  position INTEGER NOT NULL,
  added_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE (user_id, job_id)
);

CREATE INDEX IF NOT EXISTS idx_comparison_jobs_user_position
  ON comparison_jobs(user_id, position);

CREATE TABLE IF NOT EXISTS recently_viewed_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  job_data TEXT NOT NULL,
  viewed_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE (user_id, job_id)
);

CREATE INDEX IF NOT EXISTS idx_recently_viewed_user_viewed
  ON recently_viewed_jobs(user_id, viewed_at);


  CREATE TABLE IF NOT EXISTS seen_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  seen_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE (user_id, job_id)
);

CREATE INDEX IF NOT EXISTS idx_seen_jobs_user_seen
  ON seen_jobs(user_id, seen_at);

  CREATE TABLE IF NOT EXISTS job_alerts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    keyword TEXT NOT NULL DEFAULT '',
    field TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    year TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'all',
    last_matched_job_ids TEXT NOT NULL DEFAULT '[]',
    last_checked_at TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_job_alerts_user_id
    ON job_alerts(user_id);

  CREATE TABLE IF NOT EXISTS tracker_notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT '',
    job_id TEXT,
    created_at TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0
      CHECK (is_read IN (0, 1)),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_notifications_user_created
    ON tracker_notifications(user_id, created_at);

  CREATE TABLE IF NOT EXISTS user_preferences (
    user_id TEXT PRIMARY KEY,
    preferences_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );


CREATE TABLE IF NOT EXISTS recent_searches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  keyword TEXT NOT NULL DEFAULT '',
  field TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'all',
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_recent_searches_user_created
  ON recent_searches(user_id, created_at);


  CREATE TABLE IF NOT EXISTS assistant_profiles (
    user_id TEXT PRIMARY KEY,
    profile_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS cv_documents (
    user_id TEXT PRIMARY KEY,
    cv_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS cv_checklists (
    user_id TEXT PRIMARY KEY,
    checks_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// Version 1: initial SQLite account-data schema.
if (currentVersion < 1) {
  db.exec('PRAGMA user_version = 1');
}

// Version 2: persistent authentication rate limits.
let version = db.prepare('PRAGMA user_version').get().user_version;

if (version < 2) {
  db.exec('BEGIN IMMEDIATE');

  try {
    db.exec(`
      CREATE TABLE auth_rate_limits (
        bucket_key TEXT PRIMARY KEY,
        attempts INTEGER NOT NULL CHECK (attempts >= 0),
        window_started_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE INDEX idx_auth_rate_limits_updated
        ON auth_rate_limits(updated_at);

      PRAGMA user_version = 2;
    `);

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

module.exports = db;