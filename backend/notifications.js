/*
 * Admin notification service.
 *
 * Sends instant alerts whenever a customer submits a new enquiry.
 * Supported channels (each is optional and enabled only when its env vars are set):
 *   - Email via SMTP (e.g. Gmail with an App Password)
 *   - Phone push via Telegram Bot
 *   - Phone push via ntfy (free push app, no account needed)
 */

const EMAIL_REPLY_TO_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function env(key) {
  const value = process.env[key];
  return typeof value === 'string' ? value.trim() : '';
}

function isTrue(value) {
  return /^(1|true|yes|on)$/i.test(String(value || '').trim());
}

function getAdminNotifyEmail() {
  return env('ADMIN_NOTIFY_EMAIL') || env('SMTP_TO') || env('ADMIN_EMAIL') || 'ajaranisargresort@gmail.com';
}

function formatIST(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).format(date) + ' IST';
  } catch {
    return date.toISOString();
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isEmailChannelConfigured() {
  const host = env('SMTP_HOST');
  const user = env('SMTP_USER');
  const pass = env('SMTP_PASS');
  return Boolean(host && user && pass);
}

function isTelegramConfigured() {
  return Boolean(env('TELEGRAM_BOT_TOKEN') && env('TELEGRAM_CHAT_ID'));
}

function isNtfyConfigured() {
  return Boolean(env('NTFY_TOPIC'));
}

function getChannelStatus() {
  return {
    email: {
      configured: isEmailChannelConfigured(),
      provider: isEmailChannelConfigured() ? env('SMTP_HOST') : null,
      to: isEmailChannelConfigured() ? getAdminNotifyEmail() : null
    },
    telegram: {
      configured: isTelegramConfigured()
    },
    ntfy: {
      configured: isNtfyConfigured(),
      server: isNtfyConfigured() ? (env('NTFY_SERVER') || 'https://ntfy.sh').replace(/\/$/, '') : null
    }
  };
}

async function getNotificationStatus() {
  const channels = getChannelStatus();
  let pushStatus = { available: false, configured: false, subscriberCount: 0, publicKey: null };
  try {
    // eslint-disable-next-line global-require
    pushStatus = await require('./push').getPushStatus();
  } catch (err) {
    console.error('[notify] Unable to read push status:', err.message || err);
  }
  channels.push = pushStatus;
  return {
    channels,
    anyConfigured: channels.email.configured || channels.telegram.configured || channels.ntfy.configured || channels.push.subscriberCount > 0
  };
}

function buildMessage(kindLabel, entries, meta = {}) {
  const rows = entries.filter((row) => row && row[0] && row[1] !== undefined && row[1] !== null && String(row[1]).trim() !== '');
  const receivedAt = formatIST();
  const subject = `${kindLabel}${meta.reference ? ` - ${meta.reference}` : ''}${meta.name ? ` (${meta.name})` : ''}`;

  const textLines = [
    kindLabel,
    '----------------------------------------',
    ...rows.map(([label, value]) => `${label}: ${String(value).replace(/\r?\n/g, '\n  ')}`),
    `Received: ${receivedAt}`
  ];
  const text = textLines.join('\n');

  const htmlRows = rows
    .map(([label, value]) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #ece7dd;font-weight:600;color:#173D2B;white-space:nowrap;vertical-align:top;">${escapeHtml(label)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #ece7dd;color:#2b2b2b;white-space:pre-wrap;">${escapeHtml(String(value))}</td>
      </tr>`)
    .join('');

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:620px;margin:0 auto;">
      <div style="background:#173D2B;color:#fff;padding:18px 22px;border-radius:12px 12px 0 0;">
        <div style="font-size:12px;letter-spacing:1.5px;opacity:.8;text-transform:uppercase;">Ajara Nisarga Resort</div>
        <div style="font-size:20px;font-weight:700;margin-top:4px;">${escapeHtml(kindLabel)}</div>
      </div>
      <div style="border:1px solid #ece7dd;border-top:none;border-radius:0 0 12px 12px;padding:18px 22px;background:#fff;">
        <table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.55;">
          ${htmlRows}
        </table>
        <p style="margin:16px 0 0;font-size:12px;color:#888;">Received: ${escapeHtml(receivedAt)}</p>
        <p style="margin:8px 0 0;font-size:12px;color:#888;">This is an automated notification. Please contact the customer directly using the details above.</p>
      </div>
    </div>`;

  return { subject, text, html };
}

async function sendEmail(message, replyTo) {
  if (!isEmailChannelConfigured()) {
    return { channel: 'email', ok: false, skipped: true, reason: 'SMTP is not configured.' };
  }

  let nodemailer;
  try {
    // Lazy require so the app still starts if nodemailer is unavailable in some environment.
    // eslint-disable-next-line global-require
    nodemailer = require('nodemailer');
  } catch (err) {
    return { channel: 'email', ok: false, error: `nodemailer is not installed (${err.message})` };
  }

  const host = env('SMTP_HOST');
  const port = Number(env('SMTP_PORT')) || 587;
  const secure = env('SMTP_SECURE') ? isTrue(env('SMTP_SECURE')) : port === 465;
  const user = env('SMTP_USER');
  const pass = env('SMTP_PASS');
  const to = getAdminNotifyEmail();
  const from = env('SMTP_FROM') || `"Ajara Nisarga Resort" <${user}>`;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });

  const mail = {
    from,
    to,
    subject: message.subject,
    text: message.text,
    html: message.html
  };
  if (replyTo && EMAIL_REPLY_TO_REGEX.test(String(replyTo).trim())) {
    mail.replyTo = String(replyTo).trim();
  }

  await transporter.sendMail(mail);
  return { channel: 'email', ok: true, to };
}

function splitText(text, maxLength = 3900) {
  const chunks = [];
  let remaining = String(text || '');
  while (remaining.length > maxLength) {
    let splitAt = remaining.lastIndexOf('\n', maxLength);
    if (splitAt < maxLength * 0.5) splitAt = maxLength;
    chunks.push(remaining.slice(0, splitAt));
    remaining = remaining.slice(splitAt).trimStart();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function sendTelegram(message) {
  if (!isTelegramConfigured()) {
    return { channel: 'telegram', ok: false, skipped: true, reason: 'Telegram is not configured.' };
  }

  const token = env('TELEGRAM_BOT_TOKEN');
  const chatId = env('TELEGRAM_CHAT_ID');
  const chunks = splitText(message.text);
  for (const chunk of chunks) {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: chunk,
        disable_web_page_preview: true
      }),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`Telegram API responded ${response.status}${body ? `: ${body.slice(0, 200)}` : ''}`);
    }
  }
  return { channel: 'telegram', ok: true };
}

async function sendNtfy(message) {
  if (!isNtfyConfigured()) {
    return { channel: 'ntfy', ok: false, skipped: true, reason: 'ntfy is not configured.' };
  }

  const topic = env('NTFY_TOPIC');
  const server = (env('NTFY_SERVER') || 'https://ntfy.sh').replace(/\/$/, '');
  const token = env('NTFY_TOKEN');
  const headers = {
    'Content-Type': 'text/plain; charset=utf-8',
    Title: String(message.subject || 'New Resort Enquiry').replace(/[^\x20-\x7E]/g, '').slice(0, 120) || 'New Resort Enquiry',
    Priority: env('NTFY_PRIORITY') || 'high',
    Tags: 'bell'
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${server}/${encodeURIComponent(topic)}`, {
    method: 'POST',
    headers,
    body: message.text,
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`ntfy responded ${response.status}${body ? `: ${body.slice(0, 200)}` : ''}`);
  }
  return { channel: 'ntfy', ok: true };
}

async function sendWebPush(message) {
  // eslint-disable-next-line global-require
  const push = require('./push');
  const result = await push.sendPushToAdmins(message.subject, message.text, '/admin');
  if (result.skipped) return { channel: 'push', ok: false, skipped: true, reason: result.reason };
  if (!result.ok) throw new Error(result.error || 'Push delivery failed.');
  return { channel: 'push', ok: true, sent: result.sent };
}

async function runChannel(channel, sender, message, replyTo) {
  try {
    const result = await sender(message, replyTo);
    if (result.ok) {
      console.log(`[notify] ${channel} notification sent.`);
    } else if (!result.skipped) {
      console.error(`[notify] ${channel} skipped/failed: ${result.error || result.reason || 'unknown reason'}`);
    }
    return result;
  } catch (err) {
    console.error(`[notify] ${channel} notification failed: ${err.message || err}`);
    return { channel, ok: false, error: err.message || String(err) };
  }
}

/**
 * Send an admin notification for a new customer enquiry to every configured channel.
 * Never throws, so form submissions are never broken by notification failures.
 */
async function notifyNewInquiry(kindLabel, entries, meta = {}) {
  try {
    const message = buildMessage(kindLabel, entries, meta);
    const results = await Promise.all([
      runChannel('email', (msg, replyTo) => sendEmail(msg, replyTo), message, meta.replyTo),
      runChannel('telegram', (msg) => sendTelegram(msg), message),
      runChannel('ntfy', (msg) => sendNtfy(msg), message),
      runChannel('push', (msg) => sendWebPush(msg), message)
    ]);
    if (results.every((r) => r.skipped)) {
      console.warn('[notify] No notification channel is configured. Enable phone notifications in Admin > Settings, or configure SMTP_*/NTFY_TOPIC/TELEGRAM_* environment variables.');
    }
    return results;
  } catch (err) {
    console.error('[notify] Unexpected notification error:', err.message || err);
    return [];
  }
}

async function sendTestNotification() {
  const status = await getNotificationStatus();
  if (!status.anyConfigured) {
    return {
      ok: false,
      results: [],
      error: 'No notification channel is configured yet. Enable phone notifications on a device, or add SMTP/ntfy/Telegram settings on the server.'
    };
  }

  const message = buildMessage(
    'Test Notification',
    [
      ['Message', 'This is a test alert from Ajara Nisarga Resort website admin notifications.'],
      ['Status', 'If you can see this, new customer enquiries will also notify you here.']
    ],
    { reference: 'TEST' }
  );

  const results = await Promise.all([
    runChannel('email', (msg) => sendEmail(msg), message),
    runChannel('telegram', (msg) => sendTelegram(msg), message),
    runChannel('ntfy', (msg) => sendNtfy(msg), message),
    runChannel('push', (msg) => sendWebPush(msg), message)
  ]);
  const attempted = results.filter((r) => !r.skipped);
  const ok = attempted.some((r) => r.ok);
  const allOk = attempted.length > 0 && attempted.every((r) => r.ok);
  return { ok, allOk, results };
}

module.exports = {
  notifyNewInquiry,
  getNotificationStatus,
  sendTestNotification,
  formatIST
};
