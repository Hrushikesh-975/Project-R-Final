<<<<<<< HEAD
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
=======

const crypto = require('crypto');

const activeTokens = new Set();

// Admin credentials must be configured in Azure environment variables
const ADMIN_USER = process.env.ADMIN_USERNAME;
const ADMIN_PASS = process.env.ADMIN_PASSWORD;

/**
 * Validates admin credentials and generates a secure token
 */
function authenticateAdmin(username, password) {
  // Ensure environment variables are configured
  if (!ADMIN_USER || !ADMIN_PASS) {
    console.error('Admin credentials are not configured.');
    return null;
  }

  // Validate credentials
  if (username === ADMIN_USER && password === ADMIN_PASS) {
    // Generate a cryptographically secure random token
    const token = crypto.randomBytes(32).toString('hex');

    activeTokens.add(token);

    return token;
  }

  return null;
}

/**
 * Middleware protecting admin routes
 */
function requireAdminAuth(req, res, next) {
  const authHeader = req.headers['authorization'];

  const token =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.split(' ')[1]
      : req.headers['x-admin-token'];
>>>>>>> a228f571dfcea0bf75d89e6ea2d780358138a9f7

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

<<<<<<< HEAD
=======
/**
 * Revokes an admin session token
 */
>>>>>>> a228f571dfcea0bf75d89e6ea2d780358138a9f7
function logoutToken(token) {
  if (token) activeTokens.delete(token);
}

module.exports = {
  authenticateAdmin,
  requireAdminAuth,
  logoutToken
};
