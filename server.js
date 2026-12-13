/*
 * Ausbildung Application Tracker — Backend Server
 * ------------------------------------------------
 * Built with Node.js core modules.
 *
 * What this file does:
 * 1. Serves frontend files from the /public folder.
 * 2. Provides authenticated REST APIs.
 * 3. Stores account data in SQLite through database.js.
 * 4. Uses auth.js for password hashing and session management.
 * 5. Loads public job listings from jobs.json.
 */


const http = require('http');

// Load local development secrets from .env.
// Existing system environment variables take priority.
try {
  process.loadEnvFile();
} catch (error) {
  if (error.code !== 'ENOENT') {
    throw error;
  }
}

const fs = require('fs');
const path = require('path');
const url = require('url');
// /
const db = require('./database');
const auth = require('./auth');
const crypto = require('node:crypto');



// //// CHILD PROCESS  MODULE
const { spawn } = require('child_process');


// const {
//   searchAllSources,
//   getBAJobDetails
// } = require('./jobSources');


//  HERE IS THE CHANGES

const {
  searchAllSources,
  getBAJobDetails,
  getAusbildungJobDetails,
  getSourceHealth
} = require('./JobSources');


const NODE_ENV = process.env.NODE_ENV;

if (!['development', 'production'].includes(NODE_ENV)) {
  throw new Error(
    'NODE_ENV must explicitly be set to development or production.'
  );
}

const PORT = process.env.PORT || 3000;

const configuredAppOrigin = process.env.APP_ORIGIN;

if (NODE_ENV === 'production' && !configuredAppOrigin) {
  throw new Error('APP_ORIGIN must be configured in production.');
}

const APP_ORIGIN_URL = new URL(
  configuredAppOrigin || `http://localhost:${PORT}`
);

if (NODE_ENV === 'production' && APP_ORIGIN_URL.protocol !== 'https:') {
  throw new Error('APP_ORIGIN must use HTTPS in production.');
}

const APP_ORIGIN = APP_ORIGIN_URL.origin;

const JOBS_FILE = path.join(__dirname, 'jobs.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

// Validate dates strictly in YYYY-MM-DD format.
function normalizeApplicationDate(value) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  if (typeof value !== 'string') {
    return undefined;
  }

  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    return undefined;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return undefined;
  }

  return value;
}

// /// ADD NEW
// C++ Ausbildung matching executable
const MATCHER_EXE = path.join(
  __dirname,
  'matcher',
  'build',
  process.platform === 'win32' ? 'matcher.exe' : 'matcher'
);




function readJobs() {
  if (!fs.existsSync(JOBS_FILE)) {
    fs.writeFileSync(JOBS_FILE, '[]');
  }

  const raw = fs.readFileSync(JOBS_FILE, 'utf-8');
  return JSON.parse(raw);
}




// ---------------------------------------------------------------
// Helper: read a JSON body from an incoming request
// (Node doesn't parse this automatically like Express does,
// so we collect the raw data chunks ourselves.)
// ---------------------------------------------------------------




function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const MAX_BODY_SIZE = 1024 * 1024; // 1 MB
    const chunks = [];
    let size = 0;
    let finished = false;

    req.on('data', chunk => {
      if (finished) return;

      size += chunk.length;

      if (size > MAX_BODY_SIZE) {
        finished = true;

        const error = new Error('Request body too large.');
        error.statusCode = 413;
        reject(error);

        req.resume();
        return;
      }

      chunks.push(chunk);
    });

    req.on('end', () => {
      if (finished) return;
      finished = true;

      if (size === 0) {
        resolve({});
        return;
      }

      try {
        const body = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(body));
      } catch {
        const error = new Error('Invalid JSON.');
        error.statusCode = 400;
        reject(error);
      }
    });

    req.on('error', error => {
      if (finished) return;
      finished = true;
      reject(error);
    });
  });
}

// ---------------------------------------------------------------
// Helper: read larger JSON backup requests (maximum 10 MB)
// ---------------------------------------------------------------

function readBackupBody(req) {
  return new Promise((resolve, reject) => {
    const MAX_BODY_SIZE = 10 * 1024 * 1024;
    const chunks = [];
    let size = 0;
    let finished = false;

    req.on('data', chunk => {
      if (finished) return;

      size += chunk.length;

      if (size > MAX_BODY_SIZE) {
        finished = true;

        const error = new Error('Backup request too large.');
        error.statusCode = 413;
        reject(error);

        req.resume();
        return;
      }

      chunks.push(chunk);
    });

    req.on('end', () => {
      if (finished) return;
      finished = true;

      if (size === 0) {
        const error = new Error('Empty backup request.');
        error.statusCode = 400;
        reject(error);
        return;
      }

      try {
        const body = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(body));
      } catch {
        const error = new Error('Invalid backup JSON.');
        error.statusCode = 400;
        reject(error);
      }
    });

    req.on('error', error => {
      if (finished) return;
      finished = true;
      reject(error);
    });
  });
}
// ---------------------------------------------------------------
// Helper: send a JSON response with the right headers
// ---------------------------------------------------------------

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');


  res.setHeader(
  'Content-Security-Policy',
  "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://images.unsplash.com; connect-src 'self'"
);
}

function sendJson(res, statusCode, data) {
    setSecurityHeaders(res);
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}


// Persistent authentication rate limiting.
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

const LOGIN_IP_LIMIT = 30;
const LOGIN_ACCOUNT_IP_LIMIT = 10;
const REGISTER_IP_LIMIT = 10;

const RATE_LIMIT_SECRET = process.env.RATE_LIMIT_SECRET;

if (!RATE_LIMIT_SECRET || !/^[a-f0-9]{64}$/i.test(RATE_LIMIT_SECRET)) {
  throw new Error('RATE_LIMIT_SECRET must be a 64-character hexadecimal secret.');
}

// Convert sensitive identifiers into opaque, non-reversible database keys.
function createRateLimitKey(value) {
  return crypto
    .createHmac('sha256', RATE_LIMIT_SECRET)
    .update(value)
    .digest('hex');
}



// Read the current count, treating expired windows as empty.
function getRateLimitAttempts(bucketKey) {
  const record = db.prepare(`
    SELECT attempts, window_started_at
    FROM auth_rate_limits
    WHERE bucket_key = ?
  `).get(bucketKey);

  if (!record) return 0;

  if (Date.now() - record.window_started_at >= RATE_LIMIT_WINDOW_MS) {
    return 0;
  }

  return record.attempts;
}

// Record one attempt using a persistent SQLite upsert.
function recordRateLimitAttempt(bucketKey) {
  const now = Date.now();

  db.prepare(`
    INSERT INTO auth_rate_limits (
      bucket_key,
      attempts,
      window_started_at,
      updated_at
    )
    VALUES (?, 1, ?, ?)
    ON CONFLICT(bucket_key) DO UPDATE SET
      attempts = CASE
        WHEN excluded.window_started_at - auth_rate_limits.window_started_at
             >= ${RATE_LIMIT_WINDOW_MS}
        THEN 1
        ELSE auth_rate_limits.attempts + 1
      END,
      window_started_at = CASE
        WHEN excluded.window_started_at - auth_rate_limits.window_started_at
             >= ${RATE_LIMIT_WINDOW_MS}
        THEN excluded.window_started_at
        ELSE auth_rate_limits.window_started_at
      END,
      updated_at = excluded.updated_at
  `).run(bucketKey, now, now);
}



// Atomically check and consume one or more rate-limit buckets.
function consumeRateLimitAttempts(limits) {
  db.exec('BEGIN IMMEDIATE');

  try {

            // Remove expired rate-limit records.
    db.prepare(`
      DELETE FROM auth_rate_limits
      WHERE updated_at < ?
    `).run(Date.now() - RATE_LIMIT_WINDOW_MS);


    // Check every bucket before changing any of them.
    for (const { bucketKey, limit } of limits) {
      if (getRateLimitAttempts(bucketKey) >= limit) {
        db.exec('ROLLBACK');
        return false;
      }
    }

    // All buckets have capacity. Record the attempts together.
    for (const { bucketKey } of limits) {
      recordRateLimitAttempt(bucketKey);
    }

    db.exec('COMMIT');
    return true;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
// ///////

function getCurrentUser(req) {
  const cookieHeader = req.headers.cookie || '';

  const sessionCookies = cookieHeader
    .split(';')
    .map(part => part.trim())
    .filter(part => part.startsWith('ait_session='));

  if (sessionCookies.length !== 1) {
    return null;
  }

  const token = sessionCookies[0].slice('ait_session='.length);

  if (!token) {
    return null;
  }

  return auth.getSession(token);
}


// ---------------------------------------------------------------
// Run the C++ Ausbildung matching engine
// ---------------------------------------------------------------

function runMatcher(input) {
  return new Promise((resolve, reject) => {

    if (!fs.existsSync(MATCHER_EXE)) {
      return reject(new Error('C++ matcher executable not found.'));
    }
    const matcherEnv = {
  ...process.env
};

if (process.platform === 'win32') {
  matcherEnv.PATH = [
    'C:\\msys64\\ucrt64\\bin',
    process.env.PATH || ''
  ].filter(Boolean).join(path.delimiter);
}

const child = spawn(MATCHER_EXE, [], {
  cwd: __dirname,
  windowsHide: true,
  stdio: ['pipe', 'pipe', 'pipe'],
  env: matcherEnv
});

    // const child = spawn(MATCHER_EXE, [], {
    //   cwd: __dirname,
    //   windowsHide: true,
    //   stdio: ['pipe', 'pipe', 'pipe'],

    //   // MSYS2 runtime DLLs may be needed by matcher.exe.
    //   env: {
    //     ...process.env,
    //     PATH: `C:\\msys64\\ucrt64\\bin;${process.env.PATH || ''}`
    //   }
    // });

    let output = '';
    let errorOutput = '';
    let settled = false;

    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);

      if (error) reject(error);
      else resolve(result);
    };

    const timeout = setTimeout(() => {
      child.kill();
      finish(new Error('C++ matcher timed out.'));
    }, 10000);

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');

    child.stdout.on('data', chunk => {
      output += chunk;

      if (output.length > 1024 * 1024) {
        child.kill();
        finish(new Error('C++ matcher output is too large.'));
      }
    });

    child.stderr.on('data', chunk => {
  const remaining = 10000 - errorOutput.length;

  if (remaining > 0) {
    errorOutput += chunk.slice(0, remaining);
  }
});

    child.on('error', error => {
      finish(error);
    });

    child.on('close', code => {
      if (settled) return;

      if (code !== 0) {
        console.error('C++ matcher error:', errorOutput);

        return finish(
          new Error('C++ matcher exited with code ' + code)
        );
      }

     try {
  const result = JSON.parse(output);

  const validOutput =
    result &&
    typeof result === 'object' &&
    !Array.isArray(result) &&
    result.status === 'success' &&
    Array.isArray(result.results) &&
    result.results.every(item =>
      item &&
      typeof item === 'object' &&
      !Array.isArray(item) &&
      typeof item.matchPercentage === 'number' &&
      Number.isFinite(item.matchPercentage)
    );

  if (!validOutput) {
    return finish(
      new Error('C++ matcher returned an invalid response structure.')
    );
  }

  finish(null, result);

} catch (error) {
  console.error('Invalid C++ output:', output);
  finish(new Error('C++ matcher returned invalid JSON.'));
}
    });

    child.stdin.on('error', error => {
      finish(error);
    });

    child.stdin.end(JSON.stringify(input));
  });
}

// ---------------------------------------------------------------
// Serve static frontend files (index.html, style.css, app.js)
// ---------------------------------------------------------------
const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
};

function serveStatic(req, res) {
  setSecurityHeaders(res);

  let requestPath;

  try {
    requestPath = decodeURIComponent(url.parse(req.url).pathname || '/');
  } catch {
    res.writeHead(400);
    return res.end('Invalid URL');
  }

  if (requestPath === '/') requestPath = '/index.html';

  const filePath = path.resolve(PUBLIC_DIR, `.${requestPath}`);
  const relativePath = path.relative(PUBLIC_DIR, filePath);

  if (
    relativePath === '..' ||
    relativePath.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relativePath)
  ) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.realpath(PUBLIC_DIR, (rootError, realPublicDir) => {
    if (rootError) {
      res.writeHead(500);
      return res.end('Server error');
    }

    fs.realpath(filePath, (fileError, realFilePath) => {
      if (fileError) {
        res.writeHead(404);
        return res.end('Not found');
      }

      const realRelative = path.relative(realPublicDir, realFilePath);

      if (
        realRelative === '..' ||
        realRelative.startsWith(`..${path.sep}`) ||
        path.isAbsolute(realRelative)
      ) {
        res.writeHead(403);
        return res.end('Forbidden');
      }

      fs.readFile(realFilePath, (err, content) => {
        if (err) {
          res.writeHead(404);
          return res.end('Not found');
        }

        const ext = path.extname(realFilePath);

        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'text/plain'
        });

        res.end(content);
      });
    });
  });
}

// ---------------------------------------------------------------
// Validate backup structure before any database changes
// ---------------------------------------------------------------
const BACKUP_VALID_STATUSES = [
  'applied',
  'interview',
  'offer',
  'rejected'
];

function backupString(value, field, maxLength, allowEmpty = true) {
  if (
    typeof value !== 'string' ||
    value.length > maxLength ||
    (!allowEmpty && value.trim() === '')
  ) {
    throw new Error('Invalid backup field: ' + field);
  }

  return value;
}

function backupInteger(value, field, min, max) {
  if (
    !Number.isInteger(value) ||
    value < min ||
    value > max
  ) {
    throw new Error('Invalid backup field: ' + field);
  }

  return value;
}

function backupJson(value, field, maxBytes) {
  backupString(value, field, maxBytes, false);

  let parsed;

  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('Invalid JSON in backup field: ' + field);
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid JSON structure in backup field: ' + field);
  }

  return parsed;
}


function validateBackupApplications(data) {
  const applicationIds = new Set();
  const jobIds = new Set();

  for (const app of data.applications) {
    if (!app || typeof app !== 'object' || Array.isArray(app)) {
      throw new Error('Invalid application record.');
    }

    backupString(app.id, 'application.id', 200, false);
    backupString(app.company, 'application.company', 200, false);
    backupString(app.role, 'application.role', 200, false);

    if (app.job_id !== null) {
      backupString(app.job_id, 'application.job_id', 200, false);

      if (jobIds.has(app.job_id)) {
        throw new Error('Duplicate application job ID.');
      }

      jobIds.add(app.job_id);
    }

    if (!BACKUP_VALID_STATUSES.includes(app.status)) {
      throw new Error('Invalid application status.');
    }

    for (const field of ['date_applied', 'deadline']) {
  const normalized = normalizeApplicationDate(app[field]);

  if (normalized === undefined) {
    throw new Error(
      'Invalid application date in backup: ' + field
    );
  }

  app[field] = normalized;
}

    backupString(app.notes, 'application.notes', 10000, true);
    backupString(app.last_updated, 'application.last_updated', 100, false);
    backupString(app.created_at, 'application.created_at', 100, false);

    if (applicationIds.has(app.id)) {
      throw new Error('Duplicate application ID.');
    }

    applicationIds.add(app.id);
  }

  for (const item of data.application_status_history) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error('Invalid application status history record.');
    }

    if (!applicationIds.has(item.application_id)) {
      throw new Error('Status history references an unknown application.');
    }

    if (!BACKUP_VALID_STATUSES.includes(item.status)) {
      throw new Error('Invalid status history status.');
    }

     const historyDate = normalizeApplicationDate(item.date);

if (historyDate === undefined || historyDate === null) {
  throw new Error('Invalid status history date in backup.');
}

item.date = historyDate;

  }

  const readinessKeys = ['cv', 'cover', 'certs'];

  for (const item of data.readiness_items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error('Invalid readiness record.');
    }

    if (!applicationIds.has(item.application_id)) {
      throw new Error('Readiness record references an unknown application.');
    }

    if (!readinessKeys.includes(item.step_key)) {
      throw new Error('Invalid readiness step.');
    }

    backupInteger(item.completed, 'readiness.completed', 0, 1);
    backupString(item.updated_at, 'readiness.updated_at', 100, false);
  }

  return applicationIds;
}



function validateBackupJobCollections(data) {
  function validateJobRows(rows, section, maxCount) {
    if (rows.length > maxCount) {
      throw new Error('Too many records in ' + section + '.');
    }

    const ids = new Set();

    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        throw new Error('Invalid record in ' + section + '.');
      }

      backupString(row.job_id, section + '.job_id', 200, false);
      backupString(row.job_data, section + '.job_data', 256 * 1024, false);

      const job = backupJson(
        row.job_data,
        section + '.job_data',
        256 * 1024
      );

      if (
        Array.isArray(job) ||
        typeof job.id !== 'string' ||
        job.id !== row.job_id
      ) {
        throw new Error('Job ID mismatch in ' + section + '.');
      }

      if (ids.has(row.job_id)) {
        throw new Error('Duplicate job ID in ' + section + '.');
      }

      ids.add(row.job_id);
    }
  }

  validateJobRows(data.saved_jobs, 'saved_jobs', 10000);
  validateJobRows(data.comparison_jobs, 'comparison_jobs', 3);
  validateJobRows(data.recently_viewed_jobs, 'recently_viewed_jobs', 5);

  const positions = data.comparison_jobs
    .map(row => row.position)
    .sort((a, b) => a - b);

  positions.forEach((position, index) => {
    if (position !== index + 1) {
      throw new Error('Invalid comparison job positions.');
    }
  });

  const seenIds = new Set();

  if (data.seen_jobs.length > 10000) {
    throw new Error('Too many seen-job records.');
  }

  for (const row of data.seen_jobs) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      throw new Error('Invalid seen-job record.');
    }

    backupString(row.job_id, 'seen_jobs.job_id', 200, false);
    backupString(row.seen_at, 'seen_jobs.seen_at', 100, false);

    if (seenIds.has(row.job_id)) {
      throw new Error('Duplicate seen-job ID.');
    }

    seenIds.add(row.job_id);
  }

  for (const row of [
    ...data.saved_jobs,
    ...data.comparison_jobs,
    ...data.recently_viewed_jobs
  ]) {
    const field = data.saved_jobs.includes(row)
      ? 'saved_at'
      : data.comparison_jobs.includes(row)
        ? 'added_at'
        : 'viewed_at';

    backupString(row[field], field, 100, false);
  }
}


function validateBackupAlertsAndNotifications(data) {
  const alertIds = new Set();

  for (const alert of data.job_alerts) {
    if (!alert || typeof alert !== 'object' || Array.isArray(alert)) {
      throw new Error('Invalid job alert record.');
    }

    backupString(alert.id, 'job_alert.id', 100, false);

    if (alertIds.has(alert.id)) {
      throw new Error('Duplicate job alert ID.');
    }

    alertIds.add(alert.id);

    for (const field of ['keyword', 'field', 'location', 'year', 'source']) {
      backupString(alert[field], 'job_alert.' + field, 200);
    }

    const matchedIds = backupJson(
      alert.last_matched_job_ids,
      'job_alert.last_matched_job_ids',
      256 * 1024
    );

    if (
      !Array.isArray(matchedIds) ||
      matchedIds.length > 10000 ||
      matchedIds.some(id =>
        !['string', 'number'].includes(typeof id) ||
        String(id).length > 200
      )
    ) {
      throw new Error('Invalid matched job IDs.');
    }

    if (alert.last_checked_at !== null) {
      backupString(alert.last_checked_at, 'job_alert.last_checked_at', 100);
    }

    backupString(alert.created_at, 'job_alert.created_at', 100, false);
  }

  if (data.tracker_notifications.length > 50) {
    throw new Error('Too many notification records.');
  }

  const notificationIds = new Set();

  for (const notification of data.tracker_notifications) {
    if (
      !notification ||
      typeof notification !== 'object' ||
      Array.isArray(notification)
    ) {
      throw new Error('Invalid notification record.');
    }

    backupString(notification.id, 'notification.id', 100, false);

    if (notificationIds.has(notification.id)) {
      throw new Error('Duplicate notification ID.');
    }

    notificationIds.add(notification.id);

    backupString(notification.title, 'notification.title', 200, false);
    backupString(notification.message, 'notification.message', 2000);
    backupString(notification.type, 'notification.type', 50, false);

    if (notification.job_id !== null) {
      backupString(notification.job_id, 'notification.job_id', 200);
    }

    backupString(notification.created_at, 'notification.created_at', 100, false);
    backupInteger(notification.is_read, 'notification.is_read', 0, 1);
  }
}


function validateBackupSearchesAndCandidate(data) {
  if (data.recent_searches.length > 5) {
    throw new Error('Too many recent searches.');
  }

  for (const search of data.recent_searches) {
    if (!search || typeof search !== 'object' || Array.isArray(search)) {
      throw new Error('Invalid recent search record.');
    }

    for (const field of ['keyword', 'field', 'location', 'year', 'source']) {
      backupString(search[field], 'recent_search.' + field, 200);
    }

    backupString(search.created_at, 'recent_search.created_at', 100, false);
  }

  const profile = data.candidate_profile;

  if (profile === null) return;

  for (const field of ['skills', 'preferred_fields', 'preferred_locations']) {
    const values = backupJson(profile[field], 'candidate_profile.' + field, 10000);

    if (
      !Array.isArray(values) ||
      values.length > 30 ||
      values.some(value =>
        typeof value !== 'string' || value.length > 50
      )
    ) {
      throw new Error('Invalid candidate profile list: ' + field);
    }
  }

  if (!['', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'].includes(profile.german_level)) {
    throw new Error('Invalid candidate German level.');
  }

  if (
    ![
      '',
      'Hauptschulabschluss',
      'Mittlere Reife',
      'Fachhochschulreife',
      'Abitur',
      'Other'
    ].includes(profile.education_level)
  ) {
    throw new Error('Invalid candidate education level.');
  }

  backupString(profile.updated_at, 'candidate_profile.updated_at', 100, false);
}


function validateBackupPreferences(data) {
  const row = data.user_preferences;
  if (row === null) return;

  backupString(row.updated_at, 'preferences.updated_at', 100, false);

  const preferences = backupJson(
    row.preferences_json,
    'preferences.preferences_json',
    50000
  );

  const allowed = {
    base: {
      keyword: 'string',
      location: 'string',
      field: 'string',
      source: 'string',
      pageSize: 'string',
      sort: 'string',
      notifications: 'boolean'
    },
    ext: {
      year: 'string',
      autoSearch: 'boolean',
      appStatus: 'string',
      appToday: 'boolean',
      appDeadline: 'string'
    },
    v2: {
      language: 'string',
      dateFormat: 'string',
      currency: 'string',
      deadlineReminders: 'boolean',
      reminderDays: 'string',
      followUpDays: 'string',
      startPage: 'string',
      weeklyGoal: 'string',
      density: 'string',
      confirmDelete: 'boolean'
    }
  };

  for (const [group, fields] of Object.entries(allowed)) {
    const values = preferences[group];

    if (!values || typeof values !== 'object' || Array.isArray(values)) {
      throw new Error('Invalid preferences group: ' + group);
    }

    for (const [key, value] of Object.entries(values)) {
      if (!Object.hasOwn(fields, key) || typeof value !== fields[key]) {
        throw new Error('Invalid preference: ' + group + '.' + key);
      }

      if (typeof value === 'string' && value.length > 200) {
        throw new Error('Preference value is too long.');
      }
    }
  }

  if (Object.keys(preferences).some(key => !Object.hasOwn(allowed, key))) {
    throw new Error('Unexpected preferences group.');
  }
}

function validateBackupAssistantData(data) {
  const profileRow = data.assistant_profile;

  if (profileRow !== null) {
    backupString(profileRow.updated_at, 'assistant_profile.updated_at', 100, false);

    const profile = backupJson(
      profileRow.profile_json,
      'assistant_profile.profile_json',
      50000
    );

    const allowedProfileFields = [
      'f-name', 'f-street', 'f-city', 'f-email', 'f-phone',
      'f-qual', 'f-status', 'f-edudate', 'f-german', 'f-skills'
    ];

    if (Array.isArray(profile)) {
      throw new Error('Invalid Assistant Profile.');
    }

    for (const [key, value] of Object.entries(profile)) {
      if (
        !allowedProfileFields.includes(key) ||
        typeof value !== 'string' ||
        value.length > 2000
      ) {
        throw new Error('Invalid Assistant Profile field.');
      }
    }
  }

  const checklistRow = data.cv_checklist;

  if (checklistRow !== null) {
    backupString(checklistRow.updated_at, 'cv_checklist.updated_at', 100, false);

    const checks = backupJson(
      checklistRow.checks_json,
      'cv_checklist.checks_json',
      50000
    );

    const allowedChecks = [
      ...Array.from({ length: 10 }, (_, i) => 'cv' + (i + 1)),
      ...Array.from({ length: 9 }, (_, i) => 'd' + (i + 1))
    ];

    if (Array.isArray(checks)) {
      throw new Error('Invalid CV checklist.');
    }

    for (const [key, value] of Object.entries(checks)) {
      if (!allowedChecks.includes(key) || typeof value !== 'boolean') {
        throw new Error('Invalid CV checklist item.');
      }
    }
  }

  const cvRow = data.cv_document;

  if (cvRow !== null) {
    backupString(cvRow.updated_at, 'cv_document.updated_at', 100, false);

    const cv = backupJson(
      cvRow.cv_json,
      'cv_document.cv_json',
      200000
    );

    const allowedTopLevel = [
      'p', 'edu', 'exp', 'skills', 'langs', 'interests', 'sig'
    ];

    if (
      Array.isArray(cv) ||
      Object.keys(cv).some(key => !allowedTopLevel.includes(key))
    ) {
      throw new Error('Invalid CV document structure.');
    }

    const personFields = [
      'name', 'street', 'city', 'email', 'phone', 'birth', 'birthplace'
    ];

    if (
      !cv.p ||
      typeof cv.p !== 'object' ||
      Array.isArray(cv.p) ||
      Object.keys(cv.p).some(key => !personFields.includes(key)) ||
      Object.values(cv.p).some(value =>
        typeof value !== 'string' || value.length > 2000
      )
    ) {
      throw new Error('Invalid CV personal details.');
    }

    for (const field of ['edu', 'exp', 'skills', 'langs']) {
      if (
        !Array.isArray(cv[field]) ||
        cv[field].length > 50
      ) {
        throw new Error('Invalid CV section: ' + field);
      }

      for (const item of cv[field]) {
        if (
          !item ||
          typeof item !== 'object' ||
          Array.isArray(item) ||
          Object.values(item).some(value =>
            typeof value !== 'string' || value.length > 2000
          )
        ) {
          throw new Error('Invalid CV entry in: ' + field);
        }
      }
    }

    backupString(cv.interests, 'cv.interests', 10000);

    if (typeof cv.sig !== 'boolean') {
      throw new Error('Invalid CV signature setting.');
    }
  }
}

function validateCompleteBackup(backup) {
  validateBackupStructure(backup);

  const data = backup.data;

  // Prevent excessive record counts before processing.
  if (
    data.applications.length > 10000 ||
    data.application_status_history.length > 50000 ||
    data.readiness_items.length > 30000 ||
    data.job_alerts.length > 1000
  ) {
    throw new Error('Backup contains too many records.');
  }

  validateBackupApplications(data);
  validateBackupJobCollections(data);
  validateBackupAlertsAndNotifications(data);
  validateBackupSearchesAndCandidate(data);
  validateBackupPreferences(data);
  validateBackupAssistantData(data);

  return data;
}


function validateBackupStructure(backup) {
  const requiredSections = [
    'applications',
    'application_status_history',
    'readiness_items',
    'candidate_profile',
    'saved_jobs',
    'comparison_jobs',
    'recently_viewed_jobs',
    'seen_jobs',
    'job_alerts',
    'tracker_notifications',
    'user_preferences',
    'recent_searches',
    'assistant_profile',
    'cv_document',
    'cv_checklist'
  ];

  if (
    !backup ||
    typeof backup !== 'object' ||
    Array.isArray(backup) ||
    backup.app !== 'ausbildung-tracker' ||
    backup.version !== 2 ||
    !backup.data ||
    typeof backup.data !== 'object' ||
    Array.isArray(backup.data)
  ) {
    throw new Error('Unsupported or invalid backup file.');
  }

  const actualSections = Object.keys(backup.data);

  if (
    actualSections.length !== requiredSections.length ||
    requiredSections.some(section =>
      !Object.hasOwn(backup.data, section)
    )
  ) {
    throw new Error('Backup sections are missing or unexpected.');
  }

  const arraySections = [
    'applications',
    'application_status_history',
    'readiness_items',
    'saved_jobs',
    'comparison_jobs',
    'recently_viewed_jobs',
    'seen_jobs',
    'job_alerts',
    'tracker_notifications',
    'recent_searches'
  ];

  for (const section of arraySections) {
    if (!Array.isArray(backup.data[section])) {
      throw new Error('Invalid backup section: ' + section);
    }
  }

  for (const section of [
    'candidate_profile',
    'user_preferences',
    'assistant_profile',
    'cv_document',
    'cv_checklist'
  ]) {
    const value = backup.data[section];

    if (
      value !== null &&
      (!value || typeof value !== 'object' || Array.isArray(value))
    ) {
      throw new Error('Invalid backup section: ' + section);
    }
  }

  return true;
}

// ---------------------------------------------------------------
// Main request handler — this decides what to do with each request
// ---------------------------------------------------------------
async function handleRequest(req, res) {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;


    // CSRF protection: validate against the configured trusted origin.
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];

  if (!safeMethods.includes(req.method)) {
    const origin = req.headers.origin;
    let validOrigin = false;

    if (origin) {
      try {
        validOrigin = new URL(origin).origin === APP_ORIGIN;
      } catch {
        validOrigin = false;
      }
    }

    if (!validOrigin) {
      return sendJson(res, 403, {
        error: 'Request origin not allowed.'
      });
    }
  }

    // ---------------------------------------------------------------
  // ACCOUNT BACKUP EXPORT
  // ---------------------------------------------------------------

  if (pathname === '/api/backup' && req.method === 'GET') {
    const currentUser = getCurrentUser(req);

    if (!currentUser) {
      return sendJson(res, 401, {
        error: 'Authentication required.'
      });
    }

    const userId = currentUser.user_id;

    try {
      const backup = {
        app: 'ausbildung-tracker',
        version: 2,
        exportedAt: new Date().toISOString(),

        data: {
          applications: db.prepare(`
            SELECT id, job_id, company, role, date_applied,
                   deadline, status, notes, last_updated, created_at
            FROM applications
            WHERE user_id = ?
          `).all(userId),

          application_status_history: db.prepare(`
            SELECT h.application_id, h.status, h.date
            FROM application_status_history h
            JOIN applications a ON a.id = h.application_id
            WHERE a.user_id = ?
            ORDER BY h.id
          `).all(userId),

          readiness_items: db.prepare(`
            SELECT r.application_id, r.step_key,
                   r.completed, r.updated_at
            FROM readiness_items r
            JOIN applications a ON a.id = r.application_id
            WHERE a.user_id = ?
          `).all(userId),

          candidate_profile: db.prepare(`
            SELECT skills, preferred_fields, german_level,
                   education_level, preferred_locations, updated_at
            FROM candidate_profiles
            WHERE user_id = ?
          `).get(userId) || null,

          saved_jobs: db.prepare(`
            SELECT job_id, job_data, saved_at
            FROM saved_jobs WHERE user_id = ?
          `).all(userId),

          comparison_jobs: db.prepare(`
            SELECT job_id, job_data, position, added_at
            FROM comparison_jobs WHERE user_id = ?
          `).all(userId),

          recently_viewed_jobs: db.prepare(`
            SELECT job_id, job_data, viewed_at
            FROM recently_viewed_jobs WHERE user_id = ?
          `).all(userId),

          seen_jobs: db.prepare(`
            SELECT job_id, seen_at
            FROM seen_jobs WHERE user_id = ?
          `).all(userId),

          job_alerts: db.prepare(`
            SELECT id, keyword, field, location, year, source,
                   last_matched_job_ids, last_checked_at, created_at
            FROM job_alerts WHERE user_id = ?
          `).all(userId),

          tracker_notifications: db.prepare(`
            SELECT id, title, message, type, job_id, created_at, is_read
            FROM tracker_notifications WHERE user_id = ?
          `).all(userId),

          user_preferences: db.prepare(`
            SELECT preferences_json, updated_at
            FROM user_preferences WHERE user_id = ?
          `).get(userId) || null,

          recent_searches: db.prepare(`
            SELECT keyword, field, location, year, source, created_at
            FROM recent_searches WHERE user_id = ?
            ORDER BY id
          `).all(userId),

          assistant_profile: db.prepare(`
            SELECT profile_json, updated_at
            FROM assistant_profiles WHERE user_id = ?
          `).get(userId) || null,

          cv_document: db.prepare(`
            SELECT cv_json, updated_at
            FROM cv_documents WHERE user_id = ?
          `).get(userId) || null,

          cv_checklist: db.prepare(`
            SELECT checks_json, updated_at
            FROM cv_checklists WHERE user_id = ?
          `).get(userId) || null
        }
      };

      return sendJson(res, 200, backup);

    } catch (error) {
      console.error('Backup export error:', error.message);

      return sendJson(res, 500, {
        error: 'Could not export account backup.'
      });
    }
  }


    // ---------------------------------------------------------------
  // ACCOUNT BACKUP RESTORE
  // ---------------------------------------------------------------

  if (pathname === '/api/backup/restore' && req.method === 'POST') {
    const currentUser = getCurrentUser(req);

    if (!currentUser) {
      return sendJson(res, 401, {
        error: 'Authentication required.'
      });
    }

    const userId = currentUser.user_id;

    let backupData;

    try {
      const backup = await readBackupBody(req);
      backupData = validateCompleteBackup(backup);
    } catch (error) {
      return sendJson(res, error.statusCode || 400, {
        error: error.message || 'Invalid backup file.'
      });
    }

    try {
      db.exec('BEGIN IMMEDIATE');

      // Prevent ID collisions with records belonging to other accounts.
      for (const alert of backupData.job_alerts) {
        const collision = db.prepare(`
          SELECT id FROM job_alerts
          WHERE id = ? AND user_id != ?
        `).get(alert.id, userId);

        if (collision) {
          throw new Error('A job alert ID conflicts with another account.');
        }
      }

      for (const notification of backupData.tracker_notifications) {
        const collision = db.prepare(`
          SELECT id FROM tracker_notifications
          WHERE id = ? AND user_id != ?
        `).get(notification.id, userId);

        if (collision) {
          throw new Error('A notification ID conflicts with another account.');
        }
      }

      // Remove existing account data. Application children are
      // automatically removed through their foreign-key cascades.
      db.prepare('DELETE FROM applications WHERE user_id = ?').run(userId);

      const userTables = [
        'saved_jobs',
        'comparison_jobs',
        'recently_viewed_jobs',
        'seen_jobs',
        'job_alerts',
        'tracker_notifications',
        'recent_searches',
        'user_preferences',
        'candidate_profiles',
        'assistant_profiles',
        'cv_documents',
        'cv_checklists'
      ];

      for (const table of userTables) {
        db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).run(userId);
      }

      // Restore applications first.
      const insertApplication = db.prepare(`
        INSERT INTO applications (
          id, user_id, job_id, company, role, date_applied,
          deadline, status, notes, last_updated, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const app of backupData.applications) {
        insertApplication.run(
          app.id,
          userId,
          app.job_id,
          app.company,
          app.role,
          app.date_applied,
          app.deadline,
          app.status,
          app.notes,
          app.last_updated,
          app.created_at
        );
      }

      // Restore application status history.
      const insertHistory = db.prepare(`
        INSERT INTO application_status_history (
          application_id, status, date
        )
        VALUES (?, ?, ?)
      `);

      for (const item of backupData.application_status_history) {
        insertHistory.run(
          item.application_id,
          item.status,
          item.date
        );
      }

      // Restore readiness checklist items.
      const insertReadiness = db.prepare(`
        INSERT INTO readiness_items (
          application_id, step_key, completed, updated_at
        )
        VALUES (?, ?, ?, ?)
      `);

      for (const item of backupData.readiness_items) {
        insertReadiness.run(
          item.application_id,
          item.step_key,
          item.completed,
          item.updated_at
        );
      }

      // Restore candidate profile.
      const profile = backupData.candidate_profile;

      if (profile) {
        db.prepare(`
          INSERT INTO candidate_profiles (
            user_id, skills, preferred_fields, german_level,
            education_level, preferred_locations, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
          userId,
          profile.skills,
          profile.preferred_fields,
          profile.german_level,
          profile.education_level,
          profile.preferred_locations,
          profile.updated_at
        );
      }

      // Restore saved jobs.
      const insertSaved = db.prepare(`
        INSERT INTO saved_jobs (user_id, job_id, job_data, saved_at)
        VALUES (?, ?, ?, ?)
      `);

      for (const job of backupData.saved_jobs) {
        insertSaved.run(userId, job.job_id, job.job_data, job.saved_at);
      }

      // Restore comparison jobs.
      const insertComparison = db.prepare(`
        INSERT INTO comparison_jobs (
          user_id, job_id, job_data, position, added_at
        )
        VALUES (?, ?, ?, ?, ?)
      `);

      for (const job of backupData.comparison_jobs) {
        insertComparison.run(
          userId, job.job_id, job.job_data,
          job.position, job.added_at
        );
      }

      // Restore recently viewed jobs.
      const insertViewed = db.prepare(`
        INSERT INTO recently_viewed_jobs (
          user_id, job_id, job_data, viewed_at
        )
        VALUES (?, ?, ?, ?)
      `);

      for (const job of backupData.recently_viewed_jobs) {
        insertViewed.run(
          userId, job.job_id, job.job_data, job.viewed_at
        );
      }

      // Restore seen-job history.
      const insertSeen = db.prepare(`
        INSERT INTO seen_jobs (user_id, job_id, seen_at)
        VALUES (?, ?, ?)
      `);

      for (const job of backupData.seen_jobs) {
        insertSeen.run(userId, job.job_id, job.seen_at);
      }

      // Restore job alerts.
      const insertAlert = db.prepare(`
        INSERT INTO job_alerts (
          id, user_id, keyword, field, location, year, source,
          last_matched_job_ids, last_checked_at, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const alert of backupData.job_alerts) {
        insertAlert.run(
          alert.id, userId, alert.keyword, alert.field,
          alert.location, alert.year, alert.source,
          alert.last_matched_job_ids, alert.last_checked_at,
          alert.created_at
        );
      }

      // Restore notifications.
      const insertNotification = db.prepare(`
        INSERT INTO tracker_notifications (
          id, user_id, title, message, type, job_id, created_at, is_read
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const item of backupData.tracker_notifications) {
        insertNotification.run(
          item.id, userId, item.title, item.message,
          item.type, item.job_id, item.created_at, item.is_read
        );
      }

      // Restore recent searches.
      const insertSearch = db.prepare(`
        INSERT INTO recent_searches (
          user_id, keyword, field, location, year, source, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      for (const search of backupData.recent_searches) {
        insertSearch.run(
          userId, search.keyword, search.field,
          search.location, search.year, search.source,
          search.created_at
        );
      }

      // Restore preferences.
      if (backupData.user_preferences) {
        const row = backupData.user_preferences;

        db.prepare(`
          INSERT INTO user_preferences (
            user_id, preferences_json, updated_at
          )
          VALUES (?, ?, ?)
        `).run(userId, row.preferences_json, row.updated_at);
      }

      // Restore Assistant Profile.
      if (backupData.assistant_profile) {
        const row = backupData.assistant_profile;

        db.prepare(`
          INSERT INTO assistant_profiles (user_id, profile_json, updated_at)
          VALUES (?, ?, ?)
        `).run(userId, row.profile_json, row.updated_at);
      }

      // Restore CV document.
      if (backupData.cv_document) {
        const row = backupData.cv_document;

        db.prepare(`
          INSERT INTO cv_documents (user_id, cv_json, updated_at)
          VALUES (?, ?, ?)
        `).run(userId, row.cv_json, row.updated_at);
      }

      // Restore CV checklist.
      if (backupData.cv_checklist) {
        const row = backupData.cv_checklist;

        db.prepare(`
          INSERT INTO cv_checklists (user_id, checks_json, updated_at)
          VALUES (?, ?, ?)
        `).run(userId, row.checks_json, row.updated_at);
      }

      db.exec('COMMIT');

      return sendJson(res, 200, {
        success: true,
        message: 'Account backup restored successfully.',
        restored: {
          applications: backupData.applications.length,
          savedJobs: backupData.saved_jobs.length,
          alerts: backupData.job_alerts.length,
          notifications: backupData.tracker_notifications.length
        }
      });

    } catch (error) {
      try {
        db.exec('ROLLBACK');
      } catch {}

      console.error('Backup restore error:', error.message);

      return sendJson(res, 400, {
        error: 'Backup restore failed. Your existing account data was not changed.'
      });
    }
  }

    // ---------------------------------------------------------------
  // ACCOUNT BACKUP VALIDATION — NO DATABASE WRITES
  // ---------------------------------------------------------------

  if (pathname === '/api/backup/validate' && req.method === 'POST') {
    const currentUser = getCurrentUser(req);

    if (!currentUser) {
      return sendJson(res, 401, {
        error: 'Authentication required.'
      });
    }

    try {
      const backup = await readBackupBody(req);
      const data = validateCompleteBackup(backup);

      return sendJson(res, 200, {
        valid: true,
        version: backup.version,
        counts: {
          applications: data.applications.length,
          statusHistory: data.application_status_history.length,
          readinessItems: data.readiness_items.length,
          savedJobs: data.saved_jobs.length,
          comparisonJobs: data.comparison_jobs.length,
          recentlyViewed: data.recently_viewed_jobs.length,
          seenJobs: data.seen_jobs.length,
          alerts: data.job_alerts.length,
          notifications: data.tracker_notifications.length,
          recentSearches: data.recent_searches.length
        }
      });

    } catch (error) {
      return sendJson(res, error.statusCode || 400, {
        valid: false,
        error: error.message || 'Backup validation failed.'
      });
    }
  }
  // ---------------------------------------------------------------
  // USER PREFERENCES API
  // ---------------------------------------------------------------

  if (pathname === '/api/preferences' && req.method === 'GET') {
    const currentUser = getCurrentUser(req);

    if (!currentUser) {
      return sendJson(res, 401, {
        error: 'Authentication required.'
      });
    }

    const row = db.prepare(`
      SELECT preferences_json
      FROM user_preferences
      WHERE user_id = ?
    `).get(currentUser.user_id);

    let preferences = {};

    if (row) {
      try {
        preferences = JSON.parse(row.preferences_json);

        if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)) {
          return sendJson(res, 500, {
            error: 'Stored preferences are invalid.'
          });
        }
      } catch (error) {
        return sendJson(res, 500, {
          error: 'Could not read stored preferences.'
        });
      }
    }

    return sendJson(res, 200, preferences);
  }


  if (pathname === '/api/preferences' && req.method === 'PUT') {
    const currentUser = getCurrentUser(req);

    if (!currentUser) {
      return sendJson(res, 401, {
        error: 'Authentication required.'
      });
    }

    try {
      const body = await readJsonBody(req);

      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return sendJson(res, 400, { error: 'Invalid preferences.' });
      }

      const allowed = {
        base: {
          keyword: 'string',
          location: 'string',
          field: 'string',
          source: 'string',
          pageSize: 'string',
          sort: 'string',
          notifications: 'boolean'
        },
        ext: {
          year: 'string',
          autoSearch: 'boolean',
          appStatus: 'string',
          appToday: 'boolean',
          appDeadline: 'string'
        },
        v2: {
          language: 'string',
          dateFormat: 'string',
          currency: 'string',
          deadlineReminders: 'boolean',
          reminderDays: 'string',
          followUpDays: 'string',
          startPage: 'string',
          weeklyGoal: 'string',
          density: 'string',
          confirmDelete: 'boolean'
        }
      };

      const clean = {};

      for (const group of Object.keys(allowed)) {
        const values = body[group];

        if (!values || typeof values !== 'object' || Array.isArray(values)) {
          return sendJson(res, 400, { error: 'Invalid preference group.' });
        }

        clean[group] = {};

        for (const [key, value] of Object.entries(values)) {
          if (!Object.hasOwn(allowed[group], key)) {
            return sendJson(res, 400, { error: 'Unknown preference: ' + key });
          }

          const expected = allowed[group][key];

          if (typeof value !== expected ||
              (expected === 'string' && value.length > 200)) {
            return sendJson(res, 400, { error: 'Invalid preference: ' + key });
          }

          clean[group][key] = value;
        }
      }

      const now = new Date().toISOString();

      db.prepare(`
        INSERT INTO user_preferences (user_id, preferences_json, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          preferences_json = excluded.preferences_json,
          updated_at = excluded.updated_at
      `).run(
        currentUser.user_id,
        JSON.stringify(clean),
        now
      );

      return sendJson(res, 200, {
        success: true,
        preferences: clean
      });

    } catch (error) {
      console.error('Preferences save error:', error);
      return sendJson(res, 500, { error: 'Could not save preferences.' });
    }
  }


    // ---------------------------------------------------------------
  // CANDIDATE PROFILE API
  // ---------------------------------------------------------------

  if (pathname === '/api/profile') {
    const currentUser = getCurrentUser(req);

    if (!currentUser) {
      return sendJson(res, 401, { error: 'Authentication required.' });
    }

    const userId = currentUser.user_id;

    // Load profile

    if (req.method === 'GET') {
      try {
        const row = db.prepare(`
          SELECT * FROM candidate_profiles WHERE user_id = ?
        `).get(userId);

        if (!row) return sendJson(res, 200, null);

        return sendJson(res, 200, {
          skills: JSON.parse(row.skills),
          preferredFields: JSON.parse(row.preferred_fields),
          germanLevel: row.german_level,
          educationLevel: row.education_level,
          preferredLocations: JSON.parse(row.preferred_locations),
          updatedAt: row.updated_at
        });
      } catch (error) {
        console.error('PROFILE LOAD ERROR:', error.message);

        return sendJson(res, 500, {
          error: 'Could not load candidate profile.'
        });
      }
    }


    // Save profile
    if (req.method === 'PUT') {
      try {
        const body = await readJsonBody(req);

        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return sendJson(res, 400, { error: 'Invalid profile.' });
        }

        function cleanList(value) {
          if (!Array.isArray(value) || value.length > 30) {
            throw new Error('Invalid profile list.');
          }

          const items = value.map(item => {
            if (typeof item !== 'string' || item.trim().length > 50) {
              throw new Error('Invalid profile item.');
            }
            return item.trim();
          }).filter(Boolean);

          return [...new Set(items)];
        }

        const german = body.germanLevel;
        const education = body.educationLevel;

        if (typeof german !== 'string' ||
            !['', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'].includes(german)) {
          return sendJson(res, 400, { error: 'Invalid German level.' });
        }

        if (typeof education !== 'string' ||
            !['', 'Hauptschulabschluss', 'Mittlere Reife',
              'Fachhochschulreife', 'Abitur', 'Other'].includes(education)) {
          return sendJson(res, 400, { error: 'Invalid education level.' });
        }

        const skills = cleanList(body.skills);
        const fields = cleanList(body.preferredFields);
        const locations = cleanList(body.preferredLocations);
        const updatedAt = new Date().toISOString();

        db.prepare(`
          INSERT INTO candidate_profiles (
            user_id, skills, preferred_fields, german_level,
            education_level, preferred_locations, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET
            skills = excluded.skills,
            preferred_fields = excluded.preferred_fields,
            german_level = excluded.german_level,
            education_level = excluded.education_level,
            preferred_locations = excluded.preferred_locations,
            updated_at = excluded.updated_at
        `).run(
          userId,
          JSON.stringify(skills),
          JSON.stringify(fields),
          german,
          education,
          JSON.stringify(locations),
          updatedAt
        );

        return sendJson(res, 200, {
          skills,
          preferredFields: fields,
          germanLevel: german,
          educationLevel: education,
          preferredLocations: locations,
          updatedAt
        });


      } catch (error) {
        console.error('PROFILE SAVE ERROR:', error.message);

        return sendJson(res, error.statusCode || (
          error.message === 'Invalid profile list.' ||
          error.message === 'Invalid profile item.'
            ? 400
            : 500
        ), {
          error: error.statusCode === 413
            ? 'Request body too large.'
            : error.message === 'Invalid profile list.' ||
              error.message === 'Invalid profile item.'
              ? error.message
              : 'Could not save profile.'
        });
      }
    }


        // Delete profile
    if (req.method === 'DELETE') {
      try {
        db.prepare(`
          DELETE FROM candidate_profiles WHERE user_id = ?
        `).run(userId);

        return sendJson(res, 200, { success: true });
      } catch (error) {
        console.error('PROFILE DELETE ERROR:', error.message);

        return sendJson(res, 500, {
          error: 'Could not delete candidate profile.'
        });
      }
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  // //////////// V.V Imp ////////

  // AUTHENTICATION ROUTES

  const SESSION_COOKIE = 'ait_session';

  function setSessionCookie(res, token, expiresAt) {
    const secure = NODE_ENV === 'production'
      ? '; Secure'
      : '';

    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Expires=${new Date(expiresAt).toUTCString()}${secure}`
    );
  }

  function clearSessionCookie(res) {
    const secure = NODE_ENV === 'production'
      ? '; Secure'
      : '';

    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`
    );
  }

  // REGISTER
  if (pathname === '/api/auth/register' && req.method === 'POST') {
    try {

        const clientIp = req.socket.remoteAddress || 'unknown';
const rateLimitKey = createRateLimitKey(`register:ip:${clientIp}`);

if (!consumeRateLimitAttempts([
  {
    bucketKey: rateLimitKey,
    limit: REGISTER_IP_LIMIT
  }
])) {
  return sendJson(res, 429, {
    error: 'Too many registration attempts. Try again in 15 minutes.'
  });
}



      const body = await readJsonBody(req);
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const email = typeof body.email === 'string'
        ? body.email.trim().toLowerCase()
        : '';
      const password = typeof body.password === 'string'
        ? body.password
        : '';

      if (name.length < 2 || name.length > 80) {
        return sendJson(res, 400, { error: 'Name must be 2–80 characters.' });
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        return sendJson(res, 400, { error: 'Enter a valid email address.' });
      }

      if (
        Buffer.byteLength(password, 'utf8') < 12 ||
        Buffer.byteLength(password, 'utf8') > 1024
      ) {
        return sendJson(res, 400, {
          error: 'Password must be at least 12 characters.'
        });
      }

      const existing = db.prepare(
        'SELECT id FROM users WHERE email = ?'
      ).get(email);

      if (existing) {
        return sendJson(res, 409, { error: 'Email is already registered.' });
      }

      const now = new Date().toISOString();
      const userId = crypto.randomUUID();
      const passwordHash = await auth.hashPassword(password);

      db.prepare(`
        INSERT INTO users (id, name, email, password_hash, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(userId, name, email, passwordHash, now, now);

      const session = auth.createSession(userId, Boolean(body.rememberMe));
      setSessionCookie(res, session.token, session.expiresAt);

      return sendJson(res, 201, {
        user: { id: userId, name, email }
      });

        } catch (error) {
      console.error('Registration error:', error.message);
      return sendJson(res, error.statusCode || 500, {
        error: error.statusCode === 413
          ? 'Request body too large.'
          : error.statusCode === 400
            ? 'Invalid JSON.'
            : 'Registration failed.'
      });
    }
  }

  // LOGIN
  if (pathname === '/api/auth/login' && req.method === 'POST') {
       const clientIp = req.socket.remoteAddress || 'unknown';
const ipRateLimitKey = createRateLimitKey(`login:ip:${clientIp}`);



    try {
      const body = await readJsonBody(req);
      const email = typeof body.email === 'string'
        ? body.email.trim().toLowerCase()
        : '';
      const password = typeof body.password === 'string'
        ? body.password
        : '';

      if (!email || !password) {
        return sendJson(res, 400, { error: 'Email and password are required.' });
      }



      const accountIpRateLimitKey = createRateLimitKey(
  `login:account-ip:${email}:${clientIp}`
);

if (!consumeRateLimitAttempts([
  {
    bucketKey: ipRateLimitKey,
    limit: LOGIN_IP_LIMIT
  },
  {
    bucketKey: accountIpRateLimitKey,
    limit: LOGIN_ACCOUNT_IP_LIMIT
  }
])) {
  return sendJson(res, 429, {
    error: 'Too many login attempts. Try again in 15 minutes.'
  });
}

      const user = db.prepare(`
        SELECT id, name, email, password_hash
        FROM users
        WHERE email = ?
      `).get(email);

      if (!user || !(await auth.verifyPassword(password, user.password_hash))) {
  return sendJson(res, 401, {
    error: 'Invalid email or password.'
  });
}

      const session = auth.createSession(user.id, Boolean(body.rememberMe));
      setSessionCookie(res, session.token, session.expiresAt);

      return sendJson(res, 200, {
        user: { id: user.id, name: user.name, email: user.email }
      });

        } catch (error) {
      console.error('Login error:', error.message);
      return sendJson(res, error.statusCode || 500, {
        error: error.statusCode === 413
          ? 'Request body too large.'
          : error.statusCode === 400
            ? 'Invalid JSON.'
            : 'Login failed.'
      });
    }
  }


    // UPDATE ACCOUNT NAME
  if (pathname === '/api/auth/name' && req.method === 'PATCH') {
    try {
      const user = getCurrentUser(req);

      if (!user) {
        return sendJson(res, 401, {
          error: 'Authentication required.'
        });
      }

      const body = await readJsonBody(req);
      const name = typeof body.name === 'string'
        ? body.name.trim()
        : '';

      if (name.length < 2 || name.length > 80) {
        return sendJson(res, 400, {
          error: 'Name must be between 2 and 80 characters.'
        });
      }

      db.prepare(`
        UPDATE users
        SET name = ?, updated_at = ?
        WHERE id = ?
      `).run(name, new Date().toISOString(), user.user_id);

      return sendJson(res, 200, {
        user: {
          id: user.user_id,
          name,
          email: user.email
        }
      });
    } catch (error) {
      console.error('Name update error:', error.message);
      return sendJson(res, error.statusCode || 500, {
        error: 'Could not update your name.'
      });
    }
  }

    // CHANGE ACCOUNT PASSWORD
  if (pathname === '/api/auth/password' && req.method === 'POST') {
    try {
      const user = getCurrentUser(req);

      if (!user) {
        return sendJson(res, 401, {
          error: 'Authentication required.'
        });
      }

      const body = await readJsonBody(req);
      const currentPassword = typeof body.currentPassword === 'string'
        ? body.currentPassword
        : '';
      const newPassword = typeof body.newPassword === 'string'
        ? body.newPassword
        : '';

      const passwordBytes = Buffer.byteLength(newPassword, 'utf8');

      if (!currentPassword || !newPassword) {
        return sendJson(res, 400, {
          error: 'Both passwords are required.'
        });
      }

      if (passwordBytes < 12 || passwordBytes > 1024) {
        return sendJson(res, 400, {
          error: 'New password must be between 12 and 1024 UTF-8 bytes.'
        });
      }

      const account = db.prepare(
        'SELECT password_hash FROM users WHERE id = ?'
      ).get(user.user_id);

      if (!account || !(await auth.verifyPassword(
        currentPassword,
        account.password_hash
      ))) {
        return sendJson(res, 401, {
          error: 'Current password is incorrect.'
        });
      }

      const newHash = await auth.hashPassword(newPassword);

      let session;

      db.transaction(() => {
        db.prepare(`
          UPDATE users
          SET password_hash = ?, updated_at = ?
          WHERE id = ?
        `).run(newHash, new Date().toISOString(), user.user_id);

        auth.revokeAllSessions(user.user_id);
        session = auth.createSession(user.user_id, false);
      })();

      setSessionCookie(res, session.token, session.expiresAt);

      return sendJson(res, 200, {
        success: true
      });
    } catch (error) {
      console.error('Password change error:', error.message);
      return sendJson(res, error.statusCode || 500, {
        error: 'Could not change your password.'
      });
    }
  }




    // DELETE ALL TRACKER DATA (KEEP ACCOUNT)
  if (pathname === '/api/account/data' && req.method === 'DELETE') {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, {
        error: 'Authentication required.'
      });
    }

    try {
      db.exec('BEGIN IMMEDIATE');

      try {
        // Applications automatically remove their status history
        // and readiness checklist items through foreign-key cascades.
        db.prepare(
          'DELETE FROM applications WHERE user_id = ?'
        ).run(user.user_id);

        const userTables = [
          'saved_jobs',
          'comparison_jobs',
          'recently_viewed_jobs',
          'seen_jobs',
          'job_alerts',
          'tracker_notifications',
          'recent_searches',
          'user_preferences',
          'candidate_profiles',
          'assistant_profiles',
          'cv_documents',
          'cv_checklists'
        ];

        for (const table of userTables) {
          db.prepare(
            `DELETE FROM ${table} WHERE user_id = ?`
          ).run(user.user_id);
        }

        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }

      return sendJson(res, 200, {
        success: true,
        message: 'All tracker data deleted. Your account remains active.'
      });
    } catch (error) {
      console.error('Tracker data deletion error:', error.message);

      return sendJson(res, 500, {
        error: 'Could not delete tracker data.'
      });
    }
  }


  // /
    // DELETE ACCOUNT
  if (pathname === '/api/auth/account' && req.method === 'DELETE') {
    try {
      const user = getCurrentUser(req);

      if (!user) {
        return sendJson(res, 401, {
          error: 'Authentication required.'
        });
      }

      const body = await readJsonBody(req);
      const password = typeof body.password === 'string'
        ? body.password
        : '';

      if (!password) {
        return sendJson(res, 400, {
          error: 'Password is required.'
        });
      }

      const account = db.prepare(
        'SELECT password_hash FROM users WHERE id = ?'
      ).get(user.user_id);

      if (!account || !(await auth.verifyPassword(
        password,
        account.password_hash
      ))) {
        return sendJson(res, 401, {
          error: 'Password is incorrect.'
        });
      }

      const result = db.prepare('DELETE FROM users WHERE id = ?')
  .run(user.user_id);

if (result.changes !== 1) {
  throw new Error('Account deletion did not affect exactly one user.');
}

      clearSessionCookie(res);

      return sendJson(res, 200, {
        success: true
      });
    } catch (error) {
      console.error('Account deletion error:', error.message);
      return sendJson(res, error.statusCode || 500, {
        error: 'Could not delete the account.'
      });
    }
  }


  // CURRENT SESSION
  if (pathname === '/api/auth/me' && req.method === 'GET') {
    const user = getCurrentUser(req);

    if (!user) {
      clearSessionCookie(res);
      return sendJson(res, 401, { error: 'Not authenticated.' });
    }

    return sendJson(res, 200, {
      user: {
        id: user.user_id,
        name: user.name,
        email: user.email
      }
    });
  }

  // LOGOUT
  if (pathname === '/api/auth/logout' && req.method === 'POST') {
    const cookieHeader = req.headers.cookie || '';

const sessionCookies = cookieHeader
  .split(';')
  .map(part => part.trim())
  .filter(part => part.startsWith(`${SESSION_COOKIE}=`));

const token = sessionCookies.length === 1
  ? sessionCookies[0].slice(SESSION_COOKIE.length + 1)
  : null;

    if (token) auth.revokeSession(token);

    clearSessionCookie(res);
    return sendJson(res, 200, { success: true });
  }



  // //////////IMPORTANT


  // ---------------------------------------------------------------
  // POST /api/match — use the authenticated user's saved profile
  // ---------------------------------------------------------------

  if (pathname === '/api/match' && req.method === 'POST') {
    try {
      // 1. Require an authenticated account.
      const currentUser = getCurrentUser(req);

      if (!currentUser) {
        return sendJson(res, 401, {
          error: 'Authentication required.'
        });
      }

      // 2. Load this account's profile from SQLite.
      const row = db.prepare(`
        SELECT skills, preferred_fields, german_level,
               education_level, preferred_locations
        FROM candidate_profiles
        WHERE user_id = ?
      `).get(currentUser.user_id);

      if (!row) {
        return sendJson(res, 400, {
          error: 'Please save your candidate profile before matching.'
        });
      }

      const candidate = {
        skills: JSON.parse(row.skills),
        preferredFields: JSON.parse(row.preferred_fields),
        germanLevel: row.german_level,
        educationLevel: row.education_level,
        preferredLocations: JSON.parse(row.preferred_locations)
      };

      // 3. Accept the job, never candidate data, from the browser.
      const body = await readJsonBody(req);
      const job = body.job;

      if (
  !job ||
  typeof job !== 'object' ||
  Array.isArray(job)
) {
  return sendJson(res, 400, {
    error: 'A valid job is required.'
  });
}

// Validate the fields used by the matcher.
const textLimits = {
  title: 500,
  location: 500,
  field: 500,
  requiredGermanLevel: 50,
  requiredEducationLevel: 200
};

for (const [key, maxLength] of Object.entries(textLimits)) {
  if (
    Object.prototype.hasOwnProperty.call(job, key) &&
    (
      typeof job[key] !== 'string' ||
      job[key].length > maxLength
    )
  ) {
    return sendJson(res, 400, {
      error: `Invalid job field: ${key}.`
    });
  }
}

if (
  typeof job.title !== 'string' ||
  !job.title.trim()
) {
  return sendJson(res, 400, {
    error: 'Job title is required.'
  });
}
// Validate required skills when supplied.
if (
  Object.prototype.hasOwnProperty.call(job, 'requiredSkills')
) {
  if (
    !Array.isArray(job.requiredSkills) ||
    job.requiredSkills.length > 100 ||
    !job.requiredSkills.every(skill =>
      typeof skill === 'string' &&
      skill.trim().length > 0 &&
      skill.length <= 100
    )
  ) {
    return sendJson(res, 400, {
      error: 'Invalid required skills.'
    });
  }
}

// 4. Run the matcher with trusted account data.
const results = await runMatcher({
  candidate,
  jobs: [job]
});

return sendJson(res, 200, results);

} catch (error) {
  console.error('MATCHING ERROR:', error.message);

  return sendJson(res, error.statusCode || 500, {
    error: error.statusCode === 413
      ? 'Request body too large.'
      : error.statusCode === 400
        ? 'Invalid request body.'
        : 'Matching failed.'
  });
}
}



//  OVERALL CHANGES
if (pathname === '/api/source-health' && req.method === 'GET') {
  const result = await getSourceHealth();
  return sendJson(res, 200, result);
}

// GET /api/jobs -> get real IT Ausbildung jobs from BA


if (pathname === '/api/jobs' && req.method === 'GET') {
  try {

   const options = {
   keyword: parsedUrl.query.keyword || '',
   location: parsedUrl.query.location || '',
   field: parsedUrl.query.field || '',
   year: parsedUrl.query.year || '',
   source: parsedUrl.query.source || 'all',
     page: parsedUrl.query.page || '1',
    size: parsedUrl.query.size || '20'

    };

    console.log('JOB SEARCH OPTIONS:', options);

    const jobs = await searchAllSources(options);

    return sendJson(res, 200, jobs);

  } catch (error) {

    console.error('BA JOB ERROR:', error.message);

    return sendJson(res, 500, {
      error: 'Could not load Ausbildung jobs'
    });
  }
}




// GET /api/jobs/:referenceNumber -> get full BA job details

const jobDetailsMatch = pathname.match(/^\/api\/jobs\/(.+)$/);

if (jobDetailsMatch && req.method === 'GET') {
  try {
    const referenceNumber = decodeURIComponent(jobDetailsMatch[1]);

    // const details = await getBAJobDetails(referenceNumber);
    // Add NEW
let details;

if (referenceNumber.startsWith('ausbildung-')) {
  const ausbildungReference = referenceNumber.replace(
    /^ausbildung-/,
    ''
  );

  details = await getAusbildungJobDetails(ausbildungReference);
} else {
  details = await getBAJobDetails(referenceNumber);
}

if (!details) {
  return sendJson(res, 404, {
    error: 'Job details not found'
  });
}

    return sendJson(res, 200, details);

  } catch (err) {
    console.error('Error loading job details:', err);

    return sendJson(res, 500, {
      error: 'Could not load job details'
    });
  }
}


  // ---------------------------------------------------------------
  // SAVED JOBS API — PRIVATE, PER-USER SQLITE STORAGE
  // ---------------------------------------------------------------

  if (pathname === '/api/saved-jobs') {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required.' });
    }

    // GET — Return this user's saved jobs only.
    if (req.method === 'GET') {
      try {
        const rows = db.prepare(`
          SELECT job_id, job_data, saved_at
          FROM saved_jobs
          WHERE user_id = ?
          ORDER BY saved_at DESC
        `).all(user.user_id);

        const savedJobs = rows.map(row => ({
          ...JSON.parse(row.job_data),
          id: row.job_id,
          savedAt: row.saved_at
        }));

        return sendJson(res, 200, { savedJobs });
      } catch (error) {
        console.error('Saved jobs read error:', error.message);
        return sendJson(res, 500, {
          error: 'Could not load saved jobs.'
        });
      }
    }

    // POST — Save one vacancy snapshot.
    if (req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const job = body.job;

        if (
          !job ||
          typeof job !== 'object' ||
          Array.isArray(job) ||
          job.id === undefined ||
          job.id === null ||
          !String(job.id).trim()
        ) {
          return sendJson(res, 400, {
            error: 'A valid job with an ID is required.'
          });
        }

        const jobId = String(job.id).trim();

        if (jobId.length > 200) {
          return sendJson(res, 400, { error: 'Invalid job ID.' });
        }

        const jobData = JSON.stringify(job);

        if (Buffer.byteLength(jobData, 'utf8') > 256 * 1024) {
          return sendJson(res, 413, {
            error: 'Saved job data is too large.'
          });
        }

        const savedAt = new Date().toISOString();

        const result = db.prepare(`
          INSERT OR IGNORE INTO saved_jobs
            (user_id, job_id, job_data, saved_at)
          VALUES (?, ?, ?, ?)
        `).run(user.user_id, jobId, jobData, savedAt);

        if (result.changes === 0) {
          return sendJson(res, 409, {
            error: 'This job is already saved.'
          });
        }

        return sendJson(res, 201, {
          success: true,
          savedAt
        });
      } catch (error) {
        console.error('Saved job create error:', error.message);

        return sendJson(res, error.statusCode || 500, {
          error: error.statusCode === 413
            ? 'Request body too large.'
            : error.statusCode === 400
              ? 'Invalid JSON.'
              : 'Could not save job.'
        });
      }
    }


    // DELETE — Clear all saved jobs for this account only.
    if (req.method === 'DELETE') {
      try {
        const result = db.prepare(`
          DELETE FROM saved_jobs
          WHERE user_id = ?
        `).run(user.user_id);

        return sendJson(res, 200, {
          success: true,
          deleted: result.changes
        });
      } catch (error) {
        console.error('Saved jobs clear error:', error.message);
        return sendJson(res, 500, {
          error: 'Could not clear saved jobs.'
        });
      }
    }


    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  // DELETE — Remove one saved job belonging to this user.
  const savedJobMatch = pathname.match(/^\/api\/saved-jobs\/([^/]+)$/);

  if (savedJobMatch) {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required.' });
    }

    if (req.method === 'DELETE') {
      let jobId;

      try {
        jobId = decodeURIComponent(savedJobMatch[1]);
      } catch {
        return sendJson(res, 400, { error: 'Invalid job ID.' });
      }

      const result = db.prepare(`
        DELETE FROM saved_jobs
        WHERE user_id = ? AND job_id = ?
      `).run(user.user_id, jobId);

      if (result.changes === 0) {
        return sendJson(res, 404, { error: 'Saved job not found.' });
      }

      return sendJson(res, 200, { success: true });
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

// /////
  // ---------------------------------------------------------------
  // JOB COMPARISON API — PRIVATE, PER-USER SQLITE STORAGE
  // ---------------------------------------------------------------

  if (pathname === '/api/comparison-jobs') {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, {
        error: 'Authentication required.'
      });
    }

    // GET — Load this user's comparison jobs.
    if (req.method === 'GET') {
      try {
        const rows = db.prepare(`
          SELECT job_id, job_data, position, added_at
          FROM comparison_jobs
          WHERE user_id = ?
          ORDER BY position ASC
        `).all(user.user_id);

        const jobs = rows.map(row => ({
          ...JSON.parse(row.job_data),
          id: row.job_id,
          addedAt: row.added_at
        }));

        return sendJson(res, 200, { jobs });

      } catch (error) {
        console.error('Comparison jobs read error:', error.message);

        return sendJson(res, 500, {
          error: 'Could not load comparison jobs.'
        });
      }
    }

    // POST — Add one job to comparison.
    if (req.method === 'POST') {
      let transactionStarted = false;

      try {
        const body = await readJsonBody(req);
        const job = body.job;

        if (
          !job ||
          typeof job !== 'object' ||
          Array.isArray(job) ||
          job.id === undefined ||
          job.id === null ||
          !String(job.id).trim()
        ) {
          return sendJson(res, 400, {
            error: 'A valid job with an ID is required.'
          });
        }

        const jobId = String(job.id).trim();

        if (jobId.length > 200) {
          return sendJson(res, 400, {
            error: 'Invalid job ID.'
          });
        }

        const jobData = JSON.stringify(job);

        if (Buffer.byteLength(jobData, 'utf8') > 256 * 1024) {
          return sendJson(res, 413, {
            error: 'Job data is too large.'
          });
        }

        db.exec('BEGIN IMMEDIATE');
        transactionStarted = true;

        const existing = db.prepare(`
          SELECT 1
          FROM comparison_jobs
          WHERE user_id = ? AND job_id = ?
        `).get(user.user_id, jobId);

        if (existing) {
          db.exec('ROLLBACK');
          transactionStarted = false;

          return sendJson(res, 409, {
            error: 'This job is already in comparison.'
          });
        }

        const count = db.prepare(`
          SELECT COUNT(*) AS total
          FROM comparison_jobs
          WHERE user_id = ?
        `).get(user.user_id).total;

        if (count >= 3) {
          db.exec('ROLLBACK');
          transactionStarted = false;

          return sendJson(res, 409, {
            error: 'You can compare up to 3 jobs.'
          });
        }

        const position = count + 1;
        const addedAt = new Date().toISOString();

        db.prepare(`
          INSERT INTO comparison_jobs
            (user_id, job_id, job_data, position, added_at)
          VALUES (?, ?, ?, ?, ?)
        `).run(
          user.user_id,
          jobId,
          jobData,
          position,
          addedAt
        );

        db.exec('COMMIT');
        transactionStarted = false;

        return sendJson(res, 201, {
          success: true,
          addedAt
        });

      } catch (error) {
        if (transactionStarted) {
          db.exec('ROLLBACK');
        }

        console.error('Comparison job create error:', error.message);

        return sendJson(res, error.statusCode || 500, {
          error: error.statusCode === 413
            ? 'Request body too large.'
            : error.statusCode === 400
              ? 'Invalid JSON.'
              : 'Could not add comparison job.'
        });
      }
    }

    // DELETE — Clear this user's comparison list.
    if (req.method === 'DELETE') {
      try {
        const result = db.prepare(`
          DELETE FROM comparison_jobs
          WHERE user_id = ?
        `).run(user.user_id);

        return sendJson(res, 200, {
          success: true,
          deleted: result.changes
        });

      } catch (error) {
        console.error('Comparison jobs clear error:', error.message);

        return sendJson(res, 500, {
          error: 'Could not clear comparison jobs.'
        });
      }
    }

    return sendJson(res, 405, {
      error: 'Method not allowed.'
    });
  }

    // DELETE — Remove one comparison job belonging to this user.
  const comparisonJobMatch = pathname.match(
    /^\/api\/comparison-jobs\/([^/]+)$/
  );

  if (comparisonJobMatch) {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, {
        error: 'Authentication required.'
      });
    }

    if (req.method === 'DELETE') {
      let jobId;

      try {
        jobId = decodeURIComponent(comparisonJobMatch[1]);
      } catch {
        return sendJson(res, 400, {
          error: 'Invalid job ID.'
        });
      }

      try {
        db.exec('BEGIN IMMEDIATE');

        const result = db.prepare(`
          DELETE FROM comparison_jobs
          WHERE user_id = ? AND job_id = ?
        `).run(user.user_id, jobId);

        if (result.changes === 0) {
          db.exec('ROLLBACK');

          return sendJson(res, 404, {
            error: 'Comparison job not found.'
          });
        }

        const remaining = db.prepare(`
          SELECT job_id
          FROM comparison_jobs
          WHERE user_id = ?
          ORDER BY position ASC
        `).all(user.user_id);

        const updatePosition = db.prepare(`
          UPDATE comparison_jobs
          SET position = ?
          WHERE user_id = ? AND job_id = ?
        `);

        remaining.forEach((row, index) => {
          updatePosition.run(index + 1, user.user_id, row.job_id);
        });

        db.exec('COMMIT');

        return sendJson(res, 200, {
          success: true
        });

      } catch (error) {
        try {
          db.exec('ROLLBACK');
        } catch {}

        console.error('Comparison job removal error:', error.message);

        return sendJson(res, 500, {
          error: 'Could not remove comparison job.'
        });
      }
    }

    return sendJson(res, 405, {
      error: 'Method not allowed.'
    });
  }

  // RECENT SEARCHES API — PRIVATE, PER-USER SQLITE STORAGE

  if (pathname === '/api/recent-searches') {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required.' });
    }

    if (req.method === 'GET') {
      const rows = db.prepare(`
        SELECT id, keyword, field, location, year, source, created_at
        FROM recent_searches
        WHERE user_id = ?
        ORDER BY id DESC
        LIMIT 5
      `).all(user.user_id);

      return sendJson(res, 200, {
        searches: rows.map(row => ({
          id: row.id,
          keyword: row.keyword,
          field: row.field,
          location: row.location,
          year: row.year,
          source: row.source,
          createdAt: row.created_at
        }))
      });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const search = body.search;

      if (!search || typeof search !== 'object' || Array.isArray(search)) {
        return sendJson(res, 400, { error: 'Invalid search data.' });
      }

      const fields = ['keyword', 'field', 'location', 'year', 'source'];
      const values = {};

      for (const field of fields) {
        const value = search[field] ?? (field === 'source' ? 'all' : '');

        if (typeof value !== 'string' || value.length > 200) {
          return sendJson(res, 400, { error: `Invalid ${field}.` });
        }

        values[field] = value.trim();
      }

      if (
        !values.keyword &&
        !values.field &&
        !values.location &&
        !values.year &&
        values.source === 'all'
      ) {
        return sendJson(res, 400, { error: 'Search has no filters.' });
      }

      const createdAt = new Date().toISOString();

      db.exec('BEGIN IMMEDIATE');

      try {
        db.prepare(`
          DELETE FROM recent_searches
          WHERE user_id = ?
            AND keyword = ?
            AND field = ?
            AND location = ?
            AND year = ?
            AND source = ?
        `).run(
          user.user_id,
          values.keyword,
          values.field,
          values.location,
          values.year,
          values.source
        );

        const result = db.prepare(`
          INSERT INTO recent_searches (
            user_id, keyword, field, location, year, source, created_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
          user.user_id,
          values.keyword,
          values.field,
          values.location,
          values.year,
          values.source,
          createdAt
        );

        db.prepare(`
          DELETE FROM recent_searches
          WHERE user_id = ?
            AND id NOT IN (
              SELECT id FROM recent_searches
              WHERE user_id = ?
              ORDER BY id DESC
              LIMIT 5
            )
        `).run(user.user_id, user.user_id);

        db.exec('COMMIT');

        return sendJson(res, 201, {
          success: true,
          search: {
            id: Number(result.lastInsertRowid),
            ...values,
            createdAt
          }
        });
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }

    if (req.method === 'DELETE') {
      const result = db.prepare(`
        DELETE FROM recent_searches WHERE user_id = ?
      `).run(user.user_id);

      return sendJson(res, 200, {
        success: true,
        deleted: result.changes
      });
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  const recentSearchMatch = pathname.match(/^\/api\/recent-searches\/([^/]+)$/);

  if (recentSearchMatch) {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required.' });
    }

    if (req.method === 'DELETE') {
      const searchId = Number(recentSearchMatch[1]);

      if (!Number.isSafeInteger(searchId) || searchId <= 0) {
        return sendJson(res, 400, { error: 'Invalid search ID.' });
      }

      const result = db.prepare(`
        DELETE FROM recent_searches
        WHERE id = ? AND user_id = ?
      `).run(searchId, user.user_id);

      if (result.changes === 0) {
        return sendJson(res, 404, { error: 'Recent search not found.' });
      }

      return sendJson(res, 200, { success: true });
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  }


    // RECENTLY VIEWED JOBS API — PRIVATE, PER-USER SQLITE STORAGE

  if (pathname === '/api/recently-viewed') {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required.' });
    }

    // GET — Load the five most recently viewed jobs.
    if (req.method === 'GET') {
      const rows = db.prepare(`
        SELECT job_data
        FROM recently_viewed_jobs
        WHERE user_id = ?
        ORDER BY viewed_at DESC, id DESC
        LIMIT 5
      `).all(user.user_id);

      const jobs = rows.map(row => JSON.parse(row.job_data));

      return sendJson(res, 200, { jobs });
    }

    // POST — Add or update a recently viewed job.
    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const job = body.job;

      if (!job || typeof job !== 'object' || Array.isArray(job)) {
        return sendJson(res, 400, { error: 'Invalid job data.' });
      }

      if (
        (typeof job.id !== 'string' && typeof job.id !== 'number') ||
        String(job.id).trim().length === 0 ||
        String(job.id).length > 200
      ) {
        return sendJson(res, 400, { error: 'Invalid job ID.' });
      }

      const jobId = String(job.id);
      const jobData = JSON.stringify(job);

      if (Buffer.byteLength(jobData, 'utf8') > 256 * 1024) {
        return sendJson(res, 413, { error: 'Job data is too large.' });
      }

      const viewedAt = new Date().toISOString();

      try {
        db.exec('BEGIN IMMEDIATE');

        db.prepare(`
          INSERT INTO recently_viewed_jobs
            (user_id, job_id, job_data, viewed_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(user_id, job_id)
          DO UPDATE SET
            job_data = excluded.job_data,
            viewed_at = excluded.viewed_at
        `).run(user.user_id, jobId, jobData, viewedAt);

        db.prepare(`
          DELETE FROM recently_viewed_jobs
          WHERE user_id = ?
            AND id NOT IN (
              SELECT id
              FROM recently_viewed_jobs
              WHERE user_id = ?
              ORDER BY viewed_at DESC, id DESC
              LIMIT 5
            )
        `).run(user.user_id, user.user_id);

        db.exec('COMMIT');

        return sendJson(res, 201, {
          success: true,
          job: { ...job, viewedAt }
        });
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }

    // DELETE — Clear this account's recently viewed jobs.
    if (req.method === 'DELETE') {
      const result = db.prepare(`
        DELETE FROM recently_viewed_jobs
        WHERE user_id = ?
      `).run(user.user_id);

      return sendJson(res, 200, {
        success: true,
        deleted: result.changes
      });
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  }


    // SEEN JOBS API — PRIVATE, PER-USER SQLITE STORAGE

  if (pathname === '/api/seen-jobs') {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required.' });
    }

    // GET — Load IDs already seen by this account.
    if (req.method === 'GET') {
      const rows = db.prepare(`
        SELECT job_id
        FROM seen_jobs
        WHERE user_id = ?
      `).all(user.user_id);

      return sendJson(res, 200, {
        jobIds: rows.map(row => row.job_id)
      });
    }

    // POST — Record newly seen job IDs.
    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const jobIds = body.jobIds;

      if (
        !Array.isArray(jobIds) ||
        jobIds.length > 500 ||
        jobIds.some(id =>
          (typeof id !== 'string' && typeof id !== 'number') ||
          String(id).trim().length === 0 ||
          String(id).length > 200
        )
      ) {
        return sendJson(res, 400, { error: 'Invalid job IDs.' });
      }

      const seenAt = new Date().toISOString();

      try {
        db.exec('BEGIN IMMEDIATE');

        const insertSeenJob = db.prepare(`
          INSERT OR IGNORE INTO seen_jobs
            (user_id, job_id, seen_at)
          VALUES (?, ?, ?)
        `);

        for (const id of jobIds) {
          insertSeenJob.run(user.user_id, String(id), seenAt);
        }

        db.prepare(`
          DELETE FROM seen_jobs
          WHERE user_id = ?
            AND id NOT IN (
              SELECT id
              FROM seen_jobs
              WHERE user_id = ?
              ORDER BY seen_at DESC, id DESC
              LIMIT 10000
            )
        `).run(user.user_id, user.user_id);

        db.exec('COMMIT');

        return sendJson(res, 200, { success: true });
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }

    // DELETE — Clear this account's seen-job history.
    if (req.method === 'DELETE') {
      const result = db.prepare(`
        DELETE FROM seen_jobs
        WHERE user_id = ?
      `).run(user.user_id);

      return sendJson(res, 200, {
        success: true,
        deleted: result.changes
      });
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  // NOTIFICATIONS API — PRIVATE, PER-USER SQLITE STORAGE

  if (pathname === '/api/notifications') {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required.' });
    }

    // GET — Load this account's notifications.
    if (req.method === 'GET') {
      const rows = db.prepare(`
        SELECT id, title, message, type, job_id, created_at, is_read
        FROM tracker_notifications
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT 50
      `).all(user.user_id);

      const notifications = rows.map(row => ({
        id: row.id,
        title: row.title,
        message: row.message,
        type: row.type,
        jobId: row.job_id,
        createdAt: row.created_at,
        read: Boolean(row.is_read)
      }));

      return sendJson(res, 200, { notifications });
    }

    // POST — Create a notification.
    if (req.method === 'POST') {
      try {
        const body = await readJsonBody(req);

        if (
          typeof body.title !== 'string' ||
          !body.title.trim() ||
          body.title.length > 200 ||
          typeof body.message !== 'string' ||
          !body.message.trim() ||
          body.message.length > 2000 ||
          (body.type !== undefined &&
            (typeof body.type !== 'string' || body.type.length > 50)) ||
          (body.jobId !== undefined &&
            body.jobId !== null &&
            (typeof body.jobId !== 'string' || body.jobId.length > 200))
        ) {
          return sendJson(res, 400, { error: 'Invalid notification data.' });
        }

        const id = crypto.randomUUID();
        const createdAt = new Date().toISOString();

        const insertNotification = db.prepare(`
          INSERT INTO tracker_notifications
            (id, user_id, title, message, type, job_id, created_at, is_read)
          VALUES (?, ?, ?, ?, ?, ?, ?, 0)
        `);

        const trimNotifications = db.prepare(`
          DELETE FROM tracker_notifications
          WHERE user_id = ?
            AND id NOT IN (
              SELECT id
              FROM tracker_notifications
              WHERE user_id = ?
              ORDER BY created_at DESC, rowid DESC
              LIMIT 50
            )
        `);


db.exec('BEGIN IMMEDIATE');



try {




  insertNotification.run(
    id,
    user.user_id,
    body.title.trim(),
    body.message.trim(),
    body.type || 'info',
    body.jobId || null,
    createdAt
  );

  trimNotifications.run(user.user_id, user.user_id);

  db.exec('COMMIT');
} catch (error) {
  db.exec('ROLLBACK');
  throw error;
}


        return sendJson(res, 201, {
          success: true,
          notification: {
            id,
            title: body.title.trim(),
            message: body.message.trim(),
            type: body.type || 'info',
            jobId: body.jobId || null,
            createdAt,
            read: false
          }
        });
      } catch (error) {
        console.error('Notification create error:', error.message);
        return sendJson(res, 500, { error: 'Could not create notification.' });
      }
    }

    // PATCH /api/notifications — Mark all as read.
    if (req.method === 'PATCH') {
      const body = await readJsonBody(req);

      if (body.action !== 'read-all') {
        return sendJson(res, 400, { error: 'Invalid notification action.' });
      }

      const result = db.prepare(`
        UPDATE tracker_notifications
        SET is_read = 1
        WHERE user_id = ? AND is_read = 0
      `).run(user.user_id);

      return sendJson(res, 200, {
        success: true,
        updated: result.changes
      });
    }

    // DELETE — Clear all notifications belonging to this account.
    if (req.method === 'DELETE') {
      const result = db.prepare(`
        DELETE FROM tracker_notifications
        WHERE user_id = ?
      `).run(user.user_id);

      return sendJson(res, 200, {
        success: true,
        deleted: result.changes
      });
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  // Update or delete one notification belonging to this account.
  const notificationMatch = pathname.match(/^\/api\/notifications\/([^/]+)$/);

  if (notificationMatch) {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required.' });
    }

    let notificationId;

    try {
      notificationId = decodeURIComponent(notificationMatch[1]);
    } catch {
      return sendJson(res, 400, { error: 'Invalid notification ID.' });
    }

    // PATCH — Mark one notification as read.
    if (req.method === 'PATCH') {
      const body = await readJsonBody(req);

      if (body.read !== true) {
        return sendJson(res, 400, { error: 'Invalid read status.' });
      }

      const result = db.prepare(`
        UPDATE tracker_notifications
        SET is_read = 1
        WHERE id = ? AND user_id = ?
      `).run(notificationId, user.user_id);

      if (!result.changes) {
        return sendJson(res, 404, { error: 'Notification not found.' });
      }

      return sendJson(res, 200, { success: true });
    }

    // DELETE — Remove one notification.
    if (req.method === 'DELETE') {
      const result = db.prepare(`
        DELETE FROM tracker_notifications
        WHERE id = ? AND user_id = ?
      `).run(notificationId, user.user_id);

      if (!result.changes) {
        return sendJson(res, 404, { error: 'Notification not found.' });
      }

      return sendJson(res, 200, { success: true });
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  }




  // JOB ALERTS API — PRIVATE, PER-USER SQLITE STORAGE

  if (pathname === '/api/job-alerts') {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required.' });
    }

    // GET — Load this account's alerts.
    if (req.method === 'GET') {
      try {
        const rows = db.prepare(`
          SELECT *
          FROM job_alerts
          WHERE user_id = ?
          ORDER BY created_at DESC
        `).all(user.user_id);

        const alerts = rows.map(row => ({
          id: row.id,
          keyword: row.keyword,
          field: row.field,
          location: row.location,
          year: row.year,
          source: row.source,
          lastMatchedJobIds: row.last_checked_at
         ? JSON.parse(row.last_matched_job_ids)
         : null,
          lastCheckedAt: row.last_checked_at,
          createdAt: row.created_at
        }));

        return sendJson(res, 200, { alerts });
      } catch (error) {
        console.error('Job alerts read error:', error.message);
        return sendJson(res, 500, { error: 'Could not load job alerts.' });
      }
    }

    // POST — Create an alert.
    if (req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const alert = body.alert;

        if (!alert || typeof alert !== 'object' || Array.isArray(alert)) {
          return sendJson(res, 400, { error: 'Invalid alert.' });
        }

        const fields = ['keyword', 'field', 'location', 'year', 'source'];

        for (const field of fields) {
          if (alert[field] !== undefined &&
              (typeof alert[field] !== 'string' || alert[field].length > 200)) {
            return sendJson(res, 400, { error: 'Invalid alert field: ' + field });
          }
        }

        if (!fields.slice(0, 4).some(field => (alert[field] || '').trim())) {
          return sendJson(res, 400, { error: 'At least one search filter is required.' });
        }

        const id = crypto.randomUUID();
        const createdAt = new Date().toISOString();

        db.prepare(`
          INSERT INTO job_alerts
            (id, user_id, keyword, field, location, year, source, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          id,
          user.user_id,
          (alert.keyword || '').trim(),
          (alert.field || '').trim(),
          (alert.location || '').trim(),
          (alert.year || '').trim(),
          alert.source || 'all',
          createdAt
        );

        return sendJson(res, 201, { success: true, id, createdAt });
      } catch (error) {
        console.error('Job alert create error:', error.message);
        return sendJson(res, error.statusCode || 500, {
          error: 'Could not create job alert.'
        });
      }
    }

    // DELETE — Clear all alerts belonging to this account.
    if (req.method === 'DELETE') {
      try {
        const result = db.prepare(`
          DELETE FROM job_alerts WHERE user_id = ?
        `).run(user.user_id);

        return sendJson(res, 200, {
          success: true,
          deleted: result.changes
        });
      } catch (error) {
        console.error('Job alerts clear error:', error.message);
        return sendJson(res, 500, { error: 'Could not clear job alerts.' });
      }
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  // Update or delete one alert belonging to this account.
  const jobAlertMatch = pathname.match(/^\/api\/job-alerts\/([^/]+)$/);

  if (jobAlertMatch) {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required.' });
    }

    let alertId;

    try {
      alertId = decodeURIComponent(jobAlertMatch[1]);
    } catch {
      return sendJson(res, 400, { error: 'Invalid alert ID.' });
    }

    // PATCH — Update automatic-check history.
    if (req.method === 'PATCH') {
      try {
        const body = await readJsonBody(req);

        if (
          !Array.isArray(body.lastMatchedJobIds) ||
          body.lastMatchedJobIds.length > 1000 ||
          !body.lastMatchedJobIds.every(id => typeof id === 'string' && id.length <= 200)
        ) {
          return sendJson(res, 400, { error: 'Invalid matching job IDs.' });
        }

        const lastCheckedAt = body.lastCheckedAt;

        if (typeof lastCheckedAt !== 'string' ||
            Number.isNaN(Date.parse(lastCheckedAt))) {
          return sendJson(res, 400, { error: 'Invalid check timestamp.' });
        }

        const result = db.prepare(`
          UPDATE job_alerts
          SET last_matched_job_ids = ?, last_checked_at = ?
          WHERE id = ? AND user_id = ?
        `).run(
          JSON.stringify(body.lastMatchedJobIds),
          lastCheckedAt,
          alertId,
          user.user_id
        );

        if (!result.changes) {
          return sendJson(res, 404, { error: 'Job alert not found.' });
        }

        return sendJson(res, 200, { success: true });
      } catch (error) {
        console.error('Job alert update error:', error.message);
        return sendJson(res, error.statusCode || 500, {
          error: 'Could not update job alert.'
        });
      }
    }

    // DELETE — Remove one alert.
    if (req.method === 'DELETE') {
      const result = db.prepare(`
        DELETE FROM job_alerts
        WHERE id = ? AND user_id = ?
      `).run(alertId, user.user_id);

      if (!result.changes) {
        return sendJson(res, 404, { error: 'Job alert not found.' });
      }

      return sendJson(res, 200, { success: true });
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  }


    // ASSISTANT PROFILE API — PRIVATE, PER-USER STORAGE

  if (pathname === '/api/assistant/profile') {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, {
        error: 'Authentication required.'
      });
    }

    const validFields = [
      'f-name', 'f-street', 'f-city', 'f-email', 'f-phone',
      'f-qual', 'f-status', 'f-edudate', 'f-german', 'f-skills'
    ];

    try {
      if (req.method === 'GET') {
        const row = db.prepare(`
          SELECT profile_json
          FROM assistant_profiles
          WHERE user_id = ?
        `).get(user.user_id);

        return sendJson(res, 200, {
          profile: row ? JSON.parse(row.profile_json) : {}
        });
      }

      if (req.method === 'PUT') {
        const body = await readJsonBody(req);

        if (
          !body ||
          typeof body !== 'object' ||
          Array.isArray(body) ||
          Object.keys(body).some(key => !validFields.includes(key)) ||
          Object.values(body).some(value =>
            typeof value !== 'string' || value.length > 2000
          )
        ) {
          return sendJson(res, 400, {
            error: 'Invalid assistant profile.'
          });
        }

        db.prepare(`
          INSERT INTO assistant_profiles (
            user_id, profile_json, updated_at
          )
          VALUES (?, ?, ?)
          ON CONFLICT(user_id)
          DO UPDATE SET
            profile_json = excluded.profile_json,
            updated_at = excluded.updated_at
        `).run(
          user.user_id,
          JSON.stringify(body),
          new Date().toISOString()
        );

        return sendJson(res, 200, { success: true });
      }

      return sendJson(res, 405, {
        error: 'Method not allowed.'
      });

    } catch (error) {
      console.error('Assistant profile API error:', error);

      return sendJson(res, 500, {
        error: 'Could not process assistant profile.'
      });
    }
  }


    // ASSISTANT CHECKLIST API — PRIVATE, PER-USER STORAGE

  if (pathname === '/api/assistant/checks') {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, {
        error: 'Authentication required.'
      });
    }

    const validKeys = [
      'cv1', 'cv2', 'cv3', 'cv4', 'cv5',
      'cv6', 'cv7', 'cv8', 'cv9', 'cv10',
      'd1', 'd2', 'd3', 'd4', 'd5',
      'd6', 'd7', 'd8', 'd9'
    ];

    try {
      if (req.method === 'GET') {
        const row = db.prepare(`
          SELECT checks_json
          FROM cv_checklists
          WHERE user_id = ?
        `).get(user.user_id);

        return sendJson(res, 200, {
          checks: row ? JSON.parse(row.checks_json) : {}
        });
      }

      if (req.method === 'PUT') {
        const body = await readJsonBody(req);

        if (
          !body ||
          typeof body !== 'object' ||
          Array.isArray(body) ||
          Object.keys(body).some(key => !validKeys.includes(key)) ||
          Object.values(body).some(value => typeof value !== 'boolean')
        ) {
          return sendJson(res, 400, {
            error: 'Invalid checklist data.'
          });
        }

        db.prepare(`
          INSERT INTO cv_checklists (
            user_id, checks_json, updated_at
          )
          VALUES (?, ?, ?)
          ON CONFLICT(user_id)
          DO UPDATE SET
            checks_json = excluded.checks_json,
            updated_at = excluded.updated_at
        `).run(
          user.user_id,
          JSON.stringify(body),
          new Date().toISOString()
        );

        return sendJson(res, 200, { success: true });
      }

      return sendJson(res, 405, {
        error: 'Method not allowed.'
      });

    } catch (error) {
      console.error('Assistant checklist API error:', error);

      return sendJson(res, 500, {
        error: 'Could not process assistant checklist.'
      });
    }
  }

    // CV BUILDER API — PRIVATE, PER-USER STORAGE

  if (pathname === '/api/assistant/cv') {
    const user = getCurrentUser(req);

    if (!user) {
      return sendJson(res, 401, {
        error: 'Authentication required.'
      });
    }

    const MAX_CV_SIZE = 200000;

    try {
      if (req.method === 'GET') {
        const row = db.prepare(`
          SELECT cv_json
          FROM cv_documents
          WHERE user_id = ?
        `).get(user.user_id);

        return sendJson(res, 200, {
          cv: row ? JSON.parse(row.cv_json) : null
        });
      }

      if (req.method === 'PUT') {
        const body = await readJsonBody(req);

        if (
          !body ||
          typeof body !== 'object' ||
          Array.isArray(body) ||
          !body.p ||
          typeof body.p !== 'object' ||
          Array.isArray(body.p) ||
          !Array.isArray(body.edu) ||
          !Array.isArray(body.exp) ||
          !Array.isArray(body.skills) ||
          !Array.isArray(body.langs) ||
          typeof body.interests !== 'string' ||
          typeof body.sig !== 'boolean'
        ) {
          return sendJson(res, 400, {
            error: 'Invalid CV document.'
          });
        }

        const allowedTopLevel = [
          'p', 'edu', 'exp', 'skills', 'langs', 'interests', 'sig'
        ];

        if (
          Object.keys(body).some(key => !allowedTopLevel.includes(key)) ||
          Object.keys(body.p).some(key =>
            !['name', 'street', 'city', 'email', 'phone', 'birth', 'birthplace'].includes(key)
          ) ||
          Object.values(body.p).some(value => typeof value !== 'string') ||
                   !(() => {
            const rowFields = {
              edu: ['from', 'to', 'what', 'detail'],
              exp: ['from', 'to', 'org', 'role', 'tasks'],
              skills: ['name', 'level'],
              langs: ['name', 'level']
            };

            return Object.entries(rowFields).every(([section, allowedFields]) =>
              body[section].length <= 50 &&
              body[section].every(row =>
                row &&
                typeof row === 'object' &&
                !Array.isArray(row) &&
                Object.keys(row).every(key => allowedFields.includes(key)) &&
                Object.values(row).every(value => typeof value === 'string')
              )
            );
          })()
        ) {
          return sendJson(res, 400, {
            error: 'Invalid CV fields.'
          });
        }

        const cvJson = JSON.stringify(body);

        if (Buffer.byteLength(cvJson, 'utf8') > MAX_CV_SIZE) {
          return sendJson(res, 413, {
            error: 'CV document is too large.'
          });
        }

        db.prepare(`
          INSERT INTO cv_documents (
            user_id, cv_json, updated_at
          )
          VALUES (?, ?, ?)
          ON CONFLICT(user_id)
          DO UPDATE SET
            cv_json = excluded.cv_json,
            updated_at = excluded.updated_at
        `).run(
          user.user_id,
          cvJson,
          new Date().toISOString()
        );

        return sendJson(res, 200, { success: true });
      }

      return sendJson(res, 405, {
        error: 'Method not allowed.'
      });

    } catch (error) {
      console.error('CV Builder API error:', error);

      return sendJson(res, error.statusCode || 500, {
        error: 'Could not process CV document.'
      });
    }
  }

// ///////////////  NEW API //////


  // APPLICATION API — PRIVATE, PER-USER SQLITE STORAGE

  const VALID_STATUSES = ['applied', 'interview', 'offer', 'rejected'];

  function getApplication(userId, applicationId) {
    const app = db.prepare(`
      SELECT
        id,
        job_id AS jobId,
        company,
        role,
        date_applied AS dateApplied,
        deadline,
        status,
        notes,
        last_updated AS lastUpdated
      FROM applications
      WHERE id = ? AND user_id = ?
    `).get(applicationId, userId);

    if (!app) return null;

    app.jobId = app.jobId || '';

    app.statusHistory = db.prepare(`
      SELECT status, date
      FROM application_status_history
      WHERE application_id = ?
      ORDER BY id
    `).all(applicationId);

    return app;
  }


    // READINESS CHECKLIST API — PRIVATE, PER-USER STORAGE
  const readinessMatch = pathname.match(
    /^\/api\/readiness\/([^/]+)$/
  );

  if (readinessMatch) {
    const currentUser = getCurrentUser(req);

    if (!currentUser) {
      return sendJson(res, 401, {
        error: 'Authentication required.'
      });
    }

    let applicationId;

    try {
      applicationId = decodeURIComponent(readinessMatch[1]);
    } catch {
      return sendJson(res, 400, {
        error: 'Invalid application ID.'
      });
    }

    const app = getApplication(
      currentUser.user_id,
      applicationId
    );

    if (!app) {
      return sendJson(res, 404, {
        error: 'Application not found.'
      });
    }

    const validKeys = ['cv', 'cover', 'certs'];

    try {
      if (req.method === 'GET') {
        const rows = db.prepare(`
          SELECT step_key, completed
          FROM readiness_items
          WHERE application_id = ?
        `).all(applicationId);

        const items = {};

        for (const row of rows) {
          if (validKeys.includes(row.step_key)) {
            items[row.step_key] = row.completed === 1;
          }
        }

        return sendJson(res, 200, { items });
      }

      if (req.method === 'PUT') {
        const body = await readJsonBody(req);

        if (
          !body ||
          typeof body !== 'object' ||
          !validKeys.includes(body.key) ||
          typeof body.completed !== 'boolean'
        ) {
          return sendJson(res, 400, {
            error: 'Invalid checklist item.'
          });
        }

        db.prepare(`
          INSERT INTO readiness_items (
            application_id,
            step_key,
            completed,
            updated_at
          )
          VALUES (?, ?, ?, ?)
          ON CONFLICT(application_id, step_key)
          DO UPDATE SET
            completed = excluded.completed,
            updated_at = excluded.updated_at
        `).run(
          applicationId,
          body.key,
          body.completed ? 1 : 0,
          new Date().toISOString()
        );

        return sendJson(res, 200, {
          success: true,
          key: body.key,
          completed: body.completed
        });
      }

      return sendJson(res, 405, {
        error: 'Method not allowed.'
      });

    } catch (error) {
      console.error('Readiness API error:', error);

      return sendJson(res, error.statusCode || 500, {
        error: 'Could not process readiness checklist.'
      });
    }
  }

  // Every application route requires authentication.
  if (pathname === '/api/applications' ||
      pathname === '/api/applications/import' ||
      pathname.startsWith('/api/applications/')) {

    const currentUser = getCurrentUser(req);

    if (!currentUser) {
      return sendJson(res, 401, { error: 'Authentication required.' });
    }

    const userId = currentUser.user_id;

    // GET all applications belonging to this account.
    if (pathname === '/api/applications' && req.method === 'GET') {
      const rows = db.prepare(`
        SELECT id FROM applications
        WHERE user_id = ?
        ORDER BY created_at DESC
      `).all(userId);

      return sendJson(
        res,
        200,
        rows.map(row => getApplication(userId, row.id))
      );
    }

    // CREATE an application.
    if (
      (pathname === '/api/applications' ||
       pathname === '/api/applications/import') &&
      req.method === 'POST'
    ) {
      try {
        const body = await readJsonBody(req);

        const company = typeof body.company === 'string'
          ? body.company.trim() : '';
        const role = typeof body.role === 'string'
          ? body.role.trim() : '';
        const jobId = typeof body.jobId === 'string'
          ? body.jobId.trim() : '';
        const status = body.status || 'applied';

        if (!company || !role || company.length > 200 ||
            role.length > 200 || jobId.length > 200) {
          return sendJson(res, 400, { error: 'Invalid application details.' });
        }

        if (!VALID_STATUSES.includes(status)) {
          return sendJson(res, 400, { error: 'Invalid application status.' });
        }

         const dateApplied = normalizeApplicationDate(body.dateApplied);
       const deadline = normalizeApplicationDate(body.deadline);

        if (dateApplied === undefined || deadline === undefined) {
      return sendJson(res, 400, {
        error: 'Dates must be valid YYYY-MM-DD dates.'
         });
          }

           if (body.notes !== undefined && typeof body.notes !== 'string') {
           return sendJson(res, 400, { error: 'Invalid notes.' });
           }

        if (typeof body.notes === 'string' && body.notes.length > 10000) {
          return sendJson(res, 400, { error: 'Notes are too long.' });
        }

        if (jobId) {
          const duplicate = db.prepare(`
            SELECT id FROM applications
            WHERE user_id = ? AND job_id = ?
          `).get(userId, jobId);

          if (duplicate) {
            return sendJson(res, 409, {
              error: 'This job is already tracked.'
            });
          }
        }

        const now = new Date().toISOString();
        const id = crypto.randomUUID();
        const date = now.slice(0, 10);


          db.exec('BEGIN');

        try {
       db.prepare(`
          INSERT INTO applications (
           id, user_id, job_id, company, role,
          date_applied, deadline, status, notes,
         last_updated, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       `).run(
         id, userId, jobId || null, company, role,
         dateApplied,
        deadline,
        status,
         body.notes || '',
       date,
     now
       );

       db.prepare(`
     INSERT INTO application_status_history
      (application_id, status, date)
    VALUES (?, ?, ?)
      `).run(id, status, date);

      db.exec('COMMIT');
     } catch (error) {
       db.exec('ROLLBACK');
     throw error;
        }

        return sendJson(res, 201, getApplication(userId, id));

      // } catch (error) {
      //   console.error('Application creation error:', error.message);
      //   return sendJson(res, 400, { error: 'Could not create application.' });
      // }
            } catch (error) {
        console.error('Application creation error:', error.message);
        return sendJson(res, error.statusCode || 500, {
          error: error.statusCode === 413
            ? 'Request body too large.'
            : error.statusCode === 400
              ? 'Invalid JSON.'
              : 'Could not create application.'
        });
      }
    }

    // UPDATE or DELETE one application.
    const idMatch = pathname.match(/^\/api\/applications\/([^/]+)$/);

    if (idMatch) {
      let id;

try {
  id = decodeURIComponent(idMatch[1]);
} catch {
  return sendJson(res, 400, { error: 'Invalid application ID.' });
}
      const existing = getApplication(userId, id);

      if (!existing) {
        return sendJson(res, 404, { error: 'Application not found.' });
      }

      // UPDATE — only permitted fields can be changed.
      if (req.method === 'PUT') {
        try {
          const body = await readJsonBody(req);

          const allowedFields = [
            'company', 'role', 'dateApplied',
            'deadline', 'notes', 'status'
          ];

          for (const key of Object.keys(body)) {
            if (!allowedFields.includes(key)) {
              return sendJson(res, 400, {
                error: `Field cannot be changed: ${key}`
              });
            }
          }

          const updated = { ...existing };

          for (const key of allowedFields) {
            if (body[key] !== undefined) updated[key] = body[key];
          }

          if (
            typeof updated.company !== 'string' ||
            !updated.company.trim() ||
            updated.company.length > 200 ||
            typeof updated.role !== 'string' ||
            !updated.role.trim() ||
            updated.role.length > 200 ||
            typeof updated.notes !== 'string' ||
            updated.notes.length > 10000
          ) {
            return sendJson(res, 400, { error: 'Invalid application details.' });
          }

          const dateApplied = normalizeApplicationDate(updated.dateApplied);
          const deadline = normalizeApplicationDate(updated.deadline);

           if (dateApplied === undefined || deadline === undefined) {
      return sendJson(res, 400, {
        error: 'Dates must be valid YYYY-MM-DD dates.'
      });
        }

         updated.dateApplied = dateApplied;
         updated.deadline = deadline;

          if (!VALID_STATUSES.includes(updated.status)) {
            return sendJson(res, 400, { error: 'Invalid application status.' });
          }

          const now = new Date().toISOString();
          const date = now.slice(0, 10);

          db.exec('BEGIN');

          try {
            db.prepare(`
              UPDATE applications
              SET company = ?, role = ?, date_applied = ?,
                  deadline = ?, status = ?, notes = ?, last_updated = ?
              WHERE id = ? AND user_id = ?
            `).run(
              updated.company.trim(),
              updated.role.trim(),
              updated.dateApplied || null,
              updated.deadline || null,
              updated.status,
              updated.notes,
              date,
              id,
              userId
            );

            if (updated.status !== existing.status) {
              db.prepare(`
                INSERT INTO application_status_history
                  (application_id, status, date)
                VALUES (?, ?, ?)
              `).run(id, updated.status, date);
            }

            db.exec('COMMIT');
          } catch (error) {
            db.exec('ROLLBACK');
            throw error;
          }

          return sendJson(res, 200, getApplication(userId, id));
        } catch (error) {
          console.error('Application update error:', error.message);
          return sendJson(res, error.statusCode || 500, {
            error: error.statusCode === 413
              ? 'Request body too large.'
              : error.statusCode === 400
                ? 'Invalid JSON.'
                : 'Could not update application.'
          });
        }
      }

      // DELETE — ownership is checked before deletion.
      if (req.method === 'DELETE') {
        db.prepare(`
          DELETE FROM applications
          WHERE id = ? AND user_id = ?
        `).run(id, userId);

        res.writeHead(204);
        return res.end();
      }
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  }


  // Anything else (GET requests for pages/files) -> serve the frontend
//   if (req.method === 'GET') {
//     return serveStatic(req, res);
//   }

//   res.writeHead(405);
//   res.end('Method not allowed');
// });



// server.listen(PORT, () => {
//   console.log(`✅ Server running at http://localhost:${PORT}`);
// });

if (req.method === 'GET') {
  const url = new URL(
    req.url,
    `http://${req.headers.host}`
  );

  if (url.pathname === '/') {
    req.url = '/index.html';
  } else {
    req.url = url.pathname;
  }

  return serveStatic(req, res);
}

res.writeHead(405);
res.end('Method not allowed');
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    console.error('Unhandled request error:', error);

    if (res.headersSent) {
      return res.destroy();
    }

    const status = error.statusCode || 500;

    return sendJson(res, status, {
      error: status === 413
        ? 'Request body too large.'
        : status === 400
          ? 'Invalid request.'
          : 'Internal server error.'
    });
  });
});

server.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});
