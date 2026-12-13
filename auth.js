'use strict';

const crypto = require('node:crypto');
const db = require('./database');

// Remove expired sessions whenever the server starts.
db.prepare(`
  DELETE FROM sessions
  WHERE expires_at <= ?
`).run(new Date().toISOString());

const ARGON2_OPTIONS = {
  parallelism: 1,
  tagLength: 32,
  memory: 65536,
  passes: 3
};

const NORMAL_SESSION_MS = 12 * 60 * 60 * 1000;
const REMEMBER_SESSION_MS = 30 * 24 * 60 * 60 * 1000;

function derivePassword(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.argon2('argon2id', {
      message: Buffer.from(password, 'utf8'),
      nonce: salt,
      ...ARGON2_OPTIONS
    }, (error, derivedKey) => {
      if (error) return reject(error);
      resolve(derivedKey);
    });
  });
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await derivePassword(password, salt);

  return [
    'argon2id',
    'm=65536,t=3,p=1',
    salt.toString('base64url'),
    hash.toString('base64url')
  ].join('$');
}

async function verifyPassword(password, storedHash) {
  try {
    if (typeof storedHash !== 'string') return false;

    const parts = storedHash.split('$');
    if (
      parts.length !== 4 ||
      parts[0] !== 'argon2id' ||
      parts[1] !== 'm=65536,t=3,p=1'
    ) {
      return false;
    }

    const salt = Buffer.from(parts[2], 'base64url');
    const expected = Buffer.from(parts[3], 'base64url');

    if (salt.length !== 16 || expected.length !== 32) {
      return false;
    }

    const actual = await derivePassword(password, salt);

    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function createSession(userId, rememberMe = false) {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = crypto.createHash('sha256')
    .update(token)
    .digest('hex');

  const now = new Date();
  const duration = rememberMe
    ? REMEMBER_SESSION_MS
    : NORMAL_SESSION_MS;

  const expiresAt = new Date(now.getTime() + duration).toISOString();

  db.prepare(`
    INSERT INTO sessions (
      id, user_id, token_hash, expires_at, created_at
    ) VALUES (?, ?, ?, ?, ?)
  `).run(
    crypto.randomUUID(),
    userId,
    tokenHash,
    expiresAt,
    now.toISOString()
  );

  return { token, expiresAt };
}

function getSession(token) {
  if (typeof token !== 'string' || token.length < 40) {
    return null;
  }

  const tokenHash = crypto.createHash('sha256')
    .update(token)
    .digest('hex');

  const session = db.prepare(`
    SELECT
      sessions.id AS session_id,
      sessions.user_id,
      sessions.expires_at,
      users.name,
      users.email
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ?
  `).get(tokenHash);

  if (!session) return null;

  const expiresAt = Date.parse(session.expires_at);

if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
          db.exec('BEGIN IMMEDIATE');

      try {
        const result = db.prepare(
          'DELETE FROM users WHERE id = ?'
        ).run(user.user_id);

        if (result.changes !== 1) {
          throw new Error('Account deletion did not affect exactly one user.');
        }

        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    return null;
  }

  return session;
}

function revokeSession(token) {
  if (typeof token !== 'string' || token.length !== 43) {
    return;
  }

  const tokenHash = crypto.createHash('sha256')
    .update(token)
    .digest('hex');

  db.prepare('DELETE FROM sessions WHERE token_hash = ?')
    .run(tokenHash);
}

function revokeAllSessions(userId) {
  db.prepare('DELETE FROM sessions WHERE user_id = ?')
    .run(userId);
}

module.exports = {
  hashPassword,
  verifyPassword,
  createSession,
  getSession,
  revokeSession,
  revokeAllSessions
};
