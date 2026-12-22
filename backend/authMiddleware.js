const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('./database');

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

async function cleanupExpiredSessions() {
  try {
    await db.runAsync('DELETE FROM admin_sessions WHERE expires_at < ?', [Date.now()]);
  } catch {
    // ignore cleanup failures
  }
}

async function authenticateAdmin(identifier, password) {
  await db.ready;
  const cleanId = String(identifier || '').trim();
  if (!cleanId || !password) return null;

  let user = await db.getAsync(
    'SELECT id, username, email, password_hash FROM admin_users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?) LIMIT 1',
    [cleanId, cleanId]
  );

  // If no DB users yet and production hash is configured in env, verify & seed
  if (!user && process.env.ADMIN_PASSWORD_HASH) {
    const envUser = (process.env.ADMIN_USERNAME || 'admin').trim();
    const envEmail = (process.env.ADMIN_EMAIL || 'ajaranisargresort@gmail.com').trim();
    if (cleanId.toLowerCase() === envUser.toLowerCase() || cleanId.toLowerCase() === envEmail.toLowerCase()) {
      const ok = await bcrypt.compare(password, process.env.ADMIN_PASSWORD_HASH);
      if (ok) {
        const res = await db.runAsync(
          'INSERT OR IGNORE INTO admin_users (username, email, password_hash) VALUES (?, ?, ?)',
          [envUser, envEmail, process.env.ADMIN_PASSWORD_HASH]
        );
        user = { id: res.lastID || 1, username: envUser, email: envEmail, password_hash: process.env.ADMIN_PASSWORD_HASH };
      }
    }
  }

  if (!user) return null;

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) return null;

  await cleanupExpiredSessions();
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  await db.runAsync(
    'INSERT INTO admin_sessions (token, admin_id, username, expires_at) VALUES (?, ?, ?, ?)',
    [token, user.id, user.username, expiresAt]
  );

  return { token, admin: { id: user.id, username: user.username, email: user.email } };
}

async function requireAdminAuth(req, res, next) {
  try {
    await db.ready;
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : (req.headers['x-admin-token'] || '');

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized access. Admin authentication required.'
      });
    }

    const session = await db.getAsync(
      'SELECT token, admin_id, username, expires_at FROM admin_sessions WHERE token = ?',
      [token]
    );

    if (!session) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized access. Please sign in.'
      });
    }

    if (Date.now() > session.expires_at) {
      await db.runAsync('DELETE FROM admin_sessions WHERE token = ?', [token]);
      return res.status(401).json({
        success: false,
        error: 'Session expired. Please sign in again.'
      });
    }

    const user = await db.getAsync('SELECT id, username, email FROM admin_users WHERE id = ?', [session.admin_id]);
    req.admin = user || { id: session.admin_id, username: session.username, email: '' };
    req.adminToken = token;
    next();
  } catch (err) {
    console.error('Auth middleware error:', err.message);
    return res.status(500).json({ success: false, error: 'Authentication verification failed.' });
  }
}

async function logoutToken(token) {
  if (!token) return;
  try {
    await db.runAsync('DELETE FROM admin_sessions WHERE token = ?', [token]);
  } catch {
    // ignore
  }
}

async function changeAdminPassword(adminId, currentPassword, newPassword, currentToken) {
  await db.ready;
  const user = await db.getAsync('SELECT id, password_hash FROM admin_users WHERE id = ?', [adminId]);
  if (!user) {
    const err = new Error('Admin account not found.');
    err.status = 404;
    throw err;
  }

  const ok = await bcrypt.compare(currentPassword, user.password_hash);
  if (!ok) {
    const err = new Error('Current password is incorrect.');
    err.status = 400;
    throw err;
  }

  if (!newPassword || newPassword.length < 8) {
    const err = new Error('New password must be at least 8 characters long.');
    err.status = 400;
    throw err;
  }

  const newHash = await bcrypt.hash(newPassword, 12);
  await db.runAsync(
    'UPDATE admin_users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [newHash, adminId]
  );

  // Revoke other active sessions for safety
  if (currentToken) {
    await db.runAsync('DELETE FROM admin_sessions WHERE admin_id = ? AND token != ?', [adminId, currentToken]);
  }
}

module.exports = {
  authenticateAdmin,
  requireAdminAuth,
  logoutToken,
  changeAdminPassword
};
