/*
 * Email notification configuration.
 *
 * Settings can be managed from Admin > Settings (stored in app_config, with the
 * SMTP password encrypted at rest) or provided through environment variables.
 * The default recipient is sindhujadhav975@gmail.com.
 */

const crypto = require('crypto');
const db = require('./database');

const DEFAULT_NOTIFY_EMAIL = 'sindhujadhav975@gmail.com';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_SMTP_HOST = 'smtp.gmail.com';
const DEFAULT_SMTP_PORT = 587;

const STORED_KEYS = [
  'notify_email',
  'smtp_host',
  'smtp_port',
  'smtp_secure',
  'smtp_user',
  'smtp_pass_enc'
];

function env(key) {
  const value = process.env[key];
  return typeof value === 'string' ? value.trim() : '';
}

function isTrue(value) {
  return /^(1|true|yes|on)$/i.test(String(value || '').trim());
}

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function getEncryptionKey() {
  const secret = env('EMAIL_CONFIG_SECRET') || env('SESSION_SECRET') || 'ajara-nisarga-email-settings';
  return crypto.createHash('sha256').update(secret).digest();
}

function encryptSecret(value) {
  const clean = String(value || '').trim();
  if (!clean) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptSecret(payload) {
  if (!payload) return '';
  try {
    const [version, ivHex, tagHex, encryptedHex] = String(payload).split(':');
    if (version !== 'v1' || !ivHex || !tagHex || !encryptedHex) return '';
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getEncryptionKey(),
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return Buffer.concat([
      decipher.update(Buffer.from(encryptedHex, 'hex')),
      decipher.final()
    ]).toString('utf8');
  } catch (err) {
    console.error('[notify] Unable to decrypt the saved SMTP password. Re-enter it in Admin > Settings.');
    return '';
  }
}

async function readStoredSettings() {
  try {
    await db.ready;
    const placeholders = STORED_KEYS.map(() => '?').join(',');
    const rows = await db.allAsync(
      `SELECT key, value FROM app_config WHERE key IN (${placeholders})`,
      STORED_KEYS
    );
    const stored = {};
    (rows || []).forEach((row) => {
      stored[row.key] = row.value || '';
    });
    return stored;
  } catch (err) {
    console.error('[notify] Unable to read email notification settings:', err.message || err);
    return {};
  }
}

async function getEmailConfig() {
  const stored = await readStoredSettings();
  const port = Number(stored.smtp_port || env('SMTP_PORT')) || DEFAULT_SMTP_PORT;
  const secureRaw = stored.smtp_secure !== undefined && stored.smtp_secure !== ''
    ? stored.smtp_secure
    : env('SMTP_SECURE');
  const secure = secureRaw ? isTrue(secureRaw) : port === 465;
  const storedPass = stored.smtp_pass_enc ? decryptSecret(stored.smtp_pass_enc) : '';
  const pass = storedPass || env('SMTP_PASS') || '';

  return {
    host: stored.smtp_host || env('SMTP_HOST') || '',
    port,
    secure,
    user: stored.smtp_user || env('SMTP_USER') || '',
    pass,
    from: env('SMTP_FROM') || '',
    to: stored.notify_email || env('ADMIN_NOTIFY_EMAIL') || env('SMTP_TO') || DEFAULT_NOTIFY_EMAIL,
    hasStoredPassword: Boolean(stored.smtp_pass_enc)
  };
}

async function saveEmailConfig(input = {}) {
  const to = String(input.to || input.notifyEmail || DEFAULT_NOTIFY_EMAIL).trim();
  const smtpUser = String(input.smtpUser || input.user || to).trim();
  const smtpHost = String(input.smtpHost || DEFAULT_SMTP_HOST).trim();
  const rawPass = String(input.smtpPass || input.pass || '').trim();
  // Gmail shows App Passwords as four groups of four characters; spaces are optional.
  const smtpPass = smtpHost.toLowerCase() === 'smtp.gmail.com' ? rawPass.replace(/\s+/g, '') : rawPass;
  const smtpPort = Number(input.smtpPort || DEFAULT_SMTP_PORT) || DEFAULT_SMTP_PORT;
  const smtpSecure = input.smtpSecure !== undefined
    ? isTrue(input.smtpSecure)
    : smtpPort === 465;

  if (!EMAIL_REGEX.test(to)) {
    throw validationError('Please enter a valid notification email address.');
  }
  if (!EMAIL_REGEX.test(smtpUser)) {
    throw validationError('Please enter a valid Gmail/SMTP email address.');
  }
  if (!smtpHost) {
    throw validationError('SMTP host is required.');
  }

  const existing = await readStoredSettings();
  const previousPass = existing.smtp_pass_enc ? decryptSecret(existing.smtp_pass_enc) : '';
  const existingEnvPass = env('SMTP_PASS');
  const previousUser = existing.smtp_user || env('SMTP_USER') || '';
  const previousHost = existing.smtp_host || env('SMTP_HOST') || '';
  const canKeepExisting = !smtpPass
    && smtpUser.toLowerCase() === previousUser.toLowerCase()
    && smtpHost.toLowerCase() === previousHost.toLowerCase()
    && Boolean(previousPass || existingEnvPass);

  if (!smtpPass && !canKeepExisting) {
    throw validationError('Please enter the Gmail App Password for this account.');
  }

  const updates = {
    notify_email: to,
    smtp_host: smtpHost,
    smtp_port: String(smtpPort),
    smtp_secure: smtpSecure ? 'true' : 'false',
    smtp_user: smtpUser
  };

  if (smtpPass) {
    updates.smtp_pass_enc = encryptSecret(smtpPass);
  }

  await db.ready;
  for (const [key, value] of Object.entries(updates)) {
    // eslint-disable-next-line no-await-in-loop
    await db.runAsync(
      'INSERT INTO app_config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ' +
      'ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP',
      [key, value]
    );
  }

  return getEmailConfig();
}

module.exports = {
  DEFAULT_NOTIFY_EMAIL,
  getEmailConfig,
  saveEmailConfig
};
