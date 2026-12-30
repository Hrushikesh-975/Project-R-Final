try {
  process.loadEnvFile();
} catch {
  // .env file optional
}

const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const db = require('./database');
const { authenticateAdmin, requireAdminAuth, logoutToken, changeAdminPassword } = require('./authMiddleware');
const { notifyNewInquiry, getNotificationStatus, sendTestNotification } = require('./notifications');
const { saveEmailConfig } = require('./emailConfig');
const push = require('./push');

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';

if (NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// CORS
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    if (NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Admin-Token'],
  credentials: false,
  maxAge: 86400
};

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
app.use(cors(corsOptions));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

app.use((req, res, next) => {
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});

app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
  });
  next();
});

const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests. Please try again later.' }
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many login attempts. Please try again later.' }
});

// ==========================================
// HELPERS (IST, VALIDATION, PRICING, CONFLICTS)
// ==========================================
function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function getCurrentMonthIST() {
  return getTodayIST().slice(0, 7);
}

function generateBookingReference(prefix = 'ANR-S') {
  const randomDigits = Math.floor(10000 + Math.random() * 90000);
  return `${prefix}${randomDigits}`;
}

function normalizePhone(phone) {
  if (!phone) return '';
  let digits = String(phone).replace(/\D/g, '');
  if (digits.length === 10) digits = '91' + digits;
  return digits;
}

function isValidIndianPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return /^[6-9]\d{9}$/.test(digits) || /^91[6-9]\d{9}$/.test(digits);
}

function isValidEmail(email) {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
}

function parseDateOnly(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str || '')) return null;
  const d = new Date(str + 'T00:00:00Z');
  return Number.isNaN(d.getTime()) ? null : d;
}

function enumerateDates(startStr, endStrExclusive) {
  const dates = [];
  const start = parseDateOnly(startStr);
  const end = parseDateOnly(endStrExclusive);
  if (!start || !end) return dates;
  const cur = new Date(start.getTime());
  let guard = 0;
  while (cur < end && guard < 120) {
    dates.push(cur.toISOString().split('T')[0]);
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard++;
  }
  return dates;
}

function calculateStayAmount(room, checkInStr, checkOutStr) {
  if (!room) return 0;
  const base = Number(room.price) || 0;
  const weekend = Number(room.weekend_price) > 0 ? Number(room.weekend_price) : base;
  const nights = enumerateDates(checkInStr, checkOutStr);
  if (nights.length === 0) return base;
  return nights.reduce((sum, dateStr) => {
    const day = new Date(dateStr + 'T00:00:00Z').getUTCDay(); // 0=Sun, 5=Fri, 6=Sat
    return sum + (day === 0 || day === 6 ? weekend : base);
  }, 0);
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `room-${Date.now()}`;
}

const VALID_BOOKING_STATUSES = ['pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled'];
const LEGACY_STATUS_MAP = {
  new: 'pending',
  contacted: 'pending',
  completed: 'checked_out'
};
const VALID_EVENT_STATUSES = ['new', 'pending', 'contacted', 'confirmed', 'checked_in', 'checked_out', 'completed', 'cancelled'];
const VALID_PAYMENT_STATUSES = ['unpaid', 'partially_paid', 'paid', 'advance_paid'];
const VALID_PAYMENT_METHODS = ['cash', 'upi', 'bank_transfer'];
const VALID_ENQUIRY_STATUSES = ['new', 'contacted', 'resolved'];

function normalizeStayStatus(status) {
  if (!status) return 'pending';
  const s = String(status).toLowerCase();
  if (VALID_BOOKING_STATUSES.includes(s)) return s;
  return LEGACY_STATUS_MAP[s] || 'pending';
}

function normalizePaymentStatus(status, total = 0, advance = 0) {
  if (status === 'advance_paid') return 'partially_paid';
  if (['unpaid', 'partially_paid', 'paid'].includes(status)) return status;
  if (advance <= 0) return 'unpaid';
  if (total > 0 && advance >= total) return 'paid';
  return 'partially_paid';
}

function getRoomCapacity(room) {
  const count = parseInt(room?.total_rooms, 10);
  return Number.isFinite(count) && count > 0 ? count : 1;
}

async function getRoomOccupancy(roomName, checkIn, checkOut, totalRooms, excludeBookingId = null) {
  const params = [roomName, checkOut, checkIn];
  let sql = `
    SELECT id, booking_reference, name, check_in, check_out, date, status
    FROM stay_bookings
    WHERE LOWER(room_name) = LOWER(?)
      AND status IN ('confirmed', 'checked_in')
      AND COALESCE(NULLIF(check_in, ''), date) < ?
      AND COALESCE(NULLIF(check_out, ''), NULLIF(check_in, ''), date) > ?
  `;
  if (excludeBookingId) {
    sql += ' AND id != ?';
    params.push(excludeBookingId);
  }

  const overlapping = await db.allAsync(sql, params);
  const dates = enumerateDates(checkIn, checkOut);
  let maxOccupied = 0;
  let fullDate = null;
  let conflict = null;

  for (const day of dates) {
    const active = overlapping.filter((b) => {
      const bIn = b.check_in || b.date || '';
      const bOut = b.check_out || bIn;
      return bIn <= day && day < bOut;
    });
    if (active.length > maxOccupied) maxOccupied = active.length;
    if (active.length >= totalRooms && !conflict) {
      fullDate = day;
      conflict = active[0];
    }
  }

  return {
    maxOccupied,
    remaining: Math.max(0, totalRooms - maxOccupied),
    fullDate,
    conflict
  };
}

async function checkRoomConflict({ roomName, checkIn, checkOut, excludeBookingId = null }) {
  if (!roomName || roomName === 'General Stay' || roomName === 'General Stay Enquiry') {
    return null;
  }

  const room = await db.getAsync('SELECT * FROM rooms WHERE LOWER(name) = LOWER(?) LIMIT 1', [roomName]);
  if (room && room.is_active === 0) {
    return { reason: 'disabled', message: `${room.name} is currently disabled for bookings.` };
  }

  if (room) {
    const blockedRows = await db.allAsync(
      'SELECT block_date, reason FROM room_blocks WHERE room_id = ? AND block_date >= ? AND block_date < ? ORDER BY block_date ASC',
      [room.id, checkIn, checkOut]
    );
    if (blockedRows.length > 0) {
      return {
        reason: 'blocked',
        message: `${room.name} is blocked on ${blockedRows[0].block_date} (${blockedRows[0].reason || 'Unavailable'}).`
      };
    }
  }

  const totalRooms = getRoomCapacity(room);
  const stats = await getRoomOccupancy(room.name || roomName, checkIn, checkOut, totalRooms, excludeBookingId);
  if (stats.remaining <= 0) {
    const conflict = stats.conflict || {};
    const ref = conflict.booking_reference || `ANR-S${conflict.id || ''}`;
    const message = totalRooms === 1
      ? `${room.name || roomName} is already booked (${ref}: ${conflict.check_in} to ${conflict.check_out}).`
      : `All ${totalRooms} rooms in ${room.name || roomName} are booked on ${stats.fullDate}.`;
    return {
      reason: 'double_booking',
      conflict,
      totalRooms,
      bookedCount: stats.maxOccupied,
      remaining: 0,
      fullDate: stats.fullDate,
      message
    };
  }

  return null;
}

async function insertWithUniqueRef(table, columns, values, refIndex, prefix) {
  const maxAttempts = 5;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    values[refIndex] = generateBookingReference(prefix);
    const placeholders = columns.map(() => '?').join(', ');
    const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`;
    try {
      const result = await db.runAsync(sql, values);
      return { id: result.lastID, bookingReference: values[refIndex] };
    } catch (err) {
      if (err.message && err.message.includes('UNIQUE') && attempt < maxAttempts) {
        continue;
      }
      throw err;
    }
  }
  throw new Error('Unable to generate unique booking reference.');
}

async function recalculateBookingPayment(bookingType, bookingId) {
  const table = bookingType === 'event' ? 'event_bookings' : 'stay_bookings';
  const booking = await db.getAsync(`SELECT id, quoted_amount FROM ${table} WHERE id = ?`, [bookingId]);
  if (!booking) return null;

  const row = await db.getAsync(
    'SELECT COALESCE(SUM(amount), 0) AS total_paid FROM payments WHERE booking_type = ? AND booking_id = ?',
    [bookingType, bookingId]
  );
  const advancePaid = Number(row?.total_paid) || 0;
  const totalAmount = Number(booking.quoted_amount) || 0;
  let paymentStatus = 'unpaid';
  if (advancePaid > 0) {
    paymentStatus = totalAmount > 0 && advancePaid >= totalAmount ? 'paid' : 'partially_paid';
  }

  await db.runAsync(
    `UPDATE ${table} SET advance_paid = ?, payment_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [advancePaid, paymentStatus, bookingId]
  );

  return { advancePaid, paymentStatus };
}

function parseImageDataUrl(dataUrl) {
  const match = String(dataUrl || '').match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) return null;

  // Validate magic bytes
  const isJpeg = mimeType === 'image/jpeg' && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = mimeType === 'image/png' && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isWebp = mimeType === 'image/webp' && buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP';
  if (!isJpeg && !isPng && !isWebp) return null;

  return { mimeType, buffer };
}

async function getAllSiteContent() {
  const rows = await db.allAsync('SELECT section_key, content_json FROM site_content');
  const map = { ...db.DEFAULT_SITE_CONTENT };
  for (const r of rows) {
    try {
      map[r.section_key] = { ...(map[r.section_key] || {}), ...JSON.parse(r.content_json) };
    } catch {
      // keep default
    }
  }
  return map;
}

function formatRoomRow(r) {
  let facilities = [];
  try {
    facilities = JSON.parse(r.facilities_json || '[]');
  } catch {
    facilities = [];
  }
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    subtitle: r.subtitle || '',
    description: r.description || '',
    price: Number(r.price) || 0,
    weekend_price: Number(r.weekend_price) || 0,
    currency: r.currency || '₹',
    priceUnit: r.price_unit || '/ night',
    capacity: r.capacity || '2 Guests',
    maxGuests: Number(r.max_guests) || 2,
    total_rooms: getRoomCapacity(r),
    totalRooms: getRoomCapacity(r),
    amenities: Array.isArray(facilities) ? facilities : [],
    image: r.image_url || '',
    is_active: r.is_active !== 0,
    sort_order: Number(r.sort_order) || 0
  };
}

// ==========================================
// HEALTH & PUBLIC MEDIA
// ==========================================
app.get('/api/health', async (req, res) => {
  await db.ready;
  res.json({
    status: 'ok',
    resort: 'Ajara Nisarga Resort',
    service: 'Booking Engine API',
    environment: NODE_ENV,
    port: PORT,
    istDate: getTodayIST(),
    timestamp: new Date().toISOString()
  });
});

app.get('/api/media/:id', async (req, res) => {
  try {
    await db.ready;
    const row = await db.getAsync('SELECT mime_type, data FROM uploaded_media WHERE id = ?', [req.params.id]);
    if (!row) {
      return res.status(404).json({ success: false, error: 'Image not found.' });
    }
    res.setHeader('Content-Type', row.mime_type);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(row.data);
  } catch (err) {
    console.error('Media serve error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to load image.' });
  }
});

// ==========================================
// PUBLIC WEBSITE SYNC & AVAILABILITY
// ==========================================
app.get('/api/public/site-data', async (req, res) => {
  try {
    await db.ready;
    const content = await getAllSiteContent();
    const roomRows = await db.allAsync('SELECT * FROM rooms WHERE is_active = 1 ORDER BY sort_order ASC, id ASC');
    const offerRows = await db.allAsync('SELECT * FROM special_offers WHERE is_active = 1 ORDER BY id DESC');
    const galleryRows = await db.allAsync('SELECT * FROM gallery_images WHERE is_active = 1 ORDER BY sort_order ASC, id ASC');
    const reviewRows = await db.allAsync('SELECT id, author, city, rating, review_text, created_at FROM guest_reviews WHERE is_approved = 1 ORDER BY id DESC');

    res.json({
      settings: content.settings,
      home: content.home,
      about: content.about,
      rooms: roomRows.map(formatRoomRow),
      offers: offerRows,
      gallery: galleryRows.map((g) => ({
        id: g.id,
        src: g.image_url,
        alt: g.title,
        category: g.category || 'Resort'
      })),
      reviews: reviewRows.map((rv) => ({
        id: rv.id,
        author: rv.author,
        city: rv.city || '',
        rating: Number(rv.rating) || 5,
        text: rv.review_text,
        created_at: rv.created_at
      }))
    });
  } catch (err) {
    console.error('Public site-data error:', err.message);
    res.status(500).json({ success: false, error: 'Unable to load resort data.' });
  }
});

app.get('/api/public/availability', async (req, res) => {
  try {
    await db.ready;
    const checkIn = String(req.query.checkIn || '').trim();
    const checkOut = String(req.query.checkOut || '').trim();
    if (!parseDateOnly(checkIn) || !parseDateOnly(checkOut) || checkOut <= checkIn) {
      return res.status(400).json({ success: false, error: 'Valid checkIn and checkOut dates required.' });
    }

    const rooms = await db.allAsync('SELECT * FROM rooms WHERE is_active = 1 ORDER BY sort_order ASC, id ASC');
    const results = [];
    for (const r of rooms) {
      const totalRooms = getRoomCapacity(r);
      const conflict = await checkRoomConflict({ roomName: r.name, checkIn, checkOut });
      let roomsLeft = 0;
      if (!conflict) {
        const stats = await getRoomOccupancy(r.name, checkIn, checkOut, totalRooms);
        roomsLeft = stats.remaining;
      }
      results.push({
        id: r.id,
        name: r.name,
        available: !conflict,
        reason: conflict ? conflict.message : null,
        totalRooms,
        roomsLeft,
        estimatedTotal: calculateStayAmount(r, checkIn, checkOut)
      });
    }
    res.json({ checkIn, checkOut, rooms: results });
  } catch (err) {
    console.error('Availability check error:', err.message);
    res.status(500).json({ success: false, error: 'Unable to check availability.' });
  }
});

// ==========================================
// ADMIN AUTHENTICATION
// ==========================================
app.post('/api/admin/login', loginLimiter, async (req, res) => {
  try {
    await db.ready;
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Username/email and password are required.' });
    }

    const adminCount = await db.getAsync('SELECT COUNT(*) AS cnt FROM admin_users');
    if (NODE_ENV === 'production' && (!adminCount || adminCount.cnt === 0) && !process.env.ADMIN_PASSWORD_HASH) {
      return res.status(503).json({
        success: false,
        error: 'Admin authentication is not configured for production. Set ADMIN_PASSWORD_HASH.'
      });
    }

    const result = await authenticateAdmin(String(username), String(password));
    if (!result) {
      return res.status(401).json({ success: false, error: 'Invalid username/email or password.' });
    }

    return res.json({
      success: true,
      message: 'Admin authentication successful.',
      token: result.token,
      admin: result.admin
    });
  } catch (err) {
    console.error('Login error:', err.message);
    return res.status(500).json({ success: false, error: 'Authentication failed. Please try again.' });
  }
});

app.get('/api/admin/me', requireAdminAuth, (req, res) => {
  res.json({ success: true, admin: req.admin });
});

app.post('/api/admin/logout', requireAdminAuth, async (req, res) => {
  await logoutToken(req.adminToken);
  res.json({ success: true, message: 'Logged out successfully.' });
});

app.post('/api/admin/change-password', requireAdminAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, error: 'Current and new passwords are required.' });
    }
    await changeAdminPassword(req.admin.id, String(currentPassword), String(newPassword), req.adminToken);
    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    res.status(err.status || 500).json({ success: false, error: err.message || 'Failed to change password.' });
  }
});

// ==========================================
// PUBLIC STAY BOOKINGS, EVENT BOOKINGS & ENQUIRIES
// ==========================================
app.post('/api/book-stay', bookingLimiter, async (req, res) => {
  try {
    await db.ready;
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim();
    const checkInStr = body.checkIn || body.date;
    const checkOutStr = body.checkOut || body.date;
    const guests = String(body.guests || '2').trim();
    const roomName = String(body.roomName || 'General Stay').trim();
    const message = String(body.message || '').trim();

    if (!name || name.length < 2 || name.length > 120) {
      return res.status(400).json({ success: false, error: 'A valid full name is required.' });
    }
    if (!isValidIndianPhone(phone)) {
      return res.status(400).json({ success: false, error: 'Please provide a valid Indian mobile/WhatsApp number.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
    }

    const checkIn = parseDateOnly(checkInStr);
    const checkOut = parseDateOnly(checkOutStr);
    if (!checkIn || !checkOut) {
      return res.status(400).json({ success: false, error: 'Valid check-in and check-out dates are required.' });
    }
    if (checkInStr < getTodayIST()) {
      return res.status(400).json({ success: false, error: 'Check-in date cannot be in the past.' });
    }
    if (checkOut <= checkIn) {
      return res.status(400).json({ success: false, error: 'Check-out date must be after check-in date.' });
    }

    const guestsNum = parseInt(guests, 10);
    if (Number.isNaN(guestsNum) || guestsNum < 1 || guestsNum > 50) {
      return res.status(400).json({ success: false, error: 'Please provide a valid number of guests.' });
    }

    const conflict = await checkRoomConflict({ roomName, checkIn: checkInStr, checkOut: checkOutStr });
    if (conflict) {
      return res.status(409).json({
        success: false,
        error: `${conflict.message} Please select different dates or another cottage.`
      });
    }

    const room = await db.getAsync('SELECT * FROM rooms WHERE LOWER(name) = LOWER(?) LIMIT 1', [roomName]);
    const estimatedTotal = calculateStayAmount(room, checkInStr, checkOutStr);
    const normalizedPhone = normalizePhone(phone);

    const columns = [
      'booking_reference', 'name', 'phone', 'email', 'check_in', 'check_out',
      'date', 'guests', 'room_name', 'message', 'status', 'quoted_amount', 'payment_status', 'source'
    ];
    const values = [
      '', name, normalizedPhone, email, checkInStr, checkOutStr,
      checkInStr, String(guestsNum), room ? room.name : (roomName || 'General Stay'),
      message.slice(0, 1000), 'pending', estimatedTotal, 'unpaid', 'website'
    ];

    const created = await insertWithUniqueRef('stay_bookings', columns, values, 0, 'ANR-S');

    notifyNewInquiry('New Stay Enquiry', [
      ['Reference', created.bookingReference],
      ['Name', name],
      ['Phone / WhatsApp', `+${normalizedPhone}`],
      ['Email', email],
      ['Check-in', checkInStr],
      ['Check-out', checkOutStr],
      ['Accommodation', room ? room.name : (roomName || 'General Stay')],
      ['Guests', String(guestsNum)],
      ['Estimated total', `INR ${Number(estimatedTotal || 0).toLocaleString('en-IN')}`],
      ['Special request', message]
    ], { reference: created.bookingReference, name, replyTo: email });

    res.status(201).json({
      success: true,
      id: created.id,
      bookingReference: created.bookingReference,
      estimatedTotal,
      message: 'Stay booking enquiry received successfully. Our team will confirm availability with you shortly.'
    });
  } catch (err) {
    console.error('Book stay error:', err.message);
    res.status(500).json({ success: false, error: 'Unable to save enquiry. Please try again later.' });
  }
});

app.post('/api/book-event', bookingLimiter, async (req, res) => {
  try {
    await db.ready;
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim();
    const eventType = String(body.eventType || '').trim();
    const eventDateStr = body.date;
    const expectedGuests = String(body.expectedGuests || '').trim();
    const accommodationReq = String(body.accommodationReq || 'no').trim();
    const foodReq = String(body.foodReq || 'yes').trim();
    const decorationReq = String(body.decorationReq || 'no').trim();
    const message = String(body.message || '').trim();

    if (!name || name.length < 2 || name.length > 120) {
      return res.status(400).json({ success: false, error: 'A valid name is required.' });
    }
    if (!isValidIndianPhone(phone)) {
      return res.status(400).json({ success: false, error: 'Please provide a valid Indian mobile/WhatsApp number.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
    }
    if (!eventType) {
      return res.status(400).json({ success: false, error: 'Event type is required.' });
    }
    if (!parseDateOnly(eventDateStr)) {
      return res.status(400).json({ success: false, error: 'A valid event date is required.' });
    }
    if (eventDateStr < getTodayIST()) {
      return res.status(400).json({ success: false, error: 'Event date cannot be in the past.' });
    }

    const normalizedPhone = normalizePhone(phone);
    const columns = [
      'booking_reference', 'name', 'phone', 'email', 'event_type', 'event_date',
      'expected_guests', 'accommodation_req', 'food_req', 'decoration_req', 'message', 'status'
    ];
    const values = [
      '', name, normalizedPhone, email, eventType, eventDateStr,
      expectedGuests, accommodationReq, foodReq, decorationReq, message.slice(0, 1000), 'new'
    ];

    const created = await insertWithUniqueRef('event_bookings', columns, values, 0, 'ANR-E');

    notifyNewInquiry('New Event Enquiry', [
      ['Reference', created.bookingReference],
      ['Name', name],
      ['Phone / WhatsApp', `+${normalizedPhone}`],
      ['Email', email],
      ['Event type', eventType],
      ['Preferred date', eventDateStr],
      ['Expected guests', expectedGuests],
      ['Accommodation required', accommodationReq],
      ['Food / catering', foodReq],
      ['Decoration', decorationReq],
      ['Notes', message]
    ], { reference: created.bookingReference, name, replyTo: email });

    res.status(201).json({
      success: true,
      id: created.id,
      bookingReference: created.bookingReference,
      message: 'Event enquiry received successfully. Our team will contact you to discuss details and availability.'
    });
  } catch (err) {
    console.error('Book event error:', err.message);
    res.status(500).json({ success: false, error: 'Unable to save event enquiry. Please try again later.' });
  }
});

app.post('/api/enquiries', bookingLimiter, async (req, res) => {
  try {
    await db.ready;
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim();
    const subject = String(body.subject || 'General Enquiry').trim().slice(0, 120);
    const message = String(body.message || '').trim().slice(0, 1000);
    const preferredDate = String(body.preferredDate || '').trim();
    const roomName = String(body.roomName || '').trim();
    const guests = String(body.guests || '2').trim();

    if (!name || name.length < 2 || name.length > 120) {
      return res.status(400).json({ success: false, error: 'A valid name is required.' });
    }
    if (!isValidIndianPhone(phone)) {
      return res.status(400).json({ success: false, error: 'Please provide a valid Indian mobile/WhatsApp number.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
    }
    if (!message || message.length < 3) {
      return res.status(400).json({ success: false, error: 'Please write your enquiry message.' });
    }

    const result = await db.runAsync(
      `INSERT INTO enquiries (name, phone, email, subject, message, preferred_date, room_name, guests, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new')`,
      [name, normalizePhone(phone), email, subject, message, preferredDate, roomName, guests]
    );

    notifyNewInquiry('New General Enquiry', [
      ['Enquiry number', `#${result.lastID}`],
      ['Name', name],
      ['Phone / WhatsApp', `+${normalizePhone(phone)}`],
      ['Email', email],
      ['Topic', subject],
      ['Preferred date', preferredDate],
      ['Accommodation', roomName],
      ['Guests', guests],
      ['Message', message]
    ], { reference: `#${result.lastID}`, name, replyTo: email });

    res.status(201).json({
      success: true,
      id: result.lastID,
      message: 'Enquiry submitted successfully. Our team will reach out shortly.'
    });
  } catch (err) {
    console.error('Enquiry error:', err.message);
    res.status(500).json({ success: false, error: 'Unable to submit enquiry.' });
  }
});

app.post('/api/reviews', bookingLimiter, async (req, res) => {
  try {
    await db.ready;
    const body = req.body || {};
    const author = String(body.author || body.name || '').trim();
    const city = String(body.city || '').trim().slice(0, 80);
    const rating = parseInt(body.rating, 10);
    const text = String(body.text || body.review || '').trim();

    if (!author || author.length < 2 || author.length > 80) {
      return res.status(400).json({ success: false, error: 'Please enter your name (2–80 characters).' });
    }
    if (Number.isNaN(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, error: 'Please select a star rating from 1 to 5.' });
    }
    if (!text || text.length < 10 || text.length > 600) {
      return res.status(400).json({ success: false, error: 'Please write a review between 10 and 600 characters.' });
    }

    const result = await db.runAsync(
      'INSERT INTO guest_reviews (author, city, rating, review_text, is_approved) VALUES (?, ?, ?, ?, 0)',
      [author, city, rating, text]
    );

    res.status(201).json({
      success: true,
      id: result.lastID,
      message: 'Thank you! Your review has been submitted and will appear on the website after admin approval.'
    });
  } catch (err) {
    console.error('Submit review error:', err.message);
    res.status(500).json({ success: false, error: 'Unable to submit review. Please try again.' });
  }
});

// ==========================================
// ADMIN DASHBOARD SUMMARY
// ==========================================
app.get('/api/admin/dashboard', requireAdminAuth, async (req, res) => {
  try {
    const today = getTodayIST();
    const monthPrefix = getCurrentMonthIST();

    const stayRows = await db.allAsync('SELECT * FROM stay_bookings ORDER BY id DESC');
    const eventRows = await db.allAsync('SELECT * FROM event_bookings ORDER BY id DESC');
    const enquiryRows = await db.allAsync('SELECT * FROM enquiries ORDER BY id DESC');
    const roomRows = await db.allAsync('SELECT * FROM rooms WHERE is_active = 1');
    const blockRows = await db.allAsync('SELECT * FROM room_blocks WHERE block_date = ?', [today]);
    const paymentRows = await db.allAsync('SELECT * FROM payments ORDER BY id DESC');
    const pendingReviewRow = await db.getAsync('SELECT COUNT(*) AS cnt FROM guest_reviews WHERE is_approved = 0');

    const normalizedStays = stayRows.map((b) => ({
      ...b,
      status: normalizeStayStatus(b.status),
      payment_status: normalizePaymentStatus(b.payment_status, b.quoted_amount, b.advance_paid)
    }));

    const totalBookings = normalizedStays.length;
    const pendingBookings = normalizedStays.filter((b) => b.status === 'pending').length;
    const confirmedBookings = normalizedStays.filter((b) => b.status === 'confirmed').length;
    const checkedInBookings = normalizedStays.filter((b) => b.status === 'checked_in').length;
    const todayCheckIns = normalizedStays.filter((b) => (b.check_in || b.date) === today && b.status !== 'cancelled').length;
    const todayCheckOuts = normalizedStays.filter((b) => b.check_out === today && b.status !== 'cancelled').length;

    const occupiedRoomNames = new Set(
      normalizedStays
        .filter((b) => ['confirmed', 'checked_in'].includes(b.status) && (b.check_in || b.date) <= today && today < (b.check_out || b.check_in || b.date))
        .map((b) => String(b.room_name || '').toLowerCase())
    );
    const blockedRoomIds = new Set(blockRows.map((bl) => bl.room_id));
    let occupiedRooms = 0;
    let availableRooms = 0;
    for (const r of roomRows) {
      if (occupiedRoomNames.has(r.name.toLowerCase()) || blockedRoomIds.has(r.id)) occupiedRooms++;
      else availableRooms++;
    }

    const monthlyPayments = paymentRows
      .filter((p) => String(p.payment_date || '').startsWith(monthPrefix))
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const monthlyQuoted = normalizedStays
      .filter((b) => ['confirmed', 'checked_in', 'checked_out'].includes(b.status) && String(b.check_in || b.date || '').startsWith(monthPrefix))
      .reduce((sum, b) => sum + (Number(b.quoted_amount) || 0), 0);

    res.json({
      today,
      month: monthPrefix,
      totalBookings,
      pendingBookings,
      confirmedBookings,
      checkedInBookings,
      todayCheckIns,
      todayCheckOuts,
      totalRooms: roomRows.length,
      availableRooms,
      occupiedRooms,
      monthlyRevenue: monthlyPayments > 0 ? monthlyPayments : monthlyQuoted,
      monthlyCollected: monthlyPayments,
      monthlyQuoted,
      totalEnquiries: enquiryRows.length + eventRows.length,
      newEnquiries: enquiryRows.filter((e) => e.status === 'new').length + eventRows.filter((ev) => ev.status === 'new').length,
      pendingReviews: Number(pendingReviewRow?.cnt) || 0,
      recentBookings: normalizedStays.slice(0, 6),
      recentEnquiries: enquiryRows.slice(0, 5)
    });
  } catch (err) {
    console.error('Dashboard error:', err.message);
    res.status(500).json({ success: false, error: 'Unable to load dashboard summary.' });
  }
});

// ==========================================
// ADMIN STAY & EVENT BOOKINGS (CRUD + DOUBLE BOOKING CHECK)
// ==========================================
app.get('/api/stay-bookings', requireAdminAuth, async (req, res) => {
  try {
    const rows = await db.allAsync('SELECT * FROM stay_bookings ORDER BY id DESC');
    res.json(rows.map((b) => ({
      ...b,
      status: normalizeStayStatus(b.status),
      payment_status: normalizePaymentStatus(b.payment_status, b.quoted_amount, b.advance_paid)
    })));
  } catch (err) {
    console.error('Stay bookings list error:', err.message);
    res.status(500).json({ success: false, error: 'Unable to retrieve stay bookings.' });
  }
});

app.post('/api/admin/stay-bookings', requireAdminAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim();
    const checkInStr = body.checkIn || body.date;
    const checkOutStr = body.checkOut || body.date;
    const guests = String(body.guests || '2').trim();
    const roomName = String(body.roomName || 'Garden View Cottage').trim();
    const message = String(body.message || '').trim();
    const adminNotes = String(body.adminNotes || '').trim();
    const status = normalizeStayStatus(body.status || 'confirmed');
    const source = String(body.source || 'phone').trim();

    if (!name || name.length < 2 || name.length > 120) {
      return res.status(400).json({ success: false, error: 'A valid guest name is required.' });
    }
    if (!isValidIndianPhone(phone)) {
      return res.status(400).json({ success: false, error: 'Please provide a valid Indian mobile/WhatsApp number.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
    }
    if (!parseDateOnly(checkInStr) || !parseDateOnly(checkOutStr) || checkOutStr <= checkInStr) {
      return res.status(400).json({ success: false, error: 'Check-out date must be after check-in date.' });
    }

    if (['pending', 'confirmed', 'checked_in'].includes(status)) {
      const conflict = await checkRoomConflict({ roomName, checkIn: checkInStr, checkOut: checkOutStr });
      if (conflict) {
        return res.status(409).json({ success: false, error: conflict.message });
      }
    }

    const room = await db.getAsync('SELECT * FROM rooms WHERE LOWER(name) = LOWER(?) LIMIT 1', [roomName]);
    const autoTotal = calculateStayAmount(room, checkInStr, checkOutStr);
    const quotedAmount = body.quotedAmount !== undefined && body.quotedAmount !== '' ? Math.max(0, Math.round(Number(body.quotedAmount) || 0)) : autoTotal;
    const advancePaid = Math.max(0, Math.round(Number(body.advancePaid) || 0));
    const paymentStatus = normalizePaymentStatus(body.paymentStatus, quotedAmount, advancePaid);

    const columns = [
      'booking_reference', 'name', 'phone', 'email', 'check_in', 'check_out',
      'date', 'guests', 'room_name', 'message', 'status', 'admin_notes',
      'quoted_amount', 'advance_paid', 'payment_status', 'source'
    ];
    const values = [
      '', name, normalizePhone(phone), email, checkInStr, checkOutStr,
      checkInStr, guests, room ? room.name : roomName, message.slice(0, 1000), status,
      adminNotes.slice(0, 2000), quotedAmount, advancePaid, paymentStatus, source
    ];

    const created = await insertWithUniqueRef('stay_bookings', columns, values, 0, 'ANR-S');

    if (advancePaid > 0) {
      await db.runAsync(
        `INSERT INTO payments (booking_type, booking_id, booking_reference, guest_name, amount, payment_method, reference_note, payment_date, recorded_by)
         VALUES ('stay', ?, ?, ?, ?, ?, 'Initial advance', ?, ?)`,
        [created.id, created.bookingReference, name, advancePaid, VALID_PAYMENT_METHODS.includes(body.paymentMethod) ? body.paymentMethod : 'cash', getTodayIST(), req.admin.username]
      );
    }

    res.status(201).json({
      success: true,
      id: created.id,
      bookingReference: created.bookingReference,
      message: 'Booking created successfully.'
    });
  } catch (err) {
    console.error('Admin create stay error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to create booking.' });
  }
});

app.patch('/api/stay-bookings/:id/status', requireAdminAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const nextStatus = normalizeStayStatus(req.body?.status);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, error: 'Invalid booking ID.' });
    }
    if (!VALID_BOOKING_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ success: false, error: 'Invalid status provided.' });
    }

    const existing = await db.getAsync('SELECT * FROM stay_bookings WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Booking not found.' });
    }

    if (['confirmed', 'checked_in'].includes(nextStatus)) {
      const conflict = await checkRoomConflict({
        roomName: existing.room_name,
        checkIn: existing.check_in || existing.date,
        checkOut: existing.check_out,
        excludeBookingId: id
      });
      if (conflict) {
        return res.status(409).json({ success: false, error: conflict.message });
      }
    }

    await db.runAsync('UPDATE stay_bookings SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [nextStatus, id]);
    res.json({ success: true, status: nextStatus, message: 'Status updated successfully.' });
  } catch (err) {
    console.error('Update stay status error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to update status.' });
  }
});

app.patch('/api/stay-bookings/:id', requireAdminAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, error: 'Invalid booking ID.' });
    }
    const existing = await db.getAsync('SELECT * FROM stay_bookings WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Booking not found.' });
    }

    const body = req.body || {};
    const nextStatus = body.status !== undefined ? normalizeStayStatus(body.status) : normalizeStayStatus(existing.status);
    const nextRoom = body.room_name !== undefined && String(body.room_name).trim() ? String(body.room_name).trim() : existing.room_name;
    const nextCheckIn = body.check_in !== undefined ? body.check_in : (existing.check_in || existing.date);
    const nextCheckOut = body.check_out !== undefined ? body.check_out : existing.check_out;

    if (!parseDateOnly(nextCheckIn) || !parseDateOnly(nextCheckOut) || nextCheckOut <= nextCheckIn) {
      return res.status(400).json({ success: false, error: 'Check-out date must be after check-in date.' });
    }

    if (['confirmed', 'checked_in'].includes(nextStatus)) {
      const conflict = await checkRoomConflict({
        roomName: nextRoom,
        checkIn: nextCheckIn,
        checkOut: nextCheckOut,
        excludeBookingId: id
      });
      if (conflict) {
        return res.status(409).json({ success: false, error: conflict.message });
      }
    }

    const updates = [];
    const params = [];

    if (body.name !== undefined && String(body.name).trim()) {
      updates.push('name = ?');
      params.push(String(body.name).trim().slice(0, 120));
    }
    if (body.phone !== undefined) {
      if (!isValidIndianPhone(body.phone)) return res.status(400).json({ success: false, error: 'Invalid phone number.' });
      updates.push('phone = ?');
      params.push(normalizePhone(body.phone));
    }
    if (body.email !== undefined) {
      if (!isValidEmail(body.email)) return res.status(400).json({ success: false, error: 'Invalid email address.' });
      updates.push('email = ?');
      params.push(String(body.email || '').trim());
    }
    if (body.status !== undefined) {
      updates.push('status = ?');
      params.push(nextStatus);
    }
    if (body.admin_notes !== undefined) {
      updates.push('admin_notes = ?');
      params.push(String(body.admin_notes || '').slice(0, 2000));
    }
    if (body.message !== undefined) {
      updates.push('message = ?');
      params.push(String(body.message || '').slice(0, 1000));
    }
    if (body.quoted_amount !== undefined) {
      const amt = Math.max(0, Math.round(Number(body.quoted_amount) || 0));
      updates.push('quoted_amount = ?');
      params.push(amt);
    }
    if (body.advance_paid !== undefined) {
      const adv = Math.max(0, Math.round(Number(body.advance_paid) || 0));
      updates.push('advance_paid = ?');
      params.push(adv);
    }
    if (body.payment_status !== undefined || body.quoted_amount !== undefined || body.advance_paid !== undefined) {
      const finalTotal = body.quoted_amount !== undefined ? Math.max(0, Math.round(Number(body.quoted_amount) || 0)) : existing.quoted_amount;
      const finalAdv = body.advance_paid !== undefined ? Math.max(0, Math.round(Number(body.advance_paid) || 0)) : existing.advance_paid;
      const pStatus = normalizePaymentStatus(body.payment_status, finalTotal, finalAdv);
      updates.push('payment_status = ?');
      params.push(pStatus);
    }
    if (body.check_in !== undefined) {
      updates.push('check_in = ?', 'date = ?');
      params.push(nextCheckIn, nextCheckIn);
    }
    if (body.check_out !== undefined) {
      updates.push('check_out = ?');
      params.push(nextCheckOut);
    }
    if (body.room_name !== undefined && String(body.room_name).trim()) {
      updates.push('room_name = ?');
      params.push(nextRoom.slice(0, 120));
    }
    if (body.guests !== undefined && String(body.guests).trim()) {
      updates.push('guests = ?');
      params.push(String(body.guests).trim().slice(0, 20));
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, error: 'No valid fields to update.' });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);

    await db.runAsync(`UPDATE stay_bookings SET ${updates.join(', ')} WHERE id = ?`, params);
    res.json({ success: true, message: 'Stay booking updated successfully.' });
  } catch (err) {
    console.error('Patch stay booking error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to update stay booking.' });
  }
});

app.delete('/api/stay-bookings/:id', requireAdminAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, error: 'Invalid booking ID.' });
    }
    await db.runAsync("DELETE FROM payments WHERE booking_type = 'stay' AND booking_id = ?", [id]);
    const result = await db.runAsync('DELETE FROM stay_bookings WHERE id = ?', [id]);
    if (result.changes === 0) {
      return res.status(404).json({ success: false, error: 'Booking not found.' });
    }
    res.json({ success: true, message: 'Stay booking deleted successfully.' });
  } catch (err) {
    console.error('Delete stay error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to delete stay booking.' });
  }
});

// Event Bookings (for existing event enquiries)
app.get('/api/event-bookings', requireAdminAuth, async (req, res) => {
  try {
    const rows = await db.allAsync('SELECT * FROM event_bookings ORDER BY id DESC');
    res.json(rows.map((ev) => ({
      ...ev,
      payment_status: normalizePaymentStatus(ev.payment_status, ev.quoted_amount, ev.advance_paid)
    })));
  } catch (err) {
    res.status(500).json({ success: false, error: 'Unable to retrieve event bookings.' });
  }
});

app.patch('/api/event-bookings/:id/status', requireAdminAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { status } = req.body || {};
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ success: false, error: 'Invalid booking ID.' });
  if (!VALID_EVENT_STATUSES.includes(status)) return res.status(400).json({ success: false, error: 'Invalid status provided.' });
  const result = await db.runAsync('UPDATE event_bookings SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [status, id]);
  if (result.changes === 0) return res.status(404).json({ success: false, error: 'Event booking not found.' });
  res.json({ success: true, message: 'Event status updated.' });
});

app.patch('/api/event-bookings/:id', requireAdminAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ success: false, error: 'Invalid booking ID.' });
    const existing = await db.getAsync('SELECT * FROM event_bookings WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ success: false, error: 'Event booking not found.' });

    const body = req.body || {};
    const updates = [];
    const params = [];

    if (body.status !== undefined) {
      if (!VALID_EVENT_STATUSES.includes(body.status)) return res.status(400).json({ success: false, error: 'Invalid status.' });
      updates.push('status = ?');
      params.push(body.status);
    }
    if (body.admin_notes !== undefined) {
      updates.push('admin_notes = ?');
      params.push(String(body.admin_notes || '').slice(0, 2000));
    }
    if (body.quoted_amount !== undefined) {
      updates.push('quoted_amount = ?');
      params.push(Math.max(0, Math.round(Number(body.quoted_amount) || 0)));
    }
    if (body.advance_paid !== undefined) {
      updates.push('advance_paid = ?');
      params.push(Math.max(0, Math.round(Number(body.advance_paid) || 0)));
    }
    if (body.payment_status !== undefined || body.quoted_amount !== undefined || body.advance_paid !== undefined) {
      const total = body.quoted_amount !== undefined ? Math.max(0, Math.round(Number(body.quoted_amount) || 0)) : existing.quoted_amount;
      const adv = body.advance_paid !== undefined ? Math.max(0, Math.round(Number(body.advance_paid) || 0)) : existing.advance_paid;
      updates.push('payment_status = ?');
      params.push(normalizePaymentStatus(body.payment_status, total, adv));
    }
    if (body.event_date !== undefined && parseDateOnly(body.event_date)) {
      updates.push('event_date = ?');
      params.push(body.event_date);
    }
    if (body.event_type !== undefined && String(body.event_type).trim()) {
      updates.push('event_type = ?');
      params.push(String(body.event_type).trim().slice(0, 120));
    }
    if (body.expected_guests !== undefined) {
      updates.push('expected_guests = ?');
      params.push(String(body.expected_guests || '').trim().slice(0, 50));
    }

    if (updates.length === 0) return res.status(400).json({ success: false, error: 'No valid fields to update.' });
    updates.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);

    await db.runAsync(`UPDATE event_bookings SET ${updates.join(', ')} WHERE id = ?`, params);
    res.json({ success: true, message: 'Event booking updated.' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update event booking.' });
  }
});

app.delete('/api/event-bookings/:id', requireAdminAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ success: false, error: 'Invalid booking ID.' });
  await db.runAsync("DELETE FROM payments WHERE booking_type = 'event' AND booking_id = ?", [id]);
  const result = await db.runAsync('DELETE FROM event_bookings WHERE id = ?', [id]);
  if (result.changes === 0) return res.status(404).json({ success: false, error: 'Event booking not found.' });
  res.json({ success: true, message: 'Event booking deleted.' });
});

// ==========================================
// ADMIN ROOMS, PRICING & SPECIAL OFFERS
// ==========================================
app.get('/api/admin/rooms', requireAdminAuth, async (req, res) => {
  const rows = await db.allAsync('SELECT * FROM rooms ORDER BY sort_order ASC, id ASC');
  res.json(rows.map(formatRoomRow));
});

app.post('/api/admin/rooms', requireAdminAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    if (!name || name.length < 2) {
      return res.status(400).json({ success: false, error: 'Room name is required.' });
    }
    const price = Math.max(0, Math.round(Number(body.price) || 0));
    const weekendPrice = Math.max(0, Math.round(Number(body.weekend_price) || 0));
    const maxGuests = Math.max(1, parseInt(body.maxGuests || 2, 10));
    const totalRoomsRaw = body.total_rooms !== undefined ? body.total_rooms : body.totalRooms;
    const totalRooms = Math.max(1, Math.min(100, parseInt(totalRoomsRaw, 10) || 2));
    const capacity = String(body.capacity || `${maxGuests} Guests`).trim();
    const facilities = Array.isArray(body.amenities)
      ? body.amenities.map((s) => String(s).trim()).filter(Boolean)
      : String(body.amenities || '').split(',').map((s) => s.trim()).filter(Boolean);

    let slug = slugify(name);
    const dup = await db.getAsync('SELECT id FROM rooms WHERE slug = ?', [slug]);
    if (dup) slug = `${slug}-${Date.now().toString().slice(-4)}`;

    const maxSort = await db.getAsync('SELECT COALESCE(MAX(sort_order), 0) AS m FROM rooms');
    const result = await db.runAsync(
      `INSERT INTO rooms (slug, name, subtitle, description, price, weekend_price, capacity, max_guests, total_rooms, facilities_json, image_url, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        slug,
        name,
        String(body.subtitle || '').trim(),
        String(body.description || '').trim(),
        price,
        weekendPrice,
        capacity,
        maxGuests,
        totalRooms,
        JSON.stringify(facilities),
        String(body.image || '').trim(),
        body.is_active === false ? 0 : 1,
        (maxSort?.m || 0) + 1
      ]
    );
    const row = await db.getAsync('SELECT * FROM rooms WHERE id = ?', [result.lastID]);
    res.status(201).json({ success: true, room: formatRoomRow(row), message: 'Room added successfully.' });
  } catch (err) {
    console.error('Create room error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to create room.' });
  }
});

app.patch('/api/admin/rooms/:id', requireAdminAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await db.getAsync('SELECT * FROM rooms WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ success: false, error: 'Room not found.' });

    const body = req.body || {};
    const nextName = body.name !== undefined && String(body.name).trim() ? String(body.name).trim() : existing.name;
    const nextSubtitle = body.subtitle !== undefined ? String(body.subtitle).trim() : existing.subtitle;
    const nextDesc = body.description !== undefined ? String(body.description).trim() : existing.description;
    const nextPrice = body.price !== undefined ? Math.max(0, Math.round(Number(body.price) || 0)) : existing.price;
    const nextWeekend = body.weekend_price !== undefined ? Math.max(0, Math.round(Number(body.weekend_price) || 0)) : existing.weekend_price;
    const nextMaxGuests = body.maxGuests !== undefined ? Math.max(1, parseInt(body.maxGuests, 10) || 2) : existing.max_guests;
    const totalRoomsRaw = body.total_rooms !== undefined ? body.total_rooms : body.totalRooms;
    const nextTotalRooms = totalRoomsRaw !== undefined
      ? Math.max(1, Math.min(100, parseInt(totalRoomsRaw, 10) || 1))
      : getRoomCapacity(existing);
    const nextCapacity = body.capacity !== undefined ? String(body.capacity).trim() : existing.capacity;
    const nextImage = body.image !== undefined ? String(body.image).trim() : existing.image_url;
    const nextActive = body.is_active !== undefined ? (body.is_active ? 1 : 0) : existing.is_active;

    let nextFacilities = existing.facilities_json;
    if (body.amenities !== undefined) {
      const arr = Array.isArray(body.amenities)
        ? body.amenities.map((s) => String(s).trim()).filter(Boolean)
        : String(body.amenities || '').split(',').map((s) => s.trim()).filter(Boolean);
      nextFacilities = JSON.stringify(arr);
    }

    await db.runAsync(
      `UPDATE rooms SET name = ?, subtitle = ?, description = ?, price = ?, weekend_price = ?, capacity = ?, max_guests = ?, total_rooms = ?, facilities_json = ?, image_url = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [nextName, nextSubtitle, nextDesc, nextPrice, nextWeekend, nextCapacity, nextMaxGuests, nextTotalRooms, nextFacilities, nextImage, nextActive, id]
    );

    // Keep room name synced on room_blocks if renamed
    if (nextName !== existing.name) {
      await db.runAsync('UPDATE room_blocks SET room_name = ? WHERE room_id = ?', [nextName, id]);
    }

    const updated = await db.getAsync('SELECT * FROM rooms WHERE id = ?', [id]);
    res.json({ success: true, room: formatRoomRow(updated), message: 'Room updated successfully.' });
  } catch (err) {
    console.error('Update room error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to update room.' });
  }
});

app.delete('/api/admin/rooms/:id', requireAdminAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await db.getAsync('SELECT * FROM rooms WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ success: false, error: 'Room not found.' });

    const activeBooking = await db.getAsync(
      "SELECT id FROM stay_bookings WHERE LOWER(room_name) = LOWER(?) AND status IN ('confirmed', 'checked_in') LIMIT 1",
      [existing.name]
    );
    if (activeBooking) {
      return res.status(409).json({
        success: false,
        error: 'Cannot delete a room that has active Confirmed or Checked In bookings. Disable it instead.'
      });
    }

    await db.runAsync('DELETE FROM room_blocks WHERE room_id = ?', [id]);
    await db.runAsync('DELETE FROM rooms WHERE id = ?', [id]);
    res.json({ success: true, message: 'Room deleted successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete room.' });
  }
});

// Special Offers & Packages
app.get('/api/admin/offers', requireAdminAuth, async (req, res) => {
  const rows = await db.allAsync('SELECT * FROM special_offers ORDER BY id DESC');
  res.json(rows);
});

app.post('/api/admin/offers', requireAdminAuth, async (req, res) => {
  const body = req.body || {};
  const title = String(body.title || '').trim();
  if (!title) return res.status(400).json({ success: false, error: 'Offer title is required.' });
  const result = await db.runAsync(
    'INSERT INTO special_offers (title, description, discount_text, valid_until, code, is_active) VALUES (?, ?, ?, ?, ?, ?)',
    [
      title,
      String(body.description || '').trim(),
      String(body.discount_text || '').trim(),
      String(body.valid_until || '').trim(),
      String(body.code || '').trim().toUpperCase(),
      body.is_active === false ? 0 : 1
    ]
  );
  const row = await db.getAsync('SELECT * FROM special_offers WHERE id = ?', [result.lastID]);
  res.status(201).json({ success: true, offer: row, message: 'Offer created.' });
});

app.patch('/api/admin/offers/:id', requireAdminAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const existing = await db.getAsync('SELECT * FROM special_offers WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ success: false, error: 'Offer not found.' });
  const body = req.body || {};
  await db.runAsync(
    'UPDATE special_offers SET title = ?, description = ?, discount_text = ?, valid_until = ?, code = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [
      body.title !== undefined ? String(body.title).trim() : existing.title,
      body.description !== undefined ? String(body.description).trim() : existing.description,
      body.discount_text !== undefined ? String(body.discount_text).trim() : existing.discount_text,
      body.valid_until !== undefined ? String(body.valid_until).trim() : existing.valid_until,
      body.code !== undefined ? String(body.code).trim().toUpperCase() : existing.code,
      body.is_active !== undefined ? (body.is_active ? 1 : 0) : existing.is_active,
      id
    ]
  );
  const updated = await db.getAsync('SELECT * FROM special_offers WHERE id = ?', [id]);
  res.json({ success: true, offer: updated, message: 'Offer updated.' });
});

app.delete('/api/admin/offers/:id', requireAdminAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const resDel = await db.runAsync('DELETE FROM special_offers WHERE id = ?', [id]);
  if (resDel.changes === 0) return res.status(404).json({ success: false, error: 'Offer not found.' });
  res.json({ success: true, message: 'Offer deleted.' });
});

// ==========================================
// ADMIN AVAILABILITY CALENDAR & BLOCKS
// ==========================================
app.get('/api/admin/calendar', requireAdminAuth, async (req, res) => {
  try {
    const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : getCurrentMonthIST();
    const monthStart = `${month}-01`;
    const [yr, mo] = month.split('-').map(Number);
    const nextMonthDate = new Date(Date.UTC(yr, mo, 1));
    const monthEndExclusive = nextMonthDate.toISOString().split('T')[0];

    const rooms = await db.allAsync('SELECT * FROM rooms ORDER BY sort_order ASC, id ASC');
    const bookings = await db.allAsync(
      `SELECT * FROM stay_bookings
       WHERE status != 'cancelled'
         AND check_in < ?
         AND check_out > ?
       ORDER BY check_in ASC`,
      [monthEndExclusive, monthStart]
    );
    const blocks = await db.allAsync(
      'SELECT * FROM room_blocks WHERE block_date >= ? AND block_date < ? ORDER BY block_date ASC',
      [monthStart, monthEndExclusive]
    );

    res.json({
      month,
      today: getTodayIST(),
      rooms: rooms.map(formatRoomRow),
      bookings: bookings.map((b) => ({
        ...b,
        status: normalizeStayStatus(b.status),
        payment_status: normalizePaymentStatus(b.payment_status, b.quoted_amount, b.advance_paid)
      })),
      blocks
    });
  } catch (err) {
    console.error('Calendar error:', err.message);
    res.status(500).json({ success: false, error: 'Unable to load calendar.' });
  }
});

app.post('/api/admin/room-blocks', requireAdminAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const roomId = parseInt(body.roomId, 10);
    const startDate = String(body.startDate || body.date || '').trim();
    const endDate = String(body.endDate || startDate).trim();
    const reason = String(body.reason || 'Maintenance / Blocked by admin').trim().slice(0, 200);

    const room = await db.getAsync('SELECT * FROM rooms WHERE id = ?', [roomId]);
    if (!room) return res.status(404).json({ success: false, error: 'Room not found.' });
    if (!parseDateOnly(startDate) || !parseDateOnly(endDate) || endDate < startDate) {
      return res.status(400).json({ success: false, error: 'Valid start and end dates are required.' });
    }

    // Build inclusive date range
    const endExclusive = new Date(parseDateOnly(endDate).getTime() + 86400000).toISOString().split('T')[0];
    const dates = enumerateDates(startDate, endExclusive);

    for (const d of dates) {
      const nextDay = new Date(parseDateOnly(d).getTime() + 86400000).toISOString().split('T')[0];
      const existingConfirmed = await db.getAsync(
        `SELECT booking_reference, name FROM stay_bookings
         WHERE LOWER(room_name) = LOWER(?) AND status IN ('confirmed', 'checked_in')
           AND check_in < ? AND check_out > ? LIMIT 1`,
        [room.name, nextDay, d]
      );
      if (existingConfirmed) {
        return res.status(409).json({
          success: false,
          error: `Cannot block ${room.name} on ${d}: active booking ${existingConfirmed.booking_reference} (${existingConfirmed.name}) exists.`
        });
      }
    }

    for (const d of dates) {
      await db.runAsync(
        'INSERT OR REPLACE INTO room_blocks (room_id, room_name, block_date, reason) VALUES (?, ?, ?, ?)',
        [room.id, room.name, d, reason]
      );
    }

    res.status(201).json({ success: true, blockedDates: dates, message: `${room.name} blocked for ${dates.length} day(s).` });
  } catch (err) {
    console.error('Block room error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to block room.' });
  }
});

app.delete('/api/admin/room-blocks', requireAdminAuth, async (req, res) => {
  const roomId = parseInt(req.query.roomId, 10);
  const date = String(req.query.date || '').trim();
  if (!Number.isInteger(roomId) || !parseDateOnly(date)) {
    return res.status(400).json({ success: false, error: 'roomId and valid date query params required.' });
  }
  await db.runAsync('DELETE FROM room_blocks WHERE room_id = ? AND block_date = ?', [roomId, date]);
  res.json({ success: true, message: 'Room unblocked for selected date.' });
});

// ==========================================
// ADMIN PAYMENTS & RECEIPTS
// ==========================================
app.get('/api/admin/payments', requireAdminAuth, async (req, res) => {
  try {
    const payments = await db.allAsync('SELECT * FROM payments ORDER BY id DESC');
    const stays = await db.allAsync('SELECT * FROM stay_bookings ORDER BY id DESC');
    const normalizedStays = stays.map((b) => ({
      ...b,
      status: normalizeStayStatus(b.status),
      payment_status: normalizePaymentStatus(b.payment_status, b.quoted_amount, b.advance_paid)
    }));
    res.json({ payments, bookings: normalizedStays });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to load payments.' });
  }
});

app.post('/api/admin/payments', requireAdminAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const bookingType = body.bookingType === 'event' ? 'event' : 'stay';
    const bookingId = parseInt(body.bookingId, 10);
    const amount = Math.round(Number(body.amount) || 0);
    const method = VALID_PAYMENT_METHODS.includes(body.paymentMethod) ? body.paymentMethod : 'upi';
    const paymentDate = parseDateOnly(body.paymentDate) ? body.paymentDate : getTodayIST();
    const referenceNote = String(body.referenceNote || '').trim().slice(0, 200);

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, error: 'Please select a valid booking.' });
    }
    if (amount <= 0) {
      return res.status(400).json({ success: false, error: 'Payment amount must be greater than ₹0.' });
    }

    const table = bookingType === 'event' ? 'event_bookings' : 'stay_bookings';
    const booking = await db.getAsync(`SELECT * FROM ${table} WHERE id = ?`, [bookingId]);
    if (!booking) return res.status(404).json({ success: false, error: 'Booking not found.' });

    const ref = booking.booking_reference || (bookingType === 'event' ? `ANR-E${booking.id}` : `ANR-S${booking.id}`);
    const insertRes = await db.runAsync(
      `INSERT INTO payments (booking_type, booking_id, booking_reference, guest_name, amount, payment_method, reference_note, payment_date, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [bookingType, bookingId, ref, booking.name, amount, method, referenceNote, paymentDate, req.admin.username]
    );

    const summary = await recalculateBookingPayment(bookingType, bookingId);
    const payment = await db.getAsync('SELECT * FROM payments WHERE id = ?', [insertRes.lastID]);
    res.status(201).json({
      success: true,
      payment,
      ...summary,
      message: `Recorded ₹${amount.toLocaleString('en-IN')} payment.`
    });
  } catch (err) {
    console.error('Record payment error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to record payment.' });
  }
});

app.delete('/api/admin/payments/:id', requireAdminAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const payment = await db.getAsync('SELECT * FROM payments WHERE id = ?', [id]);
    if (!payment) return res.status(404).json({ success: false, error: 'Payment record not found.' });

    await db.runAsync('DELETE FROM payments WHERE id = ?', [id]);
    const summary = await recalculateBookingPayment(payment.booking_type, payment.booking_id);
    res.json({ success: true, ...summary, message: 'Payment record removed and balance updated.' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete payment record.' });
  }
});

// ==========================================
// ADMIN ENQUIRIES MANAGEMENT
// ==========================================
app.get('/api/admin/enquiries', requireAdminAuth, async (req, res) => {
  try {
    const enquiries = await db.allAsync('SELECT * FROM enquiries ORDER BY id DESC');
    res.json(enquiries);
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to load enquiries.' });
  }
});

app.patch('/api/admin/enquiries/:id', requireAdminAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const existing = await db.getAsync('SELECT * FROM enquiries WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ success: false, error: 'Enquiry not found.' });

  const body = req.body || {};
  const status = body.status !== undefined ? body.status : existing.status;
  if (!VALID_ENQUIRY_STATUSES.includes(status)) {
    return res.status(400).json({ success: false, error: 'Invalid enquiry status.' });
  }
  const notes = body.admin_notes !== undefined ? String(body.admin_notes || '').slice(0, 1000) : existing.admin_notes;

  await db.runAsync(
    'UPDATE enquiries SET status = ?, admin_notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [status, notes, id]
  );
  res.json({ success: true, message: 'Enquiry updated.' });
});

app.post('/api/admin/enquiries/:id/convert', requireAdminAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const enq = await db.getAsync('SELECT * FROM enquiries WHERE id = ?', [id]);
    if (!enq) return res.status(404).json({ success: false, error: 'Enquiry not found.' });

    const body = req.body || {};
    const checkIn = body.checkIn || enq.preferred_date || getTodayIST();
    const checkOut = body.checkOut || new Date(parseDateOnly(checkIn).getTime() + 86400000).toISOString().split('T')[0];
    const roomName = String(body.roomName || enq.room_name || 'Garden View Cottage').trim();
    const guests = String(body.guests || enq.guests || '2').trim();
    const status = normalizeStayStatus(body.status || 'confirmed');

    if (!parseDateOnly(checkIn) || !parseDateOnly(checkOut) || checkOut <= checkIn) {
      return res.status(400).json({ success: false, error: 'Check-out date must be after check-in date.' });
    }

    if (['confirmed', 'checked_in'].includes(status)) {
      const conflict = await checkRoomConflict({ roomName, checkIn, checkOut });
      if (conflict) {
        return res.status(409).json({ success: false, error: conflict.message });
      }
    }

    const room = await db.getAsync('SELECT * FROM rooms WHERE LOWER(name) = LOWER(?) LIMIT 1', [roomName]);
    const total = body.quotedAmount !== undefined && body.quotedAmount !== ''
      ? Math.max(0, Math.round(Number(body.quotedAmount) || 0))
      : calculateStayAmount(room, checkIn, checkOut);

    const created = await insertWithUniqueRef(
      'stay_bookings',
      ['booking_reference', 'name', 'phone', 'email', 'check_in', 'check_out', 'date', 'guests', 'room_name', 'message', 'status', 'quoted_amount', 'payment_status', 'source'],
      ['', enq.name, enq.phone, enq.email || '', checkIn, checkOut, checkIn, guests, room ? room.name : roomName, enq.message || '', status, total, 'unpaid', 'enquiry'],
      0,
      'ANR-S'
    );

    await db.runAsync(
      "UPDATE enquiries SET status = 'resolved', converted_booking_ref = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [created.bookingReference, id]
    );

    res.status(201).json({
      success: true,
      bookingReference: created.bookingReference,
      message: `Converted to booking ${created.bookingReference}.`
    });
  } catch (err) {
    console.error('Convert enquiry error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to convert enquiry.' });
  }
});

app.delete('/api/admin/enquiries/:id', requireAdminAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const resDel = await db.runAsync('DELETE FROM enquiries WHERE id = ?', [id]);
  if (resDel.changes === 0) return res.status(404).json({ success: false, error: 'Enquiry not found.' });
  res.json({ success: true, message: 'Enquiry deleted.' });
});

// ==========================================
// ADMIN WEBSITE, GALLERY, MEDIA UPLOAD & SETTINGS
// ==========================================
app.post('/api/admin/upload-image', requireAdminAuth, async (req, res) => {
  try {
    const parsed = parseImageDataUrl(req.body?.dataUrl);
    if (!parsed) {
      return res.status(400).json({
        success: false,
        error: 'Invalid image. Upload a valid JPEG, PNG, or WEBP file under 2 MB.'
      });
    }
    const id = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    await db.runAsync(
      'INSERT INTO uploaded_media (id, mime_type, size_bytes, data) VALUES (?, ?, ?, ?)',
      [id, parsed.mimeType, parsed.buffer.length, parsed.buffer]
    );
    res.status(201).json({ success: true, id, url: `/api/media/${id}` });
  } catch (err) {
    console.error('Upload image error:', err.message);
    res.status(500).json({ success: false, error: 'Image upload failed.' });
  }
});

app.get('/api/admin/site-content', requireAdminAuth, async (req, res) => {
  const content = await getAllSiteContent();
  res.json(content);
});

app.put('/api/admin/site-content/:sectionKey', requireAdminAuth, async (req, res) => {
  try {
    const sectionKey = String(req.params.sectionKey || '').trim();
    if (!['home', 'about', 'settings'].includes(sectionKey)) {
      return res.status(400).json({ success: false, error: 'Invalid content section.' });
    }
    const existing = await getAllSiteContent();
    const merged = { ...(existing[sectionKey] || {}), ...(req.body || {}) };
    await db.runAsync(
      `INSERT INTO site_content (section_key, content_json, updated_at)
       VALUES (?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(section_key) DO UPDATE SET content_json = excluded.content_json, updated_at = CURRENT_TIMESTAMP`,
      [sectionKey, JSON.stringify(merged)]
    );
    res.json({ success: true, [sectionKey]: merged, message: 'Changes published to live website.' });
  } catch (err) {
    console.error('Update site-content error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to save changes.' });
  }
});

app.get('/api/admin/gallery', requireAdminAuth, async (req, res) => {
  const rows = await db.allAsync('SELECT * FROM gallery_images ORDER BY sort_order ASC, id ASC');
  res.json(rows);
});

app.post('/api/admin/gallery', requireAdminAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    const imageUrl = String(body.image_url || '').trim();
    const category = String(body.category || 'Resort').trim();
    if (!title || !imageUrl) {
      return res.status(400).json({ success: false, error: 'Photo title and image are required.' });
    }
    const maxSort = await db.getAsync('SELECT COALESCE(MAX(sort_order), 0) AS m FROM gallery_images');
    const result = await db.runAsync(
      'INSERT INTO gallery_images (title, category, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, 1)',
      [title, category, imageUrl, (maxSort?.m || 0) + 1]
    );
    const row = await db.getAsync('SELECT * FROM gallery_images WHERE id = ?', [result.lastID]);
    res.status(201).json({ success: true, image: row, message: 'Photo added to gallery.' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to add gallery photo.' });
  }
});

app.patch('/api/admin/gallery/:id', requireAdminAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const existing = await db.getAsync('SELECT * FROM gallery_images WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ success: false, error: 'Photo not found.' });
  const body = req.body || {};
  await db.runAsync(
    'UPDATE gallery_images SET title = ?, category = ?, image_url = ?, is_active = ? WHERE id = ?',
    [
      body.title !== undefined ? String(body.title).trim() : existing.title,
      body.category !== undefined ? String(body.category).trim() : existing.category,
      body.image_url !== undefined ? String(body.image_url).trim() : existing.image_url,
      body.is_active !== undefined ? (body.is_active ? 1 : 0) : existing.is_active,
      id
    ]
  );
  const updated = await db.getAsync('SELECT * FROM gallery_images WHERE id = ?', [id]);
  res.json({ success: true, image: updated, message: 'Gallery photo updated.' });
});

app.delete('/api/admin/gallery/:id', requireAdminAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const resDel = await db.runAsync('DELETE FROM gallery_images WHERE id = ?', [id]);
  if (resDel.changes === 0) return res.status(404).json({ success: false, error: 'Photo not found.' });
  res.json({ success: true, message: 'Photo removed from gallery.' });
});

// Guest Reviews Moderation
app.get('/api/admin/reviews', requireAdminAuth, async (req, res) => {
  const rows = await db.allAsync('SELECT * FROM guest_reviews ORDER BY is_approved ASC, id DESC');
  res.json(rows);
});

app.patch('/api/admin/reviews/:id', requireAdminAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const existing = await db.getAsync('SELECT * FROM guest_reviews WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ success: false, error: 'Review not found.' });

  const body = req.body || {};
  const isApproved = body.is_approved !== undefined ? (body.is_approved ? 1 : 0) : existing.is_approved;
  const author = body.author !== undefined && String(body.author).trim() ? String(body.author).trim().slice(0, 80) : existing.author;
  const city = body.city !== undefined ? String(body.city).trim().slice(0, 80) : existing.city;
  const reviewText = body.review_text !== undefined && String(body.review_text).trim() ? String(body.review_text).trim().slice(0, 600) : existing.review_text;
  const rating = body.rating !== undefined ? Math.min(5, Math.max(1, parseInt(body.rating, 10) || 5)) : existing.rating;

  await db.runAsync(
    'UPDATE guest_reviews SET author = ?, city = ?, rating = ?, review_text = ?, is_approved = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [author, city, rating, reviewText, isApproved, id]
  );
  const updated = await db.getAsync('SELECT * FROM guest_reviews WHERE id = ?', [id]);
  res.json({
    success: true,
    review: updated,
    message: isApproved ? 'Review is now visible on the website.' : 'Review hidden from the website.'
  });
});

app.delete('/api/admin/reviews/:id', requireAdminAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const resDel = await db.runAsync('DELETE FROM guest_reviews WHERE id = ?', [id]);
  if (resDel.changes === 0) return res.status(404).json({ success: false, error: 'Review not found.' });
  res.json({ success: true, message: 'Review deleted.' });
});

// Admin notification status & test
app.get('/api/admin/notifications/status', requireAdminAuth, async (req, res) => {
  try {
    const status = await getNotificationStatus();
    res.json({ success: true, ...status });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Unable to read notification status.' });
  }
});

app.put('/api/admin/notifications/email', requireAdminAuth, async (req, res) => {
  try {
    const body = req.body || {};
    await saveEmailConfig({
      to: body.to,
      smtpUser: body.smtpUser,
      smtpPass: body.smtpPass
    });
    const status = await getNotificationStatus();
    res.json({
      success: true,
      message: 'Email notification settings saved. Send a test notification to verify delivery.',
      channels: status.channels
    });
  } catch (err) {
    res.status(err.status || 500).json({
      success: false,
      error: err.status ? err.message : 'Unable to save email notification settings.'
    });
  }
});

// Browser/phone push subscription management (admin-only)
app.post('/api/admin/push/subscribe', requireAdminAuth, async (req, res) => {
  try {
    const result = await push.subscribeAdminPush(req.body || {}, req.headers['user-agent'] || '');
    const status = await push.getPushStatus();
    res.status(201).json({ success: true, subscriberCount: result.subscriberCount, push: status });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message || 'Unable to enable phone notifications.' });
  }
});

app.post('/api/admin/push/unsubscribe', requireAdminAuth, async (req, res) => {
  try {
    const result = await push.unsubscribeAdminPush(req.body?.endpoint);
    const status = await push.getPushStatus();
    res.json({ success: true, subscriberCount: result.subscriberCount, push: status });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message || 'Unable to disable phone notifications.' });
  }
});

app.post('/api/admin/notifications/test', requireAdminAuth, async (req, res) => {
  try {
    const result = await sendTestNotification();
    const failed = (result.results || [])
      .filter((r) => !r.skipped && !r.ok)
      .map((r) => `${r.channel}: ${r.error || 'failed'}`)
      .join('; ');
    res.status(result.ok ? 200 : 400).json({
      success: result.ok,
      allOk: Boolean(result.allOk),
      error: result.ok ? undefined : (result.error || failed || 'Test notification could not be delivered. Check server logs for details.'),
      failed: failed || undefined,
      results: result.results || []
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Unable to send test notification.' });
  }
});

// 404 for API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, error: 'API route not found' });
});

// Centralized error handler
app.use((err, req, res, next) => {
  if (err && err.message === 'Not allowed by CORS') {
    return res.status(403).json({ success: false, error: 'Origin not allowed.' });
  }
  console.error('Unhandled server error:', err.message || err);
  res.status(500).json({ success: false, error: 'An unexpected server error occurred.' });
});

const server = app.listen(PORT, () => {
  console.log(`Ajara Nisarga Resort backend running on port ${PORT} (${NODE_ENV})`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use.`);
  } else {
    console.error('Server error:', err);
  }
});
