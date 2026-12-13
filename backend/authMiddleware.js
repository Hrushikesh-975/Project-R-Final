const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const activeTokens = new Map(); // token -> { createdAt, username }

function getAdminUsername() {
  return process.env.ADMIN_USERNAME || 'admin';
}

async function verifyPassword(password) {
  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (hash) {
    try {
      return await bcrypt.compare(password, hash);
    } catch {
      return false;
    }
  }

  // Development fallback only
  if (process.env.NODE_ENV === 'production') {
    return false;
  }
  const plain = process.env.ADMIN_PASSWORD || 'change-me-in-development';
  return password === plain;
}

function cleanupExpiredTokens() {
  const now = Date.now();
  for (const [token, meta] of activeTokens.entries()) {
    if (now - meta.createdAt > SESSION_TTL_MS) {
      activeTokens.delete(token);
    }
  }
}

async function authenticateAdmin(username, password) {
  if (!username || !password) return null;
  if (username !== getAdminUsername()) return null;

  const ok = await verifyPassword(password);
  if (!ok) return null;

  cleanupExpiredTokens();
  const token = crypto.randomBytes(32).toString('hex');
  activeTokens.set(token, { createdAt: Date.now(), username });
  return token;
}

function requireAdminAuth(req, res, next) {
  cleanupExpiredTokens();
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : (req.headers['x-admin-token'] || '');

  const meta = token ? activeTokens.get(token) : null;
  if (!meta) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized access. Admin authentication required.'
    });
  }

  if (Date.now() - meta.createdAt > SESSION_TTL_MS) {
    activeTokens.delete(token);
    return res.status(401).json({
      success: false,
      error: 'Session expired. Please sign in again.'
    });
  }

  req.admin = { username: meta.username };
  next();
}

/**
 * Revokes an admin session token
 */
function logoutToken(token) {
  if (token) activeTokens.delete(token);
}

module.exports = {
  authenticateAdmin,
  requireAdminAuth,
  logoutToken
};
