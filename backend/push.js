/*
 * Browser/phone push notifications for the admin panel.
 *
 * Uses the standard Web Push protocol (VAPID). VAPID keys are generated once
 * and stored in the SQLite database (or supplied through environment
 * variables), so no third-party notification account is required.
 */

const webpush = require('web-push');
const db = require('./database');

let readyPromise = null;

function env(key) {
  const value = process.env[key];
  return typeof value === 'string' ? value.trim() : '';
}

async function getStoredConfigValue(key) {
  const row = await db.getAsync('SELECT value FROM app_config WHERE key = ?', [key]);
  return row?.value || '';
}

async function storeConfigValue(key, value) {
  await db.runAsync(
    'INSERT INTO app_config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ' +
    'ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP',
    [key, value]
  );
}

async function initPush() {
  await db.ready;

  let publicKey = env('VAPID_PUBLIC_KEY');
  let privateKey = env('VAPID_PRIVATE_KEY');
  const subject = env('VAPID_SUBJECT') || `mailto:${env('ADMIN_EMAIL') || 'ajaranisargresort@gmail.com'}`;

  if (!publicKey || !privateKey) {
    publicKey = await getStoredConfigValue('vapid_public_key');
    privateKey = await getStoredConfigValue('vapid_private_key');
  }

  if (!publicKey || !privateKey) {
    const generated = webpush.generateVAPIDKeys();
    publicKey = generated.publicKey;
    privateKey = generated.privateKey;
    await storeConfigValue('vapid_public_key', publicKey);
    await storeConfigValue('vapid_private_key', privateKey);
    console.log('[push] Generated new VAPID keys for phone notifications.');
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  return { publicKey, privateKey, subject };
}

function ensurePushReady() {
  if (!readyPromise) {
    readyPromise = initPush().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

async function getPushStatus() {
  try {
    const config = await ensurePushReady();
    const row = await db.getAsync('SELECT COUNT(*) AS cnt FROM push_subscriptions');
    const subscriberCount = Number(row?.cnt || 0);
    return {
      available: true,
      configured: subscriberCount > 0,
      subscriberCount,
      publicKey: config.publicKey
    };
  } catch (err) {
    console.error('[push] Unable to initialize push notifications:', err.message || err);
    return { available: false, configured: false, subscriberCount: 0, publicKey: null };
  }
}

async function subscribeAdminPush(subscription, userAgent = '') {
  await db.ready;
  const endpoint = String(subscription?.endpoint || '').trim();
  const p256dh = String(subscription?.keys?.p256dh || '').trim();
  const auth = String(subscription?.keys?.auth || '').trim();

  if (!/^https?:\/\//i.test(endpoint) || endpoint.length > 2000) {
    throw new Error('Invalid push subscription endpoint.');
  }
  if (!p256dh || !auth || p256dh.length > 500 || auth.length > 500) {
    throw new Error('Invalid push subscription keys.');
  }

  // Keep one row per browser/device endpoint.
  await db.runAsync('DELETE FROM push_subscriptions WHERE endpoint = ?', [endpoint]);
  await db.runAsync(
    'INSERT INTO push_subscriptions (endpoint, p256dh, auth, user_agent) VALUES (?, ?, ?, ?)',
    [endpoint, p256dh, auth, String(userAgent || '').slice(0, 300)]
  );

  const row = await db.getAsync('SELECT COUNT(*) AS cnt FROM push_subscriptions');
  return { subscriberCount: Number(row?.cnt || 0) };
}

async function unsubscribeAdminPush(endpoint) {
  await db.ready;
  const clean = String(endpoint || '').trim();
  if (!clean) throw new Error('Subscription endpoint is required.');
  await db.runAsync('DELETE FROM push_subscriptions WHERE endpoint = ?', [clean]);
  const row = await db.getAsync('SELECT COUNT(*) AS cnt FROM push_subscriptions');
  return { subscriberCount: Number(row?.cnt || 0) };
}

async function sendPushToAdmins(title, body, url = '/admin') {
  try {
    await ensurePushReady();
  } catch (err) {
    return { channel: 'push', ok: false, skipped: false, error: `Push service unavailable (${err.message || err})` };
  }

  const subscriptions = await db.allAsync('SELECT endpoint, p256dh, auth FROM push_subscriptions ORDER BY id ASC');
  if (!subscriptions.length) {
    return { channel: 'push', ok: false, skipped: true, reason: 'No devices are subscribed to phone alerts yet.' };
  }

  const cleanTitle = String(title || 'New resort enquiry').replace(/\s+/g, ' ').trim().slice(0, 120) || 'New resort enquiry';
  const cleanBody = String(body || '').replace(/\s+/g, ' ').trim().slice(0, 360);
  const payload = JSON.stringify({
    title: cleanTitle,
    body: cleanBody,
    url,
    timestamp: Date.now()
  });

  let sent = 0;
  let failed = 0;
  const errors = [];

  for (const row of subscriptions) {
    try {
      await webpush.sendNotification(
        { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
        payload,
        { TTL: 86400, urgency: 'high', timeout: 10000 }
      );
      sent += 1;
    } catch (err) {
      failed += 1;
      const statusCode = err.statusCode || err.status;
      if (statusCode === 403 || statusCode === 404 || statusCode === 410) {
        // Subscription expired, unsubscribed, or VAPID key mismatch; clean it up.
        await db.runAsync('DELETE FROM push_subscriptions WHERE endpoint = ?', [row.endpoint]).catch(() => {});
      } else {
        errors.push(`${statusCode ? `${statusCode} ` : ''}${err.message || String(err)}`);
      }
    }
  }

  if (sent === 0) {
    return {
      channel: 'push',
      ok: false,
      error: errors.join('; ') || 'All push subscriptions have expired. Enable notifications again on the device.'
    };
  }

  return { channel: 'push', ok: true, sent, failed, error: errors.length ? errors.join('; ') : undefined };
}

module.exports = {
  ensurePushReady,
  getPushStatus,
  subscribeAdminPush,
  unsubscribeAdminPush,
  sendPushToAdmins
};
