try {
  process.loadEnvFile();
} catch (e) {
  // .env file optional
}

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const db = require('./database');
const { authenticateAdmin, requireAdminAuth, logoutToken } = require('./authMiddleware');

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Trust proxy for Azure / reverse proxies (needed for correct client IP with rate limiting)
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
    // Allow requests with no origin (curl, server-to-server, health checks)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    if (NODE_ENV !== 'production' && /^http:\/\/localhost:\d+$/.test(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Admin-Token'],
  credentials: false,
  maxAge: 86400
};

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
app.use(cors(corsOptions));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

// Security headers additions
app.use((req, res, next) => {
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});

// Safe request logging (no PII)
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
  });
  next();
});

// Rate limiters
const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests. Please try again later.' }
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many login attempts. Please try again later.' }
});

// Helpers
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
  if (!email) return true; // optional
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
}

function parseDateOnly(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str || '')) return null;
  const d = new Date(str + 'T00:00:00');
  return Number.isNaN(d.getTime()) ? null : d;
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

const VALID_STATUSES = ['new', 'contacted', 'confirmed', 'cancelled', 'completed'];
const VALID_PAYMENT_STATUSES = ['unpaid', 'advance_paid', 'paid'];

function insertWithUniqueRef(table, columns, values, refIndex, prefix, res, successPayload) {
  const maxAttempts = 5;

  const tryInsert = (attempt) => {
    values[refIndex] = generateBookingReference(prefix);
    const placeholders = columns.map(() => '?').join(', ');
    const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`;

    db.run(sql, values, function (err) {
      if (err) {
        if (err.message && err.message.includes('UNIQUE') && attempt < maxAttempts) {
          return tryInsert(attempt + 1);
        }
        console.error(`Database error inserting into ${table}:`, err.message);
        return res.status(500).json({ success: false, error: 'Unable to save enquiry. Please try again later.' });
      }
      return res.status(201).json({ success: true, id: this.lastID, ...successPayload(values[refIndex]) });
    });
  };

  tryInsert(1);
}

// ==========================================
// HEALTH CHECK
// ==========================================
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    resort: 'Ajara Nisarga Resort',
    service: 'Booking Engine API',
    environment: NODE_ENV,
    port: PORT,
    timestamp: new Date().toISOString()
  });
});

// ==========================================
// ADMIN AUTHENTICATION
// ==========================================
app.post('/api/admin/login', loginLimiter, async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ success: false, error: 'Username and password are required.' });
  }

  if (NODE_ENV === 'production' && !process.env.ADMIN_PASSWORD_HASH) {
    return res.status(503).json({
      success: false,
      error: 'Admin authentication is not configured for production. Set ADMIN_PASSWORD_HASH.'
    });
  }

  try {
    const token = await authenticateAdmin(String(username), String(password));
    if (!token) {
      return res.status(401).json({ success: false, error: 'Invalid admin username or password.' });
    }

    return res.json({
      success: true,
      message: 'Admin authentication successful.',
      token,
      username: process.env.ADMIN_USERNAME || 'admin'
    });
  } catch (err) {
    console.error('Login error:', err.message);
    return res.status(500).json({ success: false, error: 'Authentication failed. Please try again.' });
  }
});

app.post('/api/admin/logout', requireAdminAuth, (req, res) => {
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : req.headers['x-admin-token'];
  logoutToken(token);
  res.json({ success: true, message: 'Logged out successfully.' });
});

// ==========================================
// STAY BOOKINGS (PUBLIC)
// ==========================================
app.post('/api/book-stay', bookingLimiter, (req, res) => {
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
  if (checkIn < startOfToday()) {
    return res.status(400).json({ success: false, error: 'Check-in date cannot be in the past.' });
  }
  if (checkOut <= checkIn) {
    return res.status(400).json({ success: false, error: 'Check-out date must be after check-in date.' });
  }

  const guestsNum = parseInt(guests, 10);
  if (Number.isNaN(guestsNum) || guestsNum < 1 || guestsNum > 50) {
    return res.status(400).json({ success: false, error: 'Please provide a valid number of guests.' });
  }

  const normalizedPhone = normalizePhone(phone);
  const columns = [
    'booking_reference', 'name', 'phone', 'email', 'check_in', 'check_out',
    'date', 'guests', 'room_name', 'message', 'status'
  ];
  const values = [
    '', name, normalizedPhone, email, checkInStr, checkOutStr,
    checkInStr, String(guestsNum), roomName || 'General Stay', message.slice(0, 1000), 'new'
  ];

  insertWithUniqueRef('stay_bookings', columns, values, 0, 'ANR-S', res, (ref) => ({
    message: 'Stay booking enquiry received successfully. Our team will confirm availability with you shortly.',
    bookingReference: ref
  }));
});

// ==========================================
// EVENT BOOKINGS (PUBLIC)
// ==========================================
app.post('/api/book-event', bookingLimiter, (req, res) => {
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
  const eventDate = parseDateOnly(eventDateStr);
  if (!eventDate) {
    return res.status(400).json({ success: false, error: 'A valid event date is required.' });
  }
  if (eventDate < startOfToday()) {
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

  insertWithUniqueRef('event_bookings', columns, values, 0, 'ANR-E', res, (ref) => ({
    message: 'Event enquiry received successfully. Our team will contact you to discuss details and availability.',
    bookingReference: ref
  }));
});

// ==========================================
// ADMIN PROTECTED ROUTES
// ==========================================
app.get('/api/stay-bookings', requireAdminAuth, (req, res) => {
  db.all('SELECT * FROM stay_bookings ORDER BY id DESC', [], (err, rows) => {
    if (err) {
      console.error('Error retrieving stay bookings:', err.message);
      return res.status(500).json({ success: false, error: 'Unable to retrieve stay bookings.' });
    }
    res.json(rows || []);
  });
});

app.patch('/api/stay-bookings/:id/status', requireAdminAuth, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { status } = req.body || {};
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid booking ID.' });
  }
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ success: false, error: 'Invalid status provided.' });
  }

  db.run(
    'UPDATE stay_bookings SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [status, id],
    function (err) {
      if (err) {
        console.error('Error updating stay booking status:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to update booking status.' });
      }
      if (this.changes === 0) {
        return res.status(404).json({ success: false, error: 'Booking not found.' });
      }
      res.json({ success: true, message: 'Status updated successfully.' });
    }
  );
});

app.patch('/api/stay-bookings/:id', requireAdminAuth, (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid booking ID.' });
  }

  const body = req.body || {};
  const updates = [];
  const params = [];

  if (body.status !== undefined) {
    if (!VALID_STATUSES.includes(body.status)) {
      return res.status(400).json({ success: false, error: 'Invalid status provided.' });
    }
    updates.push('status = ?');
    params.push(body.status);
  }
  if (body.admin_notes !== undefined) {
    updates.push('admin_notes = ?');
    params.push(String(body.admin_notes || '').slice(0, 2000));
  }
  if (body.quoted_amount !== undefined) {
    const amt = Number(body.quoted_amount);
    if (Number.isNaN(amt) || amt < 0) {
      return res.status(400).json({ success: false, error: 'Invalid quoted amount.' });
    }
    updates.push('quoted_amount = ?');
    params.push(Math.round(amt));
  }
  if (body.advance_paid !== undefined) {
    const adv = Number(body.advance_paid);
    if (Number.isNaN(adv) || adv < 0) {
      return res.status(400).json({ success: false, error: 'Invalid advance amount.' });
    }
    updates.push('advance_paid = ?');
    params.push(Math.round(adv));
  }
  if (body.payment_status !== undefined) {
    if (!VALID_PAYMENT_STATUSES.includes(body.payment_status)) {
      return res.status(400).json({ success: false, error: 'Invalid payment status.' });
    }
    updates.push('payment_status = ?');
    params.push(body.payment_status);
  }
  if (body.check_in !== undefined) {
    if (!parseDateOnly(body.check_in)) {
      return res.status(400).json({ success: false, error: 'Invalid check-in date.' });
    }
    updates.push('check_in = ?', 'date = ?');
    params.push(body.check_in, body.check_in);
  }
  if (body.check_out !== undefined) {
    if (!parseDateOnly(body.check_out)) {
      return res.status(400).json({ success: false, error: 'Invalid check-out date.' });
    }
    updates.push('check_out = ?');
    params.push(body.check_out);
  }
  if (body.room_name !== undefined && String(body.room_name).trim()) {
    updates.push('room_name = ?');
    params.push(String(body.room_name).trim().slice(0, 120));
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

  db.run(`UPDATE stay_bookings SET ${updates.join(', ')} WHERE id = ?`, params, function (err) {
    if (err) {
      console.error('Error updating stay booking:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to update stay booking.' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ success: false, error: 'Booking not found.' });
    }
    res.json({ success: true, message: 'Stay booking updated successfully.' });
  });
});

app.delete('/api/stay-bookings/:id', requireAdminAuth, (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid booking ID.' });
  }

  db.run('DELETE FROM stay_bookings WHERE id = ?', [id], function (err) {
    if (err) {
      console.error('Error deleting stay booking:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to delete stay booking.' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ success: false, error: 'Booking not found.' });
    }
    res.json({ success: true, message: 'Stay booking deleted successfully.' });
  });
});

app.post('/api/admin/stay-bookings', requireAdminAuth, (req, res) => {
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
  const status = VALID_STATUSES.includes(body.status) ? body.status : 'confirmed';
  const quotedAmount = Math.max(0, Math.round(Number(body.quotedAmount) || 0));
  const advancePaid = Math.max(0, Math.round(Number(body.advancePaid) || 0));
  const paymentStatus = VALID_PAYMENT_STATUSES.includes(body.paymentStatus)
    ? body.paymentStatus
    : (advancePaid > 0 ? (quotedAmount > 0 && advancePaid >= quotedAmount ? 'paid' : 'advance_paid') : 'unpaid');

  if (!name || name.length < 2 || name.length > 120) {
    return res.status(400).json({ success: false, error: 'A valid guest name is required.' });
  }
  if (!isValidIndianPhone(phone)) {
    return res.status(400).json({ success: false, error: 'Please provide a valid Indian mobile/WhatsApp number.' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
  }
  const checkIn = parseDateOnly(checkInStr);
  const checkOut = parseDateOnly(checkOutStr);
  if (!checkIn || !checkOut || checkOut <= checkIn) {
    return res.status(400).json({ success: false, error: 'Check-out date must be after check-in date.' });
  }

  const normalizedPhone = normalizePhone(phone);
  const columns = [
    'booking_reference', 'name', 'phone', 'email', 'check_in', 'check_out',
    'date', 'guests', 'room_name', 'message', 'status', 'admin_notes',
    'quoted_amount', 'advance_paid', 'payment_status'
  ];
  const values = [
    '', name, normalizedPhone, email, checkInStr, checkOutStr,
    checkInStr, guests, roomName, message.slice(0, 1000), status, adminNotes.slice(0, 2000),
    quotedAmount, advancePaid, paymentStatus
  ];

  insertWithUniqueRef('stay_bookings', columns, values, 0, 'ANR-S', res, (ref) => ({
    message: 'Manual stay booking created.',
    bookingReference: ref
  }));
});

app.get('/api/event-bookings', requireAdminAuth, (req, res) => {
  db.all('SELECT * FROM event_bookings ORDER BY id DESC', [], (err, rows) => {
    if (err) {
      console.error('Error retrieving event bookings:', err.message);
      return res.status(500).json({ success: false, error: 'Unable to retrieve event bookings.' });
    }
    res.json(rows || []);
  });
});

app.patch('/api/event-bookings/:id/status', requireAdminAuth, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { status } = req.body || {};
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid booking ID.' });
  }
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ success: false, error: 'Invalid status provided.' });
  }

  db.run(
    'UPDATE event_bookings SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [status, id],
    function (err) {
      if (err) {
        console.error('Error updating event booking status:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to update event status.' });
      }
      if (this.changes === 0) {
        return res.status(404).json({ success: false, error: 'Event booking not found.' });
      }
      res.json({ success: true, message: 'Event status updated successfully.' });
    }
  );
});

app.patch('/api/event-bookings/:id', requireAdminAuth, (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid booking ID.' });
  }

  const body = req.body || {};
  const updates = [];
  const params = [];

  if (body.status !== undefined) {
    if (!VALID_STATUSES.includes(body.status)) {
      return res.status(400).json({ success: false, error: 'Invalid status provided.' });
    }
    updates.push('status = ?');
    params.push(body.status);
  }
  if (body.admin_notes !== undefined) {
    updates.push('admin_notes = ?');
    params.push(String(body.admin_notes || '').slice(0, 2000));
  }
  if (body.quoted_amount !== undefined) {
    const amt = Number(body.quoted_amount);
    if (Number.isNaN(amt) || amt < 0) {
      return res.status(400).json({ success: false, error: 'Invalid quoted amount.' });
    }
    updates.push('quoted_amount = ?');
    params.push(Math.round(amt));
  }
  if (body.advance_paid !== undefined) {
    const adv = Number(body.advance_paid);
    if (Number.isNaN(adv) || adv < 0) {
      return res.status(400).json({ success: false, error: 'Invalid advance amount.' });
    }
    updates.push('advance_paid = ?');
    params.push(Math.round(adv));
  }
  if (body.payment_status !== undefined) {
    if (!VALID_PAYMENT_STATUSES.includes(body.payment_status)) {
      return res.status(400).json({ success: false, error: 'Invalid payment status.' });
    }
    updates.push('payment_status = ?');
    params.push(body.payment_status);
  }
  if (body.event_date !== undefined) {
    if (!parseDateOnly(body.event_date)) {
      return res.status(400).json({ success: false, error: 'Invalid event date.' });
    }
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

  if (updates.length === 0) {
    return res.status(400).json({ success: false, error: 'No valid fields to update.' });
  }

  updates.push('updated_at = CURRENT_TIMESTAMP');
  params.push(id);

  db.run(`UPDATE event_bookings SET ${updates.join(', ')} WHERE id = ?`, params, function (err) {
    if (err) {
      console.error('Error updating event booking:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to update event booking.' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ success: false, error: 'Event booking not found.' });
    }
    res.json({ success: true, message: 'Event booking updated successfully.' });
  });
});

app.delete('/api/event-bookings/:id', requireAdminAuth, (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid booking ID.' });
  }

  db.run('DELETE FROM event_bookings WHERE id = ?', [id], function (err) {
    if (err) {
      console.error('Error deleting event booking:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to delete event booking.' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ success: false, error: 'Event booking not found.' });
    }
    res.json({ success: true, message: 'Event booking deleted successfully.' });
  });
});

app.post('/api/admin/event-bookings', requireAdminAuth, (req, res) => {
  const body = req.body || {};
  const name = String(body.name || '').trim();
  const phone = String(body.phone || '').trim();
  const email = String(body.email || '').trim();
  const eventType = String(body.eventType || 'Destination Wedding').trim();
  const eventDateStr = body.date;
  const expectedGuests = String(body.expectedGuests || '50-100').trim();
  const accommodationReq = String(body.accommodationReq || 'yes').trim();
  const foodReq = String(body.foodReq || 'yes').trim();
  const decorationReq = String(body.decorationReq || 'no').trim();
  const message = String(body.message || '').trim();
  const adminNotes = String(body.adminNotes || '').trim();
  const status = VALID_STATUSES.includes(body.status) ? body.status : 'confirmed';
  const quotedAmount = Math.max(0, Math.round(Number(body.quotedAmount) || 0));
  const advancePaid = Math.max(0, Math.round(Number(body.advancePaid) || 0));
  const paymentStatus = VALID_PAYMENT_STATUSES.includes(body.paymentStatus)
    ? body.paymentStatus
    : (advancePaid > 0 ? (quotedAmount > 0 && advancePaid >= quotedAmount ? 'paid' : 'advance_paid') : 'unpaid');

  if (!name || name.length < 2 || name.length > 120) {
    return res.status(400).json({ success: false, error: 'A valid name is required.' });
  }
  if (!isValidIndianPhone(phone)) {
    return res.status(400).json({ success: false, error: 'Please provide a valid Indian mobile/WhatsApp number.' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
  }
  if (!parseDateOnly(eventDateStr)) {
    return res.status(400).json({ success: false, error: 'A valid event date is required.' });
  }

  const normalizedPhone = normalizePhone(phone);
  const columns = [
    'booking_reference', 'name', 'phone', 'email', 'event_type', 'event_date',
    'expected_guests', 'accommodation_req', 'food_req', 'decoration_req', 'message',
    'status', 'admin_notes', 'quoted_amount', 'advance_paid', 'payment_status'
  ];
  const values = [
    '', name, normalizedPhone, email, eventType, eventDateStr,
    expectedGuests, accommodationReq, foodReq, decorationReq, message.slice(0, 1000),
    status, adminNotes.slice(0, 2000), quotedAmount, advancePaid, paymentStatus
  ];

  insertWithUniqueRef('event_bookings', columns, values, 0, 'ANR-E', res, (ref) => ({
    message: 'Manual event booking created.',
    bookingReference: ref
  }));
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
  if (NODE_ENV === 'production' && !process.env.ADMIN_PASSWORD_HASH) {
    console.warn('WARNING: ADMIN_PASSWORD_HASH is not set. Admin login will be unavailable in production.');
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use.`);
  } else {
    console.error('Server error:', err);
  }
});
